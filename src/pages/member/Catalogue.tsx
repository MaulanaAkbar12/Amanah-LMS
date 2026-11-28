import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookCover, EmptyState, PageTop, SearchBar } from '../../components/ui';
import { useStore } from '../../context/StoreContext';
import type { Book } from '../../types';

// Pilihan di dropdown samping search bar.
// value = kode yang dipakai di program, label = teks yang dilihat user.
const FILTER_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'title', label: 'Title' },
  { value: 'author', label: 'Author' },
  { value: 'genre', label: 'Genre' },
];

// Cek apakah satu buku cocok dengan kata pencarian.
// Ini fungsi biasa (bukan React), jadi bisa ditaruh di luar component.
function isBookMatch(book: Book, searchText: string, filter: string) {
  const matchTitle = book.title.toLowerCase().includes(searchText);
  const matchAuthor = book.author.toLowerCase().includes(searchText);
  const matchGenre = book.genres.some((genre) => genre.toLowerCase().includes(searchText));

  if (filter === 'title') return matchTitle;
  if (filter === 'author') return matchAuthor;
  if (filter === 'genre') return matchGenre;
  return matchTitle || matchAuthor || matchGenre; // filter 'all'
}

export default function Catalogue() {
  // Data semua buku diambil dari StoreContext
  const { books } = useStore();

  // State: hal-hal yang bisa diubah user di halaman ini
  const [searchText, setSearchText] = useState('');
  const [filter, setFilter] = useState('all');

  // Hitung daftar buku yang ditampilkan.
  // Dihitung ulang otomatis setiap kali searchText atau filter berubah,
  // karena React memanggil ulang fungsi Catalogue() setiap state berubah.
  const keyword = searchText.trim().toLowerCase();
  let shownBooks = books;
  if (keyword !== '') {
    shownBooks = books.filter((book) => isBookMatch(book, keyword, filter));
  }

  return (
    <>
      <PageTop>
        <SearchBar
          value={searchText}
          onChange={setSearchText}
          placeholder="Search Book or Authors here......"
          filter={filter}
          onFilter={setFilter}
          options={FILTER_OPTIONS}
        />
      </PageTop>

      {/* Kalau tidak ada buku yang cocok, tampilkan pesan kosong */}
      {shownBooks.length === 0 && (
        <EmptyState title="No books found" hint="Try another title, author or genre." />
      )}

      {/* Kalau ada, tampilkan grid kartu buku */}
      {shownBooks.length > 0 && (
        <div className="book-grid">
          {shownBooks.map((book) => (
            // key wajib unik supaya React bisa membedakan tiap kartu
            <Link key={book.id} to={`/books/${book.id}`} className="book-card">
              <BookCover book={book} />

              <div className="book-card-info">
                <strong>{book.title}</strong>
                <span>{book.author}</span>

                {/* Badge hanya muncul kalau stok habis */}
                {book.stock < 1 && <span className="badge badge-pending">Out of stock</span>}
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
