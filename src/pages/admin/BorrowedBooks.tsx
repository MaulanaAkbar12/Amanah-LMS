import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Plus, Search } from 'lucide-react';
import { EmptyState, StatusBadge } from '../../components/ui';
import { useStore } from '../../context/StoreContext';
import { fineOf, statusOf } from '../../lib/selectors';
import { fmtDate } from '../../lib/date';
import { confirmDialog, errorAlert, toast } from '../../lib/alert';
import type { Book, Borrowing, User } from '../../types';

// Tombol filter status di atas tabel
const STATUS_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'returned', label: 'Returned' },
  { value: 'borrowing', label: 'Borrowed' },
  { value: 'overdue', label: 'Overdue' },
];

// Semua peminjaman (semua member). Librarian menandai buku yang dikembalikan di sini.
export default function BorrowedBooks() {
  const { borrowings, books, users, returnBook } = useStore();
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const keyword = searchText.trim().toLowerCase();

  // Kumpulkan baris tabel: borrowing + data buku & member-nya
  const rows: { borrowing: Borrowing; book: Book; member: User }[] = [];
  for (const borrowing of borrowings) {
    const book = books.find((item) => item.id === borrowing.bookId);
    const member = users.find((item) => item.id === borrowing.userId);
    if (!book || !member) continue;

    const statusMatch = statusFilter === 'all' || statusOf(borrowing) === statusFilter;
    if (!statusMatch) continue;

    const textMatch =
      keyword === '' ||
      book.title.toLowerCase().includes(keyword) ||
      member.name.toLowerCase().includes(keyword) ||
      member.studentId.toLowerCase().includes(keyword);
    if (!textMatch) continue;

    rows.push({ borrowing, book, member });
  }

  // Terbaru di atas
  rows.sort((a, b) => b.borrowing.borrowDate.localeCompare(a.borrowing.borrowDate));

  // Tombol centang: buku sudah dikembalikan member
  async function handleReturn(borrowing: Borrowing, bookTitle: string, memberName: string) {
    const fine = fineOf(borrowing); // denda kalau terlambat (0 kalau tepat waktu)

    let message = `${memberName} returned the book on time.`;
    if (fine > 0) {
      message = `A late fine of RM ${fine} will be recorded for ${memberName}.`;
    }

    const userSaidYes = await confirmDialog(`Mark "${bookTitle}" as returned?`, message, 'Yes, returned', 'Cancel');
    if (!userSaidYes) return;

    // Kirim ke backend (PATCH /api/borrowings/:id/return). Backend yang menghitung denda final.
    const result = await returnBook(borrowing);
    if (!result.ok) {
      errorAlert('Cannot update', result.message);
      return;
    }

    if (result.data && result.data.fine > 0) {
      toast(`Book returned — fine RM ${result.data.fine} recorded`);
    } else {
      toast('Book marked as returned');
    }
    // Kalau ada member yang menunggu buku ini (pending) dan menyalakan "Notify me"
    if (result.data?.notified) {
      toast('Email sent to the next member in the waiting list', 'info');
    }
  }

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">Borrowed Books</h1>
        <Link to="/admin/borrowings/new" className="btn btn-primary btn-sm">
          <Plus size={16} aria-hidden /> New Borrowing
        </Link>
      </div>

      {/* ===== Pencarian + filter status ===== */}
      <div className="toolbar">
        <label className="grow">
          Search
          <span className="input-icon">
            <input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Book title, member name or ID" />
            <Search size={18} aria-hidden />
          </span>
        </label>
        <div>
          <span className="label-text">Status</span>
          <div className="segmented small" role="group" aria-label="Filter by status">
            {STATUS_FILTERS.map((filter) => (
              <button
                key={filter.value}
                type="button"
                aria-pressed={statusFilter === filter.value}
                className={statusFilter === filter.value ? 'on' : ''}
                onClick={() => setStatusFilter(filter.value)}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ===== Tabel ===== */}
      <section className="panel flush">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>No</th><th>Title</th><th>Name</th><th>Date of Borrowing</th><th>Due Date</th><th>Status</th><th>Action</th></tr>
            </thead>
            <tbody>
              {rows.map(({ borrowing, book, member }, index) => {
                const status = statusOf(borrowing);
                return (
                  <tr key={borrowing.id}>
                    <td>{index + 1}</td>
                    <td>{book.title}</td>
                    <td>{member.name}</td>
                    <td>{fmtDate(borrowing.borrowDate)}</td>
                    <td>{fmtDate(borrowing.dueDate)}</td>
                    <td><StatusBadge status={status} /></td>
                    <td>
                      {/* Belum kembali → tombol centang. Sudah kembali → tanggal kembalinya */}
                      {status !== 'returned' && (
                        <button
                          type="button"
                          className="icon-btn ok"
                          onClick={() => handleReturn(borrowing, book.title, member.name)}
                          aria-label={`Mark ${book.title} as returned`}
                          title="Mark as returned"
                        >
                          <Check size={18} />
                        </button>
                      )}
                      {status === 'returned' && <span className="muted tiny">{fmtDate(borrowing.returnDate)}</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {rows.length === 0 && <EmptyState title="No borrowings found" />}
        </div>
      </section>
    </>
  );
}
