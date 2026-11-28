import { useState } from 'react';
import { BookCover, EmptyState, PageTop, SearchBar, StatusBadge } from '../../components/ui';
import { useStore } from '../../context/StoreContext';
import { daysRemaining, fineOf, statusOf } from '../../lib/selectors';
import { fmtDate } from '../../lib/date';
import type { Book, Borrowing } from '../../types';

// Pilihan di dropdown search bar
const FILTER_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Borrowing' }, // masih dipinjam (termasuk yang overdue)
  { value: 'returned', label: 'Completed' }, // sudah dikembalikan
];

export default function Borrowings() {
  const { borrowings, books, currentUser } = useStore();
  const [searchText, setSearchText] = useState('');
  const [filter, setFilter] = useState('all');

  const keyword = searchText.trim().toLowerCase();

  // 1. Ambil hanya peminjaman milik user yang sedang login
  const myBorrowings = borrowings.filter((borrowing) => borrowing.userId === currentUser?.id);

  // 2. Saring berdasarkan filter dropdown dan kata pencarian
  const shownBorrowings = myBorrowings.filter((borrowing) => {
    const book = books.find((item) => item.id === borrowing.bookId);
    if (!book) return false; // bukunya sudah dihapus → jangan ditampilkan

    const isReturned = statusOf(borrowing) === 'returned';
    let statusMatch = true; // filter 'all'
    if (filter === 'returned') statusMatch = isReturned;
    if (filter === 'active') statusMatch = !isReturned;

    const textMatch =
      keyword === '' ||
      book.title.toLowerCase().includes(keyword) ||
      book.author.toLowerCase().includes(keyword);

    return statusMatch && textMatch;
  });

  // 3. Urutkan: yang paling baru dipinjam di paling atas.
  //    Tanggal disimpan sebagai teks "2026-10-02", jadi bisa dibandingkan seperti teks biasa.
  shownBorrowings.sort((a, b) => b.borrowDate.localeCompare(a.borrowDate));

  return (
    <>
      <PageTop title="Borrowings" subtitle="Manage your borrowed books">
        <SearchBar
          value={searchText}
          onChange={setSearchText}
          placeholder="Search Borrowed Book or Authors here......"
          filter={filter}
          onFilter={setFilter}
          options={FILTER_OPTIONS}
        />
      </PageTop>

      {shownBorrowings.length === 0 && (
        <EmptyState title="Nothing here yet" hint="Books you borrow will be listed on this page." />
      )}

      {shownBorrowings.length > 0 && (
        <div className="borrow-grid">
          {shownBorrowings.map((borrowing) => (
            <BorrowingCard
              key={borrowing.id}
              borrowing={borrowing}
              book={books.find((item) => item.id === borrowing.bookId)!}
            />
          ))}
        </div>
      )}
    </>
  );
}

// =============================================================================
// Component kecil: SATU kartu peminjaman.
// Status dihitung dari tanggal (lihat statusOf di lib/selectors.ts):
//   'borrowing' = masih dipinjam, belum lewat due date
//   'overdue'   = masih dipinjam, SUDAH lewat due date
//   'returned'  = sudah dikembalikan
// =============================================================================

interface BorrowingCardProps {
  borrowing: Borrowing;
  book: Book;
}

function BorrowingCard({ borrowing, book }: BorrowingCardProps) {
  const status = statusOf(borrowing);
  const daysLeft = daysRemaining(borrowing); // negatif kalau sudah lewat due date

  // Teks sisa hari untuk buku yang masih dipinjam
  let remainingText = `${daysLeft} Day(s) Remaining`;
  if (daysLeft === 0) {
    remainingText = 'Due today';
  }

  return (
    <article className="borrow-card">
      <BookCover book={book} />

      <div className="borrow-info">
        <h3>{book.title}</h3>

        <dl className="kv">
          <dt>Borrowed</dt>
          <dd>{fmtDate(borrowing.borrowDate)}</dd>

          {/* Sudah dikembalikan → tampilkan tanggal kembali. Belum → tampilkan due date */}
          {borrowing.returnDate && (
            <>
              <dt>Returned</dt>
              <dd>{fmtDate(borrowing.returnDate)}</dd>
            </>
          )}
          {!borrowing.returnDate && (
            <>
              <dt>Due date</dt>
              <dd>{fmtDate(borrowing.dueDate)}</dd>
            </>
          )}

          <dt>Status</dt>
          <dd>
            <StatusBadge status={status} label={status === 'returned' ? 'Completed' : undefined} />
          </dd>
        </dl>

        {status === 'borrowing' && <p className="remaining">{remainingText}</p>}

        {/* -daysLeft: ubah angka negatif jadi positif, contoh -3 → 3 hari terlambat */}
        {status === 'overdue' && (
          <p className="remaining danger">{-daysLeft} day(s) overdue · Fine RM {fineOf(borrowing)}</p>
        )}
      </div>
    </article>
  );
}
