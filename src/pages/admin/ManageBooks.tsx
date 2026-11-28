import { useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { EmptyState } from '../../components/ui';
import BookFormModal from '../../components/BookFormModal';
import { useStore } from '../../context/StoreContext';
import type { Book } from '../../types';
import { confirmDialog, errorAlert, toast } from '../../lib/alert';
import { fmtDate } from '../../lib/date';

export default function ManageBooks() {
  const { books, genres, deleteBook } = useStore();

  const [searchText, setSearchText] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('all');

  // Popup form tambah/edit buku
  const [isFormOpen, setIsFormOpen] = useState(false);
  // Buku yang sedang diedit. null = mode TAMBAH buku baru.
  const [bookBeingEdited, setBookBeingEdited] = useState<Book | null>(null);

  // ---------- Saring daftar buku ----------
  const keyword = searchText.trim().toLowerCase();
  const shownBooks = books.filter((book) => {
    const genreMatch = selectedGenre === 'all' || book.genres.includes(selectedGenre);
    const textMatch =
      keyword === '' ||
      book.title.toLowerCase().includes(keyword) ||
      book.author.toLowerCase().includes(keyword) ||
      book.isbn.includes(keyword);
    return genreMatch && textMatch;
  });

  // ---------- Aksi tombol ----------

  function openAddForm() {
    setBookBeingEdited(null);
    setIsFormOpen(true);
  }

  function openEditForm(book: Book) {
    setBookBeingEdited(book);
    setIsFormOpen(true);
  }

  function closeForm() {
    setIsFormOpen(false);
  }

  async function handleDelete(book: Book) {
    const userSaidYes = await confirmDialog(`Delete "${book.title}"?`, 'This removes the book from the catalogue.', 'Yes, delete', 'Cancel');
    if (!userSaidYes) return;

    const result = await deleteBook(book); // tunggu jawaban backend
    if (result.ok) {
      toast('Book deleted');
    } else {
      // contoh dari backend: buku punya riwayat peminjaman/reservation, jadi tidak boleh dihapus
      errorAlert('Cannot delete', result.message);
    }
  }

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">Manage Books</h1>
        <button type="button" className="btn btn-primary btn-sm" onClick={openAddForm}>
          <Plus size={16} aria-hidden /> Add Book
        </button>
      </div>

      {/* ===== Pencarian + filter genre ===== */}
      <div className="toolbar">
        <label className="grow">
          Search
          <span className="input-icon">
            <input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Title, author or ISBN" />
            <Search size={18} aria-hidden />
          </span>
        </label>
        <label>
          Genre
          <select value={selectedGenre} onChange={(event) => setSelectedGenre(event.target.value)}>
            <option value="all">All</option>
            {genres.map((genre) => <option key={genre}>{genre}</option>)}
          </select>
        </label>
      </div>

      {/* ===== Tabel buku ===== */}
      <section className="panel flush">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>No</th><th>Title</th><th>Author</th><th>Genre</th><th>Stock (shelf / total)</th><th>Date Added</th><th>Action</th></tr>
            </thead>
            <tbody>
              {shownBooks.map((book, index) => (
                <tr key={book.id}>
                  <td>{index + 1}</td>
                  <td>{book.title}</td>
                  <td>{book.author}</td>
                  <td>{book.genres.join(', ')}</td>
                  {/* contoh "2 / 4" = 2 di rak dari total 4 eksemplar */}
                  <td>{book.totalCopies !== undefined ? `${book.stock} / ${book.totalCopies}` : book.stock}</td>
                  <td>{fmtDate(book.addedAt)}</td>
                  <td>
                    <div className="row-actions">
                      <button type="button" className="icon-btn" onClick={() => openEditForm(book)} aria-label={`Edit ${book.title}`}>
                        <Pencil size={18} />
                      </button>
                      <button type="button" className="icon-btn bad" onClick={() => handleDelete(book)} aria-label={`Delete ${book.title}`}>
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {shownBooks.length === 0 && <EmptyState title="No books match your search" />}
        </div>
      </section>

      {/* Popup form. bookBeingEdited null → tambah, ada isinya → edit.
          ?? undefined: ubah null jadi undefined karena BookFormModal memakai undefined untuk "tidak ada buku" */}
      {isFormOpen && <BookFormModal book={bookBeingEdited ?? undefined} onClose={closeForm} />}
    </>
  );
}
