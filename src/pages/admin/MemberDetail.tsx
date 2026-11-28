import { useParams } from 'react-router-dom';
import { BookCover, EmptyState, StatusBadge } from '../../components/ui';
import { useStore } from '../../context/StoreContext';
import { fineOf, outstandingFine, payableFine, statusOf } from '../../lib/selectors';
import { fmtDate } from '../../lib/date';
import { confirmDialog, errorAlert, toast } from '../../lib/alert';

// Halaman detail satu member (dibuka dari ikon mata di Manage Members).
// Mirip halaman Profile milik member, tapi dilihat dari sisi librarian.
export default function MemberDetail() {
  // URL: /admin/members/:id → contoh /admin/members/3 (id dari URL selalu teks → Number())
  const { id: memberId } = useParams();
  const { users, isLoadingMembers, borrowings, reservations, books, markFinesPaid, setMemberStatus } = useStore();

  const member = users.find((user) => user.id === Number(memberId) && user.role === 'member');
  if (!member) {
    // Daftar member belum datang dari backend → jangan bilang "not found" dulu
    if (isLoadingMembers) {
      return <p className="center muted">Loading…</p>;
    }
    return <EmptyState title="Member not found" />;
  }

  // ---------- Hitung data ----------
  const memberBorrowings = borrowings.filter((borrowing) => borrowing.userId === member.id);
  const history = [...memberBorrowings].sort((a, b) => b.borrowDate.localeCompare(a.borrowDate)); // terbaru di atas

  const currentBorrowingCount = memberBorrowings.filter((borrowing) => !borrowing.returnDate).length;
  const overdueCount = memberBorrowings.filter((borrowing) => statusOf(borrowing) === 'overdue').length;
  const activeReservationCount = reservations.filter((reservation) => {
    const isThisMember = reservation.userId === member.id;
    const isActive = reservation.status === 'available' || reservation.status === 'pending';
    return isThisMember && isActive;
  }).length;
  const fine = outstandingFine(borrowings, member.id);
  const payable = payableFine(borrowings, member.id); // bagian yang sudah bisa dilunasi (buku sudah kembali)

  // Member membayar TUNAI di meja
  async function handleMarkPaid() {
    if (!member) return;
    const userSaidYes = await confirmDialog('Mark this fine as paid (cash)?', `${member.name} · RM ${payable}`, 'Yes', 'No');
    if (!userSaidYes) return;

    const result = await markFinesPaid(member);
    if (!result.ok) {
      errorAlert('Cannot update', result.message);
      return;
    }
    toast(`RM ${result.data} marked as paid`);
  }

  // Aktifkan / nonaktifkan akun. Member nonaktif tidak bisa login & tidak bisa meminjam.
  async function handleToggleStatus() {
    if (!member) return;
    const willActivate = member.status === 'inactive';

    let title = `Deactivate ${member.name}?`;
    let text = 'They will not be able to log in or borrow books.';
    if (willActivate) {
      title = `Activate ${member.name}?`;
      text = 'They will be able to log in and borrow books again.';
    }

    const userSaidYes = await confirmDialog(title, text, 'Yes', 'No');
    if (!userSaidYes) return;

    const result = await setMemberStatus(member, willActivate);
    if (!result.ok) {
      errorAlert('Cannot update', result.message);
      return;
    }
    toast(willActivate ? 'Account activated' : 'Account deactivated');
  }

  return (
    <>
      {/* ===== Foto + data diri ===== */}
      <div className="profile-top">
        <section className="panel profile-card">
          <h1>{member.name}</h1>
          <p className="muted">{member.studentId}</p>
          <img className="profile-avatar" src={member.avatar ?? '/images/avatar.png'} alt={`${member.name}'s avatar`} />
        </section>
        <section className="panel">
          <dl className="info-list">
            <dt>Name</dt><dd>{member.name}</dd>
            <dt>Student ID</dt><dd>{member.studentId}</dd>
            <dt>Email</dt><dd>{member.email}</dd>
            <dt>Phone Number</dt><dd>{member.phone}</dd>
            <dt>Account status</dt><dd><StatusBadge status={member.status} /></dd>
          </dl>
          <div className="form-actions">
            <button type="button" className="btn btn-soft btn-sm" onClick={handleToggleStatus}>
              {member.status === 'active' ? 'Deactivate account' : 'Activate account'}
            </button>
          </div>
        </section>
      </div>

      {/* ===== Kartu angka ===== */}
      <div className="stat-row">
        <StatCard label="Current Borrowing" value={currentBorrowingCount} />
        <StatCard label="Reservation" value={activeReservationCount} />
        <StatCard label="Overdue" value={overdueCount} />

        <div className={fine > 0 ? 'panel stat-plain stat-alert' : 'panel stat-plain'}>
          <span>Outstanding Fine</span>
          <strong>RM {fine}</strong>
          {payable > 0 && (
            <button type="button" className="btn btn-soft btn-xs" onClick={handleMarkPaid}>Mark RM {payable} paid</button>
          )}
          {fine > 0 && payable === 0 && <span className="tiny muted">Pay after returning</span>}
        </div>
      </div>

      {/* ===== Riwayat peminjaman + denda ===== */}
      <section className="panel">
        <h2 className="underline">Borrowing History</h2>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>No</th><th>Cover</th><th>Title</th><th>Borrowing Date</th><th>Due Date</th><th>Status</th><th>Fine</th><th>Payment</th></tr>
            </thead>
            <tbody>
              {history.map((borrowing, index) => {
                const book = books.find((item) => item.id === borrowing.bookId);
                const borrowingFine = fineOf(borrowing);

                return (
                  <tr key={borrowing.id}>
                    <td>{index + 1}</td>
                    <td>{book && <BookCover book={book} className="thumb" />}</td>
                    <td>{book?.title}</td>
                    <td>{fmtDate(borrowing.borrowDate)}</td>
                    <td>{fmtDate(borrowing.dueDate)}</td>
                    <td><StatusBadge status={statusOf(borrowing)} /></td>
                    <td>RM {borrowingFine}</td>
                    <td>
                      {/* Kolom Payment hanya diisi kalau peminjaman ini punya denda */}
                      {borrowingFine > 0 && <StatusBadge status={borrowing.finePaid ? 'paid' : 'unpaid'} />}
                      {borrowingFine === 0 && <span className="muted">—</span>}
                    </td>
                  </tr>
                );
              })}
              {history.length === 0 && (
                <tr><td colSpan={8} className="center muted">No borrowing history.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

// Kartu angka sederhana (sama seperti di halaman Profile)
function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="panel stat-plain">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
