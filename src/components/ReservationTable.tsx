import { useState } from 'react';
import { Check, Trash2, X } from 'lucide-react';
import { EmptyState, SearchBar, StatusBadge } from './ui';
import { useStore } from '../context/StoreContext';
import { confirmDialog, errorAlert, toast } from '../lib/alert';
import { fmtShort } from '../lib/date';
import type { Book, Reservation, User } from '../types';

interface ReservationTableProps {
  scheduledOnly?: boolean; // true = hanya reservation yang member-nya SUDAH memilih jadwal ambil
  searchable?: boolean; // true = tampilkan search bar di atas tabel
  deleteIcon?: 'x' | 'trash'; // ikon tombol batal: silang (X) atau tong sampah
}

// Tabel reservation aktif untuk librarian. Dipakai di 2 tempat:
//   - halaman Reservations          → <ReservationTable />
//   - popup Pending Pickup di Borrow → <ReservationTable scheduledOnly searchable deleteIcon="trash" />
// Nilai setelah "=" adalah nilai bawaan kalau prop tidak dikirim.
export default function ReservationTable({ scheduledOnly = false, searchable = false, deleteIcon = 'x' }: ReservationTableProps) {
  const { reservations, books, users, approvePickup, cancelReservation } = useStore();
  const [searchText, setSearchText] = useState('');

  const keyword = searchText.trim().toLowerCase();

  // Kumpulkan baris tabel: reservation aktif + data buku & member-nya
  const rows: { reservation: Reservation; book: Book; member: User }[] = [];
  for (const reservation of reservations) {
    const isActive = reservation.status === 'available' || reservation.status === 'pending';
    if (!isActive) continue;
    if (scheduledOnly && !reservation.pickupDate) continue;

    const book = books.find((item) => item.id === reservation.bookId);
    const member = users.find((item) => item.id === reservation.userId);
    if (!book || !member) continue; // data tidak lengkap → lewati

    const textMatch =
      keyword === '' ||
      member.name.toLowerCase().includes(keyword) ||
      member.studentId.toLowerCase().includes(keyword) ||
      book.title.toLowerCase().includes(keyword);
    if (!textMatch) continue;

    rows.push({ reservation, book, member });
  }

  // Tombol centang: member datang & buku diserahkan → jadi borrowing
  async function handleApprove(reservation: Reservation, bookTitle: string, memberName: string) {
    const userSaidYes = await confirmDialog(
      'Hand over this book?',
      `"${bookTitle}" will be recorded as borrowed by ${memberName}.`,
      'Yes, confirm',
      'Not yet',
    );
    if (!userSaidYes) return;

    // Kirim ke backend (POST /api/borrowings). Backend: stok -1, reservasi COMPLETED, peminjaman baru.
    const result = await approvePickup(reservation);
    if (result.ok) {
      toast('Borrowing recorded');
    } else {
      errorAlert('Cannot confirm', result.message);
    }
  }

  // Tombol X / tong sampah: tolak reservation (di database jadi REJECTED)
  async function handleReject(reservation: Reservation, bookTitle: string, memberName: string) {
    const userSaidYes = await confirmDialog(
      'Cancel this reservation?',
      `"${bookTitle}" for ${memberName} will be cancelled.`,
      'Yes, cancel',
      'Keep',
    );
    if (!userSaidYes) return;

    const result = await cancelReservation(reservation);
    if (!result.ok) {
      errorAlert('Cannot cancel', result.message);
      return;
    }
    toast('Reservation cancelled', 'info');
  }

  let emptyHint = 'There are no active reservations.';
  if (scheduledOnly) emptyHint = 'No member is waiting to pick up a book.';

  return (
    <>
      {searchable && <SearchBar value={searchText} onChange={setSearchText} placeholder="Search member or book" />}

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>No</th><th>Title</th><th>Name</th><th>Student ID</th><th>Stock</th><th>Date</th><th>Time</th><th>Status</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ reservation, book, member }, index) => {
              // Centang hanya bisa diklik kalau member sudah pilih jadwal DAN stok masih ada
              const canApprove = reservation.pickupDate !== undefined && book.stock > 0;

              return (
                <tr key={reservation.id}>
                  <td>{index + 1}</td>
                  <td>{book.title}</td>
                  <td>{member.name}</td>
                  <td>{member.studentId}</td>
                  <td>{book.stock}</td>
                  <td>{reservation.pickupDate ? fmtShort(reservation.pickupDate) : '—'}</td>
                  <td>{reservation.pickupTime ? reservation.pickupTime.split(' ')[0] : '—'}</td>
                  <td><StatusBadge status={reservation.status} /></td>
                  <td>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="icon-btn ok"
                        disabled={!canApprove}
                        onClick={() => handleApprove(reservation, book.title, member.name)}
                        aria-label={`Confirm pickup of ${book.title}`}
                        title={reservation.pickupDate ? 'Confirm pickup' : 'Member has not chosen a pickup time yet'}
                      >
                        <Check size={18} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn bad"
                        onClick={() => handleReject(reservation, book.title, member.name)}
                        aria-label={`Cancel reservation of ${book.title}`}
                        title="Cancel reservation"
                      >
                        {deleteIcon === 'trash' ? <Trash2 size={18} /> : <X size={18} />}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 && <EmptyState title="Nothing to show" hint={emptyHint} />}
      </div>
    </>
  );
}
