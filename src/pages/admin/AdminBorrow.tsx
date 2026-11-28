import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Calendar, Search } from 'lucide-react';
import { BookCover, Modal } from '../../components/ui';
import ReservationTable from '../../components/ReservationTable';
import { useStore } from '../../context/StoreContext';
import { LOAN_DAYS, FINE_PER_DAY, MAX_LOAN_DAYS } from '../../data/config';
import { addDays, diffDays, today } from '../../lib/date';
import { outstandingFine } from '../../lib/selectors';
import { confirmDialog, errorAlert, success, warnAlert } from '../../lib/alert';
import type { Book, User } from '../../types';

// Berapa banyak hasil pencarian yang ditampilkan
const MAX_SEARCH_RESULTS = 5;

// Halaman librarian untuk mencatat peminjaman di meja perpustakaan (walk-in):
// cari member → cari buku → atur tanggal → Confirm Borrowing.
export default function AdminBorrow() {
  const navigate = useNavigate();
  const { users, books, borrowings, reservations, createBorrowing } = useStore();

  // Teks di kotak pencarian
  const [memberSearch, setMemberSearch] = useState('');
  const [bookSearch, setBookSearch] = useState('');

  // Member & buku yang sudah dipilih (disimpan id-nya)
  // null = belum ada yang dipilih
  const [selectedMemberId, setSelectedMemberId] = useState<number | null>(null);
  const [selectedBookId, setSelectedBookId] = useState<number | null>(null);

  // Tanggal pinjam selalu HARI INI (backend juga memakai hari ini, tidak bisa diubah).
  // Jatuh tempo: bawaan +14 hari, boleh diubah antara besok s/d +30 hari (sama dengan aturan backend).
  const borrowDate = today();
  const [dueDate, setDueDate] = useState(addDays(borrowDate, LOAN_DAYS));
  const [isSaving, setIsSaving] = useState(false);

  // Popup "Pending Pickup" (dibuka lewat ikon lonceng)
  const [isPickupPopupOpen, setIsPickupPopupOpen] = useState(false);

  // Hanya member aktif yang boleh meminjam
  const activeMembers = users.filter((user) => user.role === 'member' && user.status === 'active');
  const selectedMember = activeMembers.find((member) => member.id === selectedMemberId);
  const selectedBook = books.find((book) => book.id === selectedBookId);

  // Angka di lonceng: reservation siap diambil yang sudah punya jadwal
  const pendingPickupCount = reservations.filter((reservation) => reservation.status === 'available' && reservation.pickupDate).length;

  // ---------- Hasil pencarian ----------
  // Kotak kosong → tampilkan yang sudah dipilih saja (kalau ada).
  // Ada teks → tampilkan maksimal 5 yang cocok.

  function getMemberRows(): User[] {
    const keyword = memberSearch.trim().toLowerCase();
    if (keyword === '') {
      return selectedMember ? [selectedMember] : [];
    }
    const matches = activeMembers.filter((member) => {
      const text = `${member.name} ${member.studentId} ${member.email}`.toLowerCase();
      return text.includes(keyword);
    });
    return matches.slice(0, MAX_SEARCH_RESULTS); // Python: matches[:5]
  }

  function getBookRows(): Book[] {
    const keyword = bookSearch.trim().toLowerCase();
    if (keyword === '') {
      return selectedBook ? [selectedBook] : [];
    }
    const matches = books.filter((book) => {
      const text = `${book.title} ${book.author} ${book.isbn}`.toLowerCase();
      return text.includes(keyword);
    });
    return matches.slice(0, MAX_SEARCH_RESULTS);
  }

  const memberRows = getMemberRows();
  const bookRows = getBookRows();

  // ---------- Aksi ----------

  // Klik baris member → pilih member itu & kosongkan kotak pencarian
  function selectMember(memberId: number) {
    setSelectedMemberId(memberId);
    setMemberSearch('');
  }

  function selectBook(bookId: number) {
    setSelectedBookId(bookId);
    setBookSearch('');
  }

  function countActiveBorrowings(memberId: number) {
    return borrowings.filter((borrowing) => borrowing.userId === memberId && !borrowing.returnDate).length;
  }

  async function handleConfirm() {
    if (!selectedMember || !selectedBook) {
      warnAlert('Missing information', 'Please choose a member and a book.');
      return;
    }

    // Member masih punya denda → tanya librarian dulu apakah tetap lanjut
    const fine = outstandingFine(borrowings, selectedMember.id);
    if (fine > 0) {
      const continueAnyway = await confirmDialog(
        `${selectedMember.name} has an unpaid fine of RM ${fine}`,
        'Do you still want to continue with this borrowing?',
        'Continue',
        'Cancel',
      );
      if (!continueAnyway) return;
    }

    // Kirim ke backend (POST /api/borrowings). Backend yang mengecek stok, tanggal, dan batas maksimal pinjam.
    setIsSaving(true);
    const result = await createBorrowing(selectedMember, selectedBook, dueDate);
    setIsSaving(false);
    if (!result.ok) {
      errorAlert('Cannot create borrowing', result.message);
      return;
    }

    await success('Borrowing recorded', `${selectedBook.title} → ${selectedMember.name}`);
    navigate('/admin/borrowings');
  }

  // Lama pinjam dalam hari (tidak boleh negatif)
  const loanDays = Math.max(0, diffDays(dueDate, borrowDate));

  return (
    <>
      <div className="two-col">
        {/* ===== Kiri: ringkasan ===== */}
        <aside className="panel summary">
          <h2>Borrowing Summary</h2>
          {selectedBook && <BookCover book={selectedBook} />}
          {!selectedBook && <div className="cover cover-fallback"><span>Select a book</span></div>}
          <h3>{selectedBook ? selectedBook.title : '—'}</h3>
          <p className="muted">{selectedBook ? selectedBook.author : ''}</p>
          <dl className="kv">
            <dt>Borrowing Duration</dt><dd>{loanDays} days</dd>
            <dt>Fee</dt><dd>Free</dd>
            <dt>Late fine</dt><dd>RM {FINE_PER_DAY} / day</dd>
          </dl>
        </aside>

        {/* ===== Kanan: form ===== */}
        <section className="panel">
          <div className="panel-head">
            <h2>Finalize Borrowing</h2>
            <button type="button" className="bell" onClick={() => setIsPickupPopupOpen(true)} aria-label={`Pending pickup: ${pendingPickupCount}`}>
              <Bell size={24} />
              {pendingPickupCount > 0 && <span className="bell-badge">{pendingPickupCount}</span>}
            </button>
          </div>

          {/* --- Cari member --- */}
          <label className="block">
            Search Member
            <span className="input-icon">
              <input value={memberSearch} onChange={(event) => setMemberSearch(event.target.value)} placeholder="Name, student ID or email" />
              <Search size={18} aria-hidden />
            </span>
          </label>
          {memberRows.length > 0 && (
            <div className="table-wrap">
              <table className="table pick">
                <thead>
                  <tr><th>Name</th><th>Student ID</th><th>Current Borrow</th><th>Outstanding Fine</th></tr>
                </thead>
                <tbody>
                  {memberRows.map((member) => (
                    <tr
                      key={member.id}
                      className={member.id === selectedMemberId ? 'selected' : ''}
                      onClick={() => selectMember(member.id)}
                      tabIndex={0} // supaya baris bisa dipilih pakai keyboard (Tab lalu Enter)
                      onKeyDown={(event) => { if (event.key === 'Enter') selectMember(member.id); }}
                    >
                      <td>{member.name}</td>
                      <td>{member.studentId}</td>
                      <td>{countActiveBorrowings(member.id) || '-'}</td>
                      <td>RM {outstandingFine(borrowings, member.id)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* --- Cari buku --- */}
          <label className="block">
            Search Book
            <span className="input-icon">
              <input value={bookSearch} onChange={(event) => setBookSearch(event.target.value)} placeholder="Title, author or ISBN" />
              <Search size={18} aria-hidden />
            </span>
          </label>
          {bookRows.length > 0 && (
            <div className="table-wrap">
              <table className="table pick">
                <thead>
                  <tr><th>Title</th><th>Author</th><th>Category</th><th>Stock</th><th>Availability</th></tr>
                </thead>
                <tbody>
                  {bookRows.map((book) => (
                    <tr
                      key={book.id}
                      className={book.id === selectedBookId ? 'selected' : ''}
                      onClick={() => selectBook(book.id)}
                      tabIndex={0}
                      onKeyDown={(event) => { if (event.key === 'Enter') selectBook(book.id); }}
                    >
                      <td>{book.title}</td>
                      <td>{book.author}</td>
                      <td>{book.genres[0]}</td>
                      <td>{book.stock}</td>
                      <td className={book.stock > 0 ? 'ok-text' : 'bad-text'}>
                        {book.stock > 0 ? 'Available' : 'Out of stock'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* --- Tanggal --- */}
          <div className="date-row">
            <label>
              Borrow Date
              <span className="input-icon">
                {/* readOnly = hanya ditampilkan, tidak bisa diubah */}
                <input type="date" value={borrowDate} readOnly />
                <Calendar size={18} aria-hidden />
              </span>
            </label>
            <label>
              Due Date
              <span className="input-icon">
                {/* min/max = kalender hanya mengizinkan besok s/d 30 hari lagi */}
                <input
                  type="date"
                  value={dueDate}
                  min={addDays(borrowDate, 1)}
                  max={addDays(borrowDate, MAX_LOAN_DAYS)}
                  onChange={(event) => setDueDate(event.target.value)}
                />
                <Calendar size={18} aria-hidden />
              </span>
            </label>
          </div>

          <div className="form-actions center">
            <button type="button" className="btn btn-primary" onClick={handleConfirm} disabled={!selectedMember || !selectedBook || isSaving}>
              {isSaving ? 'Saving…' : 'Confirm Borrowing'}
            </button>
          </div>
        </section>
      </div>

      {/* ===== Popup Pending Pickup ===== */}
      <Modal open={isPickupPopupOpen} title="Pending Pickup" onClose={() => setIsPickupPopupOpen(false)} wide>
        <ReservationTable scheduledOnly searchable deleteIcon="trash" />
      </Modal>
    </>
  );
}
