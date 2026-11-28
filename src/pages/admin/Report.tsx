import { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { EmptyState } from '../../components/ui';
import { useStore } from '../../context/StoreContext';
import { fmtDate, MONTHS, today } from '../../lib/date';
import {
  getBorrowingReportRequest, getFineReportRequest, getReservationReportRequest,
  type ApiBorrowingReport, type ApiFineReport, type ApiReportBorrowing, type ApiReservationReport,
} from '../../lib/api';

type ReportType = 'borrowing' | 'fine' | 'reservation';

// Bentuk data satu laporan: kartu angka di atas + tabel (judul kolom & isi baris)
interface ReportData {
  cards: { label: string; value: string | number }[];
  columns: string[];
  rows: string[][]; // setiap baris = array teks, satu teks per kolom
}

const REPORT_TYPES: { value: ReportType; label: string }[] = [
  { value: 'borrowing', label: 'Borrowing Report' },
  { value: 'fine', label: 'Fine Report' },
  { value: 'reservation', label: 'Reservation Report' },
];

// =============================================================================
// Fungsi bantu (bukan React)
// =============================================================================

// "overdue" → "Overdue"
function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// Kode urut yang mudah dibaca: ("B", 7) → "B007"
function makeCode(prefix: string, number: number) {
  return prefix + String(number).padStart(3, '0');
}

// Tanggal dari API "2026-10-02T00:00:00.000Z" → "2026-10-02" (null → undefined, ditampilkan "-")
function dateOnly(isoText: string | null) {
  if (!isoText) return undefined;
  return isoText.slice(0, 10);
}

// Status peminjaman untuk ditampilkan. OVERDUE tidak ada di database, jadi dihitung di sini.
function borrowingStatusText(borrowing: ApiReportBorrowing) {
  if (borrowing.status === 'RETURNED') return 'Returned';
  if (borrowing.dueDate.slice(0, 10) < today()) return 'Overdue'; // teks "YYYY-MM-DD" bisa dibandingkan langsung
  return 'Borrowing';
}

// Ubah tabel jadi teks CSV (format yang bisa dibuka Excel)
function toCsv(columns: string[], rows: string[][]) {
  // Setiap sel dibungkus tanda kutip. Kutip di dalam teks ditulis dobel ("" ) sesuai aturan CSV.
  const quote = (value: string) => `"${value.replace(/"/g, '""')}"`;
  const lines = [columns, ...rows].map((row) => row.map(quote).join(','));
  return lines.join('\r\n');
}

// =============================================================================
// Pembuat laporan: ubah data dari backend → kartu + baris tabel.
// Penyaringan per bulan/tahun & angka ringkasan sudah dikerjakan BACKEND (GET /api/stats/reports/...).
// Kode B007 / R003 diambil dari id database, jadi tidak berubah walaupun filter diganti.
// =============================================================================

function buildBorrowingReport(data: ApiBorrowingReport): ReportData {
  return {
    cards: [
      { label: 'Total Borrowings', value: data.summary.total },
      { label: 'Returned', value: data.summary.returned },
      { label: 'In Progress', value: data.summary.inProgress },
      { label: 'Overdue', value: data.summary.overdue },
    ],
    columns: ['Borrow ID', 'Member', 'Title', 'Borrow Date', 'Due Date', 'Return Date', 'Status'],
    rows: data.borrowings.map((borrowing) => [
      makeCode('B', borrowing.id),
      borrowing.member.name,
      borrowing.book.title,
      fmtDate(dateOnly(borrowing.borrowDate)),
      fmtDate(dateOnly(borrowing.dueDate)),
      fmtDate(dateOnly(borrowing.returnDate)),
      borrowingStatusText(borrowing),
    ]),
  };
}

function buildFineReport(data: ApiFineReport): ReportData {
  return {
    cards: [
      { label: 'Total Fines', value: `RM ${data.summary.total}` },
      { label: 'Collected', value: `RM ${data.summary.paid}` },
      { label: 'Outstanding', value: `RM ${data.summary.unpaid}` },
      { label: 'Waived', value: `RM ${data.summary.waived}` },
    ],
    columns: ['Member', 'Title', 'Due Date', 'Return Date', 'Days Late', 'Fine (RM)', 'Payment'],
    rows: data.fines.map((fine) => [
      fine.borrowing.member.name,
      fine.borrowing.book.title,
      fmtDate(dateOnly(fine.borrowing.dueDate)),
      fmtDate(dateOnly(fine.borrowing.returnDate)),
      String(fine.daysOverdue),
      String(Number(fine.amount)), // "5.00" → "5"
      capitalize(fine.status.toLowerCase()), // "UNPAID" → "Unpaid"
    ]),
  };
}

function buildReservationReport(data: ApiReservationReport): ReportData {
  return {
    cards: [
      { label: 'Total Reservations', value: data.summary.total },
      { label: 'Waiting / Ready', value: data.summary.active },
      { label: 'Borrowed', value: data.summary.completed },
      { label: 'Cancelled / Rejected', value: data.summary.closed },
    ],
    columns: ['Reservation ID', 'Member', 'Title', 'Reserved On', 'Pickup', 'Status'],
    rows: data.reservations.map((reservation) => {
      let pickup = '-';
      if (reservation.pickupDate) {
        const startTime = reservation.pickupTime ? reservation.pickupTime.split(' ')[0] : '';
        pickup = `${fmtDate(dateOnly(reservation.pickupDate))} ${startTime}`;
      }
      return [
        makeCode('R', reservation.id),
        reservation.user.name,
        reservation.book.title,
        fmtDate(dateOnly(reservation.reservedAt)),
        pickup,
        capitalize(reservation.status.toLowerCase()),
      ];
    }),
  };
}

// Kosong = belum ada data (sedang memuat / gagal)
const EMPTY_REPORT: ReportData = { cards: [], columns: [], rows: [] };

// =============================================================================
// Component halaman
// =============================================================================

export default function Report() {
  const { borrowings, reservations } = useStore();
  const thisYear = new Date().getFullYear();

  const [reportType, setReportType] = useState<ReportType>('borrowing');
  const [month, setMonth] = useState('all'); // 'all' atau '1'–'12'
  const [year, setYear] = useState(String(thisYear));

  // Laporan dari backend
  const [report, setReport] = useState<ReportData>(EMPTY_REPORT);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Ambil laporan setiap kali jenis / bulan / tahun berubah.
  // [reportType, month, year] = "jalankan ulang kalau salah satu dari ini berubah".
  useEffect(() => {
    let isCurrent = true; // jadi false kalau user sudah ganti pilihan sebelum data lama datang

    async function load() {
      setIsLoading(true);
      setLoadError('');
      try {
        let data: ReportData;
        if (reportType === 'borrowing') {
          data = buildBorrowingReport(await getBorrowingReportRequest(year, month));
        } else if (reportType === 'fine') {
          data = buildFineReport(await getFineReportRequest(year, month));
        } else {
          data = buildReservationReport(await getReservationReportRequest(year, month));
        }
        if (isCurrent) setReport(data);
      } catch {
        if (isCurrent) {
          setReport(EMPTY_REPORT);
          setLoadError('Could not load the report. Is the backend running?');
        }
      }
      if (isCurrent) setIsLoading(false);
    }

    load();
    // Fungsi "bersih-bersih": dipanggil React sebelum effect berikutnya berjalan
    return () => {
      isCurrent = false;
    };
  }, [reportType, month, year]);

  // Pilihan tahun: tahun ini + semua tahun yang ada di data. Set = kumpulan tanpa duplikat.
  const yearSet = new Set<number>([thisYear]);
  for (const borrowing of borrowings) yearSet.add(Number(borrowing.borrowDate.slice(0, 4)));
  for (const reservation of reservations) yearSet.add(Number(reservation.createdAt.slice(0, 4)));
  const yearOptions = [...yearSet].sort((a, b) => b - a); // terbaru di atas

  // Judul yang hanya muncul saat dicetak (class print-only)
  const reportLabel = REPORT_TYPES.find((type) => type.value === reportType)?.label;
  const periodLabel = month === 'all' ? 'All months' : MONTHS[Number(month) - 1];

  // Tombol Download: buat file CSV di browser lalu "klik" link download-nya
  function handleDownload() {
    const csvText = '﻿' + toCsv(report.columns, report.rows); // ﻿ supaya Excel membaca huruf dengan benar
    const file = new Blob([csvText], { type: 'text/csv;charset=utf-8' });
    const fileUrl = URL.createObjectURL(file);

    const link = document.createElement('a');
    link.href = fileUrl;
    link.download = `amanah-${reportType}-report-${year}-${month}.csv`;
    link.click();

    URL.revokeObjectURL(fileUrl); // bersihkan memori
  }

  return (
    <>
      <h1 className="page-title">Report</h1>

      {/* ===== Pilihan laporan (no-print = tidak ikut dicetak) ===== */}
      <div className="toolbar no-print">
        <label>
          Report type
          <select value={reportType} onChange={(event) => setReportType(event.target.value as ReportType)}>
            {REPORT_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
          </select>
        </label>
        <label>
          Month
          <select value={month} onChange={(event) => setMonth(event.target.value)}>
            <option value="all">All months</option>
            {MONTHS.map((monthName, index) => <option key={monthName} value={index + 1}>{monthName}</option>)}
          </select>
        </label>
        <label>
          Year
          <select value={year} onChange={(event) => setYear(event.target.value)}>
            {yearOptions.map((option) => <option key={option}>{option}</option>)}
          </select>
        </label>
      </div>

      <div className="report-sheet">
        <h2 className="print-only">Amanah Library – {reportLabel} ({periodLabel} {year})</h2>

        <div className="stat-row">
          {report.cards.map((card) => (
            <div key={card.label} className="panel stat-plain">
              <span>{card.label}</span>
              <strong>{card.value}</strong>
            </div>
          ))}
        </div>

        <section className="panel flush">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>{report.columns.map((column) => <th key={column}>{column}</th>)}</tr>
              </thead>
              <tbody>
                {report.rows.map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
            {isLoading && <p className="center muted">Loading report…</p>}
            {loadError && <p className="center bad-text">{loadError}</p>}
            {!isLoading && !loadError && report.rows.length === 0 && (
              <EmptyState title="No data for this period" hint="Try another month or year." />
            )}
          </div>

          <div className="report-actions no-print">
            <button type="button" className="btn btn-danger btn-sm" onClick={handleDownload} disabled={report.rows.length === 0}>
              <Download size={16} aria-hidden /> Download
            </button>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => window.print()}>
              <Printer size={16} aria-hidden /> Print
            </button>
          </div>
        </section>
      </div>
    </>
  );
}
