import { Link, useNavigate, useParams } from 'react-router-dom';
import { BookCover, EmptyState, StarRating } from '../../components/ui';
import { useStore } from '../../context/StoreContext';
import { confirmDialog, errorAlert, success } from '../../lib/alert';

export default function BookDetail() {
  // Ambil id buku dari URL. Contoh: /books/3 → bookId = '3' (selalu TEKS, karena bagian dari alamat)
  // (nama "id" berasal dari App.tsx: <Route path="/books/:id" ...>)
  const { id: bookId } = useParams();
  const navigate = useNavigate();
  const { books, isLoadingBooks, reservations, currentUser, reserve } = useStore();

  // Cari buku yang id-nya sama dengan id di URL
  // Number('3') → 3, supaya bisa dibandingkan dengan id angka dari database
  const book = books.find((item) => item.id === Number(bookId));

  // Kalau tidak ketemu (misalnya URL salah ketik), tampilkan pesan lalu berhenti di sini
  if (!book) {
    // Daftar buku belum datang dari backend → jangan bilang "not found" dulu
    if (isLoadingBooks) {
      return <p className="center muted">Loading…</p>;
    }
    return <EmptyState title="Book not found" hint="It may have been removed from the catalogue." />;
  }

  // Rata-rata rating dan jumlah orang yang memberi rating (dihitung backend dari SEMUA member)
  const rating = { avg: book.ratingAverage ?? 0, count: book.ratingCount };

  // Apakah user ini sudah punya reservation aktif untuk buku ini?
  const myActiveReservation = reservations.find((reservation) => {
    const isMine = reservation.userId === currentUser?.id;
    const isThisBook = reservation.bookId === book.id;
    const isActive = reservation.status === 'available' || reservation.status === 'pending';
    return isMine && isThisBook && isActive;
  });
  const alreadyReserved = myActiveReservation !== undefined;

  // Stok habis → user masuk daftar tunggu (waiting list)
  const isOutOfStock = book.stock < 1;

  // Buku lain dari penulis yang sama (untuk bagian "More from ...")
  const otherBooksByAuthor = books.filter((item) => item.author === book.author && item.id !== book.id);

  // Dipanggil saat tombol RESERVE NOW / JOIN WAITING LIST diklik
  async function handleReserve() {
    if (!currentUser || !book) return;

    // 1. Tanya konfirmasi dulu
    let confirmMessage = 'We will hold a copy for you. Next, choose when to pick it up.';
    if (isOutOfStock) {
      confirmMessage = 'All copies are borrowed. You will join the waiting list and get an email when it is available.';
    }
    const userSaidYes = await confirmDialog(`Reserve "${book.title}"?`, confirmMessage, 'Reserve', 'Cancel');
    if (!userSaidYes) return;

    // 2. Kirim ke backend lewat StoreContext (POST /api/reservations)
    const result = await reserve(book);
    if (!result.ok) {
      errorAlert('Cannot reserve', result.message);
      return;
    }

    // 3. Beri tahu user berhasil, lalu pindah ke halaman My Reservation.
    //    Backend yang memutuskan statusnya: 'available' (stok ada) atau 'pending' (daftar tunggu)
    if (result.data === 'pending') {
      await success('Added to waiting list', 'We will email you when a copy is back.');
    } else {
      await success('Reserved!', 'Open My Reservation and tap "Borrow Now" to pick a pickup time.');
    }
    navigate('/reservations');
  }

  // Teks kecil di sebelah bintang rating
  let ratingText = 'No ratings yet';
  if (rating.count > 0) {
    ratingText = `${rating.avg.toFixed(1)} (${rating.count})`;
  }

  // Cover buku dipakai juga sebagai background buram di belakang halaman
  let backgroundStyle = undefined;
  if (book.cover) {
    backgroundStyle = { backgroundImage: `url(${book.cover})` };
  }

  return (
    <div className="detail">
      <div className="detail-bg" style={backgroundStyle} aria-hidden />
      <h1 className="detail-heading">Book Detail</h1>

      <section className="detail-top">
        {/* Kiri: info singkat */}
        <div className="detail-info">
          <p>Title: <strong>{book.title}</strong></p>
          <p>Author: {book.author}</p>
          <p>Genre: {book.genres.join(', ')}</p>
        </div>

        {/* Tengah: cover */}
        <BookCover book={book} className="detail-cover" />

        {/* Kanan: rating + detail teknis */}
        <aside className="panel detail-tech">
          <h2>Rating and technical details</h2>
          <p className="rating-row">
            Rating: <StarRating value={rating.avg} />
            <span className="muted tiny">{ratingText}</span>
          </p>

          <h3>Technical Details:</h3>
          <dl className="tech-list">
            <dt>Year of publication</dt><dd>{book.year}</dd>
            <dt>Publisher</dt><dd>{book.publisher}</dd>
            <dt>ISBN</dt><dd>{book.isbn}</dd>
            <dt>Language</dt><dd>{book.language}</dd>
            <dt>Stock</dt><dd>{book.stock}</dd>
          </dl>
        </aside>
      </section>

      {/* Tombol aksi: kalau sudah reserve → link ke reservation, kalau belum → tombol reserve */}
      <div className="detail-cta">
        {alreadyReserved && (
          <Link to="/reservations" className="btn btn-soft">Already reserved – view reservation</Link>
        )}
        {!alreadyReserved && (
          <button type="button" className="btn btn-primary" onClick={handleReserve}>
            {isOutOfStock ? 'JOIN WAITING LIST' : 'RESERVE NOW'}
          </button>
        )}
      </div>

      <section className="panel synopsis">
        <h2>Synopsis</h2>
        <p>{book.synopsis || 'No synopsis available yet.'}</p>
      </section>

      {/* Bagian ini hanya muncul kalau penulisnya punya buku lain */}
      {otherBooksByAuthor.length > 0 && (
        <section className="more">
          <h2>More from {book.author}</h2>
          <div className="more-row">
            {otherBooksByAuthor.map((otherBook) => (
              <Link key={otherBook.id} to={`/books/${otherBook.id}`} aria-label={otherBook.title}>
                <BookCover book={otherBook} />
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
