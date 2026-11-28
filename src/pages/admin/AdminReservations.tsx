import ReservationTable from '../../components/ReservationTable';

// Halaman ini sangat pendek karena semua isinya ada di component ReservationTable
// (components/ReservationTable.tsx). Tabel yang sama juga dipakai di popup
// "Pending Pickup" pada halaman AdminBorrow.
export default function AdminReservations() {
  return (
    <>
      <h1 className="page-title">Reservations</h1>
      <p className="muted">
        Approve a reservation once the member collects the book. Members who haven't chosen a pickup time yet can't be approved.
      </p>
      <section className="panel flush">
        <ReservationTable />
      </section>
    </>
  );
}
