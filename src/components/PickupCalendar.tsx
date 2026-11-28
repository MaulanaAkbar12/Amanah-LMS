import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { MONTHS, parseISO, toISO } from '../lib/date';

interface PickupCalendarProps {
  value: string; // tanggal terpilih "2026-11-27", atau '' kalau belum memilih
  onChange: (date: string) => void; // dipanggil saat user mengklik tanggal
  firstDay: string; // tanggal paling awal yang boleh dipilih (besok)
  lastDay: string; // tanggal paling akhir yang boleh dipilih
}

// Nama hari di baris paling atas. Minggu di paling kanan karena perpustakaan tutup hari Minggu.
const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// Kalender 1 bulan untuk memilih tanggal ambil buku.
// Tanggal yang TIDAK bisa diklik: sebelum firstDay, sesudah lastDay, dan hari Minggu.
export default function PickupCalendar({ value, onChange, firstDay, lastDay }: PickupCalendarProps) {
  // Bulan yang sedang ditampilkan. Awalnya: bulan dari tanggal terpilih, atau bulan dari firstDay.
  const startDate = parseISO(value !== '' ? value : firstDay);
  const [year, setYear] = useState(startDate.getFullYear());
  const [month, setMonth] = useState(startDate.getMonth()); // 0 = Januari, 11 = Desember

  // ---------- Tombol bulan sebelumnya / berikutnya ----------

  // "2026-11" → dipakai untuk membandingkan bulan (teks bisa dibandingkan seperti angka)
  const shownMonth = `${year}-${String(month + 1).padStart(2, '0')}`;
  const canGoBack = shownMonth > firstDay.slice(0, 7);
  const canGoNext = shownMonth < lastDay.slice(0, 7);

  function goToPreviousMonth() {
    if (month === 0) {
      setMonth(11);
      setYear(year - 1);
    } else {
      setMonth(month - 1);
    }
  }

  function goToNextMonth() {
    if (month === 11) {
      setMonth(0);
      setYear(year + 1);
    } else {
      setMonth(month + 1);
    }
  }

  // ---------- Isi kotak-kotak tanggal ----------

  // Hari apa tanggal 1? getDay(): 0 = Minggu, 1 = Senin, ... 6 = Sabtu.
  // Karena kalender kita mulai dari Senin, geser supaya Senin = 0 ... Minggu = 6.
  const firstOfMonth = new Date(year, month, 1);
  const emptyCellsBefore = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate(); // "tanggal 0 bulan depan" = hari terakhir bulan ini

  const cells: (string | null)[] = []; // null = kotak kosong sebelum tanggal 1
  for (let i = 0; i < emptyCellsBefore; i++) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(toISO(new Date(year, month, day))); // contoh "2026-11-27"
  }

  function isDisabled(date: string) {
    const isSunday = parseISO(date).getDay() === 0;
    const outOfRange = date < firstDay || date > lastDay;
    return isSunday || outOfRange;
  }

  return (
    <div className="calendar">
      <div className="calendar-head">
        <button type="button" className="icon-btn" onClick={goToPreviousMonth} disabled={!canGoBack} aria-label="Previous month">
          <ChevronLeft size={20} />
        </button>
        <strong>{MONTHS[month]} {year}</strong>
        <button type="button" className="icon-btn" onClick={goToNextMonth} disabled={!canGoNext} aria-label="Next month">
          <ChevronRight size={20} />
        </button>
      </div>

      <div className="calendar-grid">
        {WEEK_DAYS.map((weekDay) => (
          <span key={weekDay} className="calendar-weekday">{weekDay}</span>
        ))}

        {cells.map((date, index) => {
          if (date === null) {
            return <span key={`empty-${index}`} />;
          }

          let className = 'calendar-day';
          if (date === value) className += ' on';

          return (
            <button
              key={date}
              type="button"
              className={className}
              disabled={isDisabled(date)}
              onClick={() => onChange(date)}
              aria-pressed={date === value}
              aria-label={parseISO(date).toDateString()}
            >
              {Number(date.slice(8, 10))} {/* "2026-11-07" → 7 */}
            </button>
          );
        })}
      </div>
    </div>
  );
}
