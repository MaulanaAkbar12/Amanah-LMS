import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Pencil } from 'lucide-react';
import { BookCover, StarRating, StatusBadge } from '../../components/ui';
import { useStore } from '../../context/StoreContext';
import { outstandingFine, payableFine, statusOf } from '../../lib/selectors';
import { fmtDate } from '../../lib/date';
import { errorAlert, toast, warnAlert } from '../../lib/alert';
import type { ProfilePayload } from '../../lib/api';
import type { Borrowing, User } from '../../types';

export default function Profile() {
  const { currentUser, borrowings, reservations, books, rateBorrowing } = useStore();

  // Seharusnya tidak terjadi (halaman ini dijaga ProtectedRoute), tapi TypeScript butuh pengecekan ini
  if (!currentUser) return null;

  // ---------- Data untuk kartu angka ----------
  const myBorrowings = borrowings.filter((borrowing) => borrowing.userId === currentUser.id);

  const currentBorrowingCount = myBorrowings.filter((borrowing) => !borrowing.returnDate).length;
  const overdueCount = myBorrowings.filter((borrowing) => statusOf(borrowing) === 'overdue').length;
  const activeReservationCount = reservations.filter((reservation) => {
    const isMine = reservation.userId === currentUser.id;
    const isActive = reservation.status === 'available' || reservation.status === 'pending';
    return isMine && isActive;
  }).length;
  const fine = outstandingFine(borrowings, currentUser.id); // total denda yang belum dibayar (RM)
  const payable = payableFine(borrowings, currentUser.id); // bagian yang sudah bisa dibayar (buku sudah kembali)

  // ---------- Data untuk tabel riwayat (terbaru di atas) ----------
  const history = [...myBorrowings].sort((a, b) => b.borrowDate.localeCompare(a.borrowDate));

  async function handleRate(borrowing: Borrowing, stars: number) {
    const result = await rateBorrowing(borrowing, stars);
    if (!result.ok) {
      errorAlert('Cannot save rating', result.message);
      return;
    }
    toast('Thanks for rating!');
  }

  return (
    <>
      {/* ===== Baris atas: foto + informasi diri ===== */}
      <div className="profile-top">
        <section className="panel profile-card">
          <h1>{currentUser.name}</h1>
          <p className="muted">{currentUser.studentId}</p>
          <img className="profile-avatar" src={currentUser.avatar ?? '/images/avatar.png'} alt={`${currentUser.name}'s avatar`} />
        </section>

        <InfoPanel user={currentUser} />
      </div>

      {/* ===== Kartu-kartu angka ===== */}
      <div className="stat-row">
        <StatCard label="Current Borrowing" value={currentBorrowingCount} />
        <StatCard label="Reservation" value={activeReservationCount} />
        <StatCard label="Overdue" value={overdueCount} />

        {/* Kartu denda: berwarna merah (class stat-alert) kalau ada denda */}
        <div className={fine > 0 ? 'panel stat-plain stat-alert' : 'panel stat-plain'}>
          <span>Outstanding Fine</span>
          <strong>RM {fine}</strong>
          {/* Tombol Pay hanya kalau ada denda yang sudah bisa dibayar */}
          {payable > 0 && <Link to="/pay" className="btn btn-soft btn-xs">Pay RM {payable}</Link>}
          {fine > 0 && payable === 0 && <span className="tiny muted">Pay after returning</span>}
          {fine === 0 && <span className="tiny muted">No fines 🎉</span>}
        </div>
      </div>

      {/* ===== Tabel riwayat peminjaman ===== */}
      <section className="panel">
        <h2 className="underline">Borrowing History</h2>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>No</th><th>Cover</th><th>Title</th><th>Borrowing Date</th><th>Due Date</th><th>Status</th><th>Rate</th>
              </tr>
            </thead>
            <tbody>
              {history.map((borrowing, index) => {
                const book = books.find((item) => item.id === borrowing.bookId);
                const status = statusOf(borrowing);

                return (
                  <tr key={borrowing.id}>
                    <td>{index + 1}</td>
                    <td>{book && <BookCover book={book} className="thumb" />}</td>
                    <td>{book ? book.title : 'Removed book'}</td>
                    <td>{fmtDate(borrowing.borrowDate)}</td>
                    <td>{fmtDate(borrowing.dueDate)}</td>
                    <td>
                      <StatusBadge status={status} label={status === 'returned' ? 'Complete' : undefined} />
                    </td>
                    <td>
                      {/* Rating hanya bisa diberikan setelah buku dikembalikan */}
                      {status === 'returned' && (
                        <StarRating value={borrowing.rating ?? 0} onChange={(stars) => handleRate(borrowing, stars)} />
                      )}
                      {status !== 'returned' && <span className="muted tiny">After return</span>}
                    </td>
                  </tr>
                );
              })}

              {history.length === 0 && (
                <tr><td colSpan={7} className="center muted">No borrowing history yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

// =============================================================================
// Component kecil: kartu angka (Current Borrowing, Reservation, Overdue)
// =============================================================================

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="panel stat-plain">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

// =============================================================================
// Component kecil: panel "Information Detail".
// Punya 2 mode: LIHAT (daftar data) dan EDIT (form). Tombol pensil untuk pindah mode.
// =============================================================================

function InfoPanel({ user }: { user: User }) {
  const { updateProfile } = useStore();

  // true = sedang mode edit
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Isi form (satu state untuk tiap input)
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');

  // Klik pensil: isi form dengan data sekarang, lalu masuk mode edit
  function handleStartEdit() {
    setName(user.name);
    setEmail(user.email);
    setPhone(user.phone);
    setPassword(''); // kosong = password tidak diganti
    setCurrentPassword('');
    setIsEditing(true);
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault(); // cegah browser reload halaman

    // Validasi input
    const emailLooksValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email); // pola: teks@teks.teks
    if (name.trim().length < 2 || !emailLooksValid) {
      warnAlert('Check your details', 'Please enter a valid name and email.');
      return;
    }
    if (password !== '' && password.length < 8) {
      warnAlert('Password too short', 'Use at least 8 characters.');
      return;
    }

    if (password !== '' && currentPassword === '') {
      warnAlert('Current password needed', 'Enter your current password to set a new one.');
      return;
    }

    // Data yang dikirim ke backend. Password hanya ikut kalau user mengisinya.
    const changes: ProfilePayload = { name: name.trim(), email: email.trim(), phone: phone.trim() };
    if (password !== '') {
      changes.newPassword = password;
      changes.currentPassword = currentPassword;
    }

    setIsSaving(true);
    const result = await updateProfile(changes);
    setIsSaving(false);
    if (!result.ok) {
      errorAlert('Cannot update profile', result.message);
      return;
    }

    setIsEditing(false);
    toast('Profile updated');
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Information Detail</h2>
        {!isEditing && (
          <button type="button" className="icon-btn accent" onClick={handleStartEdit} aria-label="Edit profile">
            <Pencil size={18} />
          </button>
        )}
      </div>

      {/* Mode EDIT */}
      {isEditing && (
        <form onSubmit={handleSave} className="info-form">
          <label>
            Name
            <input value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          <label>
            Student ID
            <input value={user.studentId} disabled /> {/* tidak boleh diubah */}
          </label>
          <label>
            Email
            <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
          <label>
            New Password
            <input
              type="password"
              placeholder="Leave blank to keep current"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          {/* Kotak password lama hanya muncul kalau user mengetik password baru */}
          {password !== '' && (
            <label>
              Current Password
              <input
                type="password"
                placeholder="Needed to change your password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
              />
            </label>
          )}
          <label>
            Phone Number
            <input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} />
          </label>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary btn-sm" disabled={isSaving}>{isSaving ? 'Saving…' : 'Save'}</button>
            <button type="button" className="btn btn-gray btn-sm" onClick={() => setIsEditing(false)}>Cancel</button>
          </div>
        </form>
      )}

      {/* Mode LIHAT */}
      {!isEditing && (
        <dl className="info-list">
          <dt>Name</dt><dd>{user.name}</dd>
          <dt>Student ID</dt><dd>{user.studentId}</dd>
          <dt>Email</dt><dd>{user.email}</dd>
          <dt>Password</dt><dd>••••••••••••</dd>
          <dt>Phone Number</dt><dd>{user.phone}</dd>
        </dl>
      )}
    </section>
  );
}
