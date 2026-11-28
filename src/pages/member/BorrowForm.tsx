import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { BookCover, EmptyState } from '../../components/ui';
import { useStore } from '../../context/StoreContext';
import { FINE_PER_DAY, LOAN_DAYS, PICKUP_DAYS_AHEAD, PICKUP_SLOTS } from '../../data/config';
import { addDays, fmtLong, today } from '../../lib/date';
import PickupCalendar from '../../components/PickupCalendar';
import { errorAlert, success } from '../../lib/alert';

// Halaman ini dibuka dari tombol "Borrow Now" / "Reschedule" di My Reservation.
// Member memilih tanggal & jam untuk datang mengambil buku ke perpustakaan.
export default function BorrowForm() {
  // URL: /borrow/:reservationId  → contoh /borrow/4 (teks → Number())
  const { reservationId } = useParams();
  const navigate = useNavigate();
  const { reservations, books, schedulePickup } = useStore();

  const reservation = reservations.find((item) => item.id === Number(reservationId));
  const book = books.find((item) => item.id === reservation?.bookId);

  // Pilihan yang sedang dipilih user.
  // Kalau sebelumnya sudah pernah memilih (Reschedule), pakai pilihan lama sebagai nilai awal.
  const [selectedDate, setSelectedDate] = useState(reservation?.pickupDate ?? '');
  const [selectedTime, setSelectedTime] = useState(reservation?.pickupTime ?? '');
  // true selama menunggu jawaban backend → tombol dimatikan supaya tidak diklik 2x
  const [isSaving, setIsSaving] = useState(false);

  // Hanya reservation berstatus 'available' (buku siap diambil) yang boleh dijadwalkan
  if (!reservation || !book || reservation.status !== 'available') {
    return <EmptyState title="This reservation is not ready for pickup" hint="Go back to My Reservation and pick an available book." />;
  }

  // Rentang tanggal di kalender: mulai besok sampai 14 hari lagi (Minggu dimatikan oleh kalendernya)
  const firstPickupDay = addDays(today(), 1);
  const lastPickupDay = addDays(today(), PICKUP_DAYS_AHEAD);

  // Tombol Confirm baru aktif kalau tanggal DAN jam sudah dipilih
  const canConfirm = selectedDate !== '' && selectedTime !== '';

  async function handleConfirm() {
    if (!reservation) return;

    // Kirim ke backend (PATCH /api/reservations/:id/pickup). Backend mengecek ulang tanggal & jamnya.
    setIsSaving(true);
    const result = await schedulePickup(reservation, selectedDate, selectedTime);
    setIsSaving(false);
    if (!result.ok) {
      errorAlert('Cannot save pickup time', result.message);
      return;
    }

    const startTime = selectedTime.split(' ')[0]; // "13:00 - 14:00" → "13:00"
    await success('Success', `Collect your book on ${fmtLong(selectedDate)} at ${startTime}`);
    navigate('/reservations');
  }

  return (
    <div className="two-col">
      {/* ===== Kiri: ringkasan buku & aturan pinjam ===== */}
      <aside className="panel summary">
        <h2>Borrowing Summary</h2>
        <BookCover book={book} />
        <h3>{book.title}</h3>
        <p className="muted">{book.author}</p>
        <dl className="kv">
          <dt>Borrowing Duration</dt><dd>{LOAN_DAYS} days</dd>
          <dt>Fee</dt><dd>Free</dd>
          <dt>Late fine</dt><dd>RM {FINE_PER_DAY} / day</dd>
        </dl>
      </aside>

      {/* ===== Kanan: pilih tanggal & jam ===== */}
      <section className="panel">
        <h2>Finalize Your Borrowing</h2>

        <h3 id="pick-date">Select Date</h3>
        <PickupCalendar value={selectedDate} onChange={setSelectedDate} firstDay={firstPickupDay} lastDay={lastPickupDay} />
        <p className="muted tiny" aria-live="polite">
          {selectedDate !== '' ? `Selected: ${fmtLong(selectedDate)}` : 'No date selected yet.'}
        </p>

        <h3 id="pick-time">Select Time</h3>
        <div className="chips" role="radiogroup" aria-labelledby="pick-time">
          {PICKUP_SLOTS.map((slot) => (
            <button
              key={slot}
              type="button"
              role="radio"
              aria-checked={selectedTime === slot}
              className={selectedTime === slot ? 'chip on' : 'chip'}
              onClick={() => setSelectedTime(slot)}
            >
              {slot}
            </button>
          ))}
        </div>

        <p className="muted tiny">The library is open Monday–Saturday. Bring your student card when you collect the book.</p>

        <div className="form-actions">
          <button type="button" className="btn btn-primary" disabled={!canConfirm || isSaving} onClick={handleConfirm}>
            {isSaving ? 'Saving…' : 'Confirm Borrowing'}
          </button>
          <button type="button" className="btn btn-gray" onClick={() => navigate(-1)}>Cancel</button>
        </div>
      </section>
    </div>
  );
}
