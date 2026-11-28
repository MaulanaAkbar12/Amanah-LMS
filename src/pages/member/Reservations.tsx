import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookCover, EmptyState, PageTop, SearchBar, StatusBadge } from '../../components/ui';
import { useStore } from '../../context/StoreContext';
import { confirmDialog, errorAlert, toast } from '../../lib/alert';
import { fmtShort } from '../../lib/date';
import type { Book, Reservation, ReservationStatus } from '../../types';

// Pilihan di dropdown search bar
const FILTER_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'available', label: 'Available' },
  { value: 'pending', label: 'Pending' },
  { value: 'borrowed', label: 'Borrowed' },
  { value: 'cancelled', label: 'Cancelled' },
];

// Tombol-tombol berwarna di bawah search bar (bisa diklik untuk filter cepat)
const STATUS_LEGEND: { status: ReservationStatus; label: string }[] = [
  { status: 'available', label: 'Available Book(s)' },
  { status: 'borrowed', label: 'Borrowed Book(s)' },
  { status: 'pending', label: 'Pending Book(s)' },
  { status: 'cancelled', label: 'Cancelled Book(s)' },
];

export default function Reservations() {
  const { reservations, books, currentUser, cancelReservation, toggleNotify } = useStore();
  const [searchText, setSearchText] = useState('');
  const [filter, setFilter] = useState('all');

  // 1. Ambil hanya reservation milik user yang sedang login
  const myReservations = reservations.filter((reservation) => reservation.userId === currentUser?.id);

  // 2. Saring berdasarkan status (dropdown/legend) dan kata pencarian
  const keyword = searchText.trim().toLowerCase();
  const shownReservations = myReservations.filter((reservation) => {
    const book = books.find((item) => item.id === reservation.bookId);
    if (!book) return false; // bukunya sudah dihapus → jangan ditampilkan

    const statusMatch = filter === 'all' || reservation.status === filter;
    const textMatch =
      keyword === '' ||
      book.title.toLowerCase().includes(keyword) ||
      book.author.toLowerCase().includes(keyword);

    return statusMatch && textMatch;
  });

  // Hitung berapa reservation dengan status tertentu (angka di legend)
  function countByStatus(status: ReservationStatus) {
    return myReservations.filter((reservation) => reservation.status === status).length;
  }

  // Klik legend: kalau sudah aktif → matikan (kembali 'all'), kalau belum → aktifkan
  function handleLegendClick(status: ReservationStatus) {
    if (filter === status) {
      setFilter('all');
    } else {
      setFilter(status);
    }
  }

  async function handleCancel(reservation: Reservation, bookTitle: string) {
    const userSaidYes = await confirmDialog(
      `Cancel reservation for "${bookTitle}"?`,
      'You can reserve it again later.',
      'Yes, cancel',
      'Keep it',
    );
    if (!userSaidYes) return;

    const result = await cancelReservation(reservation);
    if (!result.ok) {
      errorAlert('Cannot cancel', result.message);
      return;
    }
    toast('Reservation cancelled', 'info');
  }

  async function handleToggleNotify(reservation: Reservation) {
    const result = await toggleNotify(reservation);
    if (!result.ok) {
      errorAlert('Cannot change notification', result.message);
    }
  }

  return (
    <>
      <PageTop title="Reservation" subtitle="Keep track of books you're waiting for.">
        <SearchBar
          value={searchText}
          onChange={setSearchText}
          placeholder="Search Wishlist Book or Authors here......"
          filter={filter}
          onFilter={setFilter}
          options={FILTER_OPTIONS}
        />

        <div className="legend" role="group" aria-label="Filter by status">
          {STATUS_LEGEND.map((item) => (
            <button
              key={item.status}
              type="button"
              className={filter === item.status ? 'legend-item on' : 'legend-item'}
              onClick={() => handleLegendClick(item.status)}
              aria-pressed={filter === item.status}
            >
              <span className={`dot dot-${item.status}`} />
              <strong>{countByStatus(item.status)}</strong> {item.label}
            </button>
          ))}
        </div>
      </PageTop>

      {shownReservations.length === 0 && (
        <EmptyState title="No reservations here" hint="Reserve a book from the catalogue and it will show up on this page." />
      )}

      {shownReservations.length > 0 && (
        <div className="res-grid">
          {shownReservations.map((reservation) => (
            <ReservationCard
              key={reservation.id}
              reservation={reservation}
              book={books.find((item) => item.id === reservation.bookId)!}
              onCancel={handleCancel}
              onToggleNotify={handleToggleNotify}
            />
          ))}
        </div>
      )}
    </>
  );
}

// =============================================================================
// Component kecil: SATU kartu reservation.
// Dipisah supaya component utama di atas tidak terlalu panjang.
// Isi kartu berbeda tergantung status reservation-nya.
// =============================================================================

interface ReservationCardProps {
  reservation: Reservation;
  book: Book;
  onCancel: (reservation: Reservation, bookTitle: string) => void;
  onToggleNotify: (reservation: Reservation) => void;
}

function ReservationCard({ reservation, book, onCancel, onToggleNotify }: ReservationCardProps) {
  const status = reservation.status;

  return (
    // class res-available / res-pending / ... memberi warna garis kartu
    <article className={`res-card res-${status}`}>
      <Link to={`/books/${book.id}`}>
        <BookCover book={book} />
      </Link>
      <h3>{book.title}</h3>
      <p className="muted">{book.author}</p>
      <p className="tiny muted">{book.genres.join(', ')}</p>

      {/* AVAILABLE: buku siap diambil → pilih jadwal ambil, atau batal */}
      {status === 'available' && (
        <div className="res-actions">
          {reservation.pickupDate && (
            // pickupTime contohnya "13:00 - 14:00" → yang ditampilkan "13:00"
            <p className="pickup">Pickup: {fmtShort(reservation.pickupDate)} · {reservation.pickupTime?.split(' ')[0]}</p>
          )}
          <Link className="btn btn-primary btn-sm" to={`/borrow/${reservation.id}`}>
            {reservation.pickupDate ? 'Reschedule' : 'Borrow Now'}
          </Link>
          <button type="button" className="btn btn-gray btn-sm" onClick={() => onCancel(reservation, book.title)}>
            Cancel
          </button>
        </div>
      )}

      {/* PENDING: menunggu stok → bisa nyalakan/matikan notifikasi */}
      {status === 'pending' && (
        <div className="res-actions">
          <StatusBadge status="pending" />
          <label className="check">
            <input type="checkbox" checked={reservation.notify} onChange={() => onToggleNotify(reservation)} /> Notify me
          </label>
          <button type="button" className="link-btn" onClick={() => onCancel(reservation, book.title)}>
            Cancel
          </button>
        </div>
      )}

      {/* BORROWED / CANCELLED: hanya tampilkan label status */}
      {(status === 'borrowed' || status === 'cancelled') && (
        <div className="res-actions">
          <StatusBadge status={status} />
        </div>
      )}
    </article>
  );
}
