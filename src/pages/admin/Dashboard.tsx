import { useEffect, useState } from 'react';
import { AlarmClock, Book, Bookmark, Users } from 'lucide-react';
import { EmptyState, StatCard } from '../../components/ui';
import { useStore } from '../../context/StoreContext';
import { fmtDate } from '../../lib/date';
import { getDashboardRequest, type ApiDashboard } from '../../lib/api';

export default function Dashboard() {
  const { books, reservations, users } = useStore();

  // Angka-angka dari backend (GET /api/stats/dashboard). null = belum datang.
  const [stats, setStats] = useState<ApiDashboard | null>(null);
  const [loadError, setLoadError] = useState('');

  // useEffect dengan [] = jalankan SEKALI saat halaman dibuka (mirip "on page load")
  useEffect(() => {
    getDashboardRequest()
      .then((data) => setStats(data))
      .catch(() => setLoadError('Could not load statistics. Is the backend running?'));
  }, []);

  // Selama data belum datang, kartu menampilkan "…"
  function show(value: number | undefined) {
    if (value === undefined) return '…';
    return value;
  }

  const dueToday = stats ? stats.dueToday : [];

  // Reservation yang masih aktif (belum diambil / belum dibatalkan)
  const activeReservations = reservations.filter(
    (reservation) => reservation.status === 'available' || reservation.status === 'pending',
  );

  // Fungsi bantu: cari user / buku berdasarkan id
  function findUser(userId: number) {
    return users.find((user) => user.id === userId);
  }
  function findBook(bookId: number) {
    return books.find((book) => book.id === bookId);
  }

  return (
    <>
      <h1 className="page-title">Dashboard</h1>
      {loadError && <p className="bad-text">{loadError}</p>}

      {/* ===== 4 kartu angka (dihitung backend) ===== */}
      <div className="stat-grid">
        <StatCard icon={Book} label="Books" value={show(stats?.totalCopies)} />
        <StatCard icon={Bookmark} label="Borrowed" value={show(stats?.borrowed)} />
        <StatCard icon={AlarmClock} label="Overdue" value={show(stats?.overdue)} />
        <StatCard icon={Users} label="Users" value={show(stats?.members)} />
      </div>

      {/* ===== Tabel: jatuh tempo hari ini ===== */}
      <section className="panel">
        <h2>Borrowings Due Today</h2>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>No</th><th>User Detail</th><th>Username</th><th>Books</th><th>Date of Borrowing</th></tr>
            </thead>
            <tbody>
              {/* Data dari backend sudah berisi member & judul buku */}
              {dueToday.map((borrowing, index) => (
                <tr key={borrowing.id}>
                  <td>{index + 1}</td>
                  <td>
                    {borrowing.member.name}
                    <br />
                    <span className="muted tiny">{borrowing.member.studentId}</span>
                  </td>
                  {/* username = bagian email sebelum @. "sari@amanah.com" → "sari" */}
                  <td>{borrowing.member.email.split('@')[0]}</td>
                  <td>{borrowing.book.title}</td>
                  <td>{fmtDate(borrowing.borrowDate.slice(0, 10))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {dueToday.length === 0 && <EmptyState title="No borrowings are due today" />}
        </div>
      </section>

      {/* ===== Tabel: reservation aktif ===== */}
      <section className="panel">
        <h2>Reservation List</h2>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>No</th><th>Book Name</th><th>Member</th><th>Genre</th><th>Date Added</th></tr>
            </thead>
            <tbody>
              {activeReservations.map((reservation, index) => {
                const book = findBook(reservation.bookId);
                const member = findUser(reservation.userId);
                return (
                  <tr key={reservation.id}>
                    <td>{index + 1}</td>
                    <td>{book?.title}</td>
                    <td>{member?.name}</td>
                    <td>{book?.genres.join(', ')}</td>
                    <td>{fmtDate(reservation.createdAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {activeReservations.length === 0 && <EmptyState title="No active reservations" />}
        </div>
      </section>
    </>
  );
}
