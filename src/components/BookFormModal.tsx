import { useRef, useState } from 'react';
import { Camera, Plus } from 'lucide-react';
import { Modal } from './ui';
import { useStore } from '../context/StoreContext';
import type { Book } from '../types';
import { promptText, toast, warnAlert, errorAlert } from '../lib/alert';
import type { BookPayload } from '../lib/api';

interface BookFormModalProps {
  book?: Book; // ada = mode EDIT buku ini, tidak ada = mode TAMBAH buku baru
  onClose: () => void; // dipanggil untuk menutup popup
}

// Popup form tambah/edit buku. Dipakai di halaman ManageBooks.
// Data dikirim ke backend (POST /api/books atau PUT /api/books/:id) lewat StoreContext.
export default function BookFormModal({ book, onClose }: BookFormModalProps) {
  const { categories, addBook, updateBook, addCategory, uploadCover } = useStore();
  const isEditMode = book !== undefined;

  // Kategori awal: mode edit → cari id kategori dari nama genre buku ini
  const initialCategory = categories.find((category) => category.name === book?.genres[0]);

  // Isi form. Angka (year, total) disimpan sebagai TEKS selama diketik, baru diubah jadi angka saat disimpan.
  const [title, setTitle] = useState(book?.title ?? '');
  const [author, setAuthor] = useState(book?.author ?? '');
  const [publisher, setPublisher] = useState(book?.publisher ?? '');
  const [isbn, setIsbn] = useState(book?.isbn ?? '');
  const [year, setYear] = useState(book && book.year > 0 ? String(book.year) : '');
  const [totalCopies, setTotalCopies] = useState(book ? String(book.totalCopies ?? book.stock) : '');
  const [language, setLanguage] = useState(book?.language ?? 'Indonesia');
  const [synopsis, setSynopsis] = useState(book?.synopsis ?? '');
  const [categoryId, setCategoryId] = useState(initialCategory ? String(initialCategory.id) : '');

  // Cover: file baru yang dipilih (belum diunggah) + gambar yang ditampilkan di form
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState(book?.cover);
  // useRef = "pegangan" ke <input type="file"> yang disembunyikan
  const fileInputRef = useRef<HTMLInputElement>(null);

  // true selama menunggu jawaban backend → tombol dimatikan supaya tidak diklik 2x
  const [isSaving, setIsSaving] = useState(false);

  // ---------- Cover ----------

  function handleCoverChosen(file: File | undefined) {
    if (!file) return; // user menutup jendela pilih file

    // Cek cepat di browser (backend tetap mengecek ulang)
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      warnAlert('Wrong file type', 'Only JPG, PNG or WEBP images are allowed.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      warnAlert('Image too large', 'Image must be smaller than 2 MB.');
      return;
    }

    setCoverFile(file);
    // URL.createObjectURL = alamat sementara untuk menampilkan file dari komputer user, SEBELUM diunggah
    setCoverPreview(URL.createObjectURL(file));
  }

  // ---------- Kategori baru ----------

  async function handleCreateCategory() {
    const name = await promptText('New category', 'Category name');
    if (!name) return;

    const result = await addCategory(name);
    if (!result.ok || !result.data) {
      errorAlert('Cannot add category', result.message);
      return;
    }
    setCategoryId(String(result.data.id)); // langsung pilih kategori baru itu
    toast('Category added');
  }

  // ---------- Simpan ----------

  // Pengecekan cepat di browser. Backend tetap mengecek ulang (jangan pernah hanya percaya frontend).
  function findError(): string | null {
    if (title.trim() === '' || author.trim() === '') return 'Title and author are required.';
    if (categoryId === '') return 'Choose a category.';
    if (!/^[\d-]{10,17}$/.test(isbn.trim())) return 'ISBN: use 10–13 digits, hyphens allowed (e.g. 978-602-03-5117-9).';
    if (year !== '' && !Number.isInteger(Number(year))) return 'Enter a valid publication year.';
    if (!Number.isInteger(Number(totalCopies)) || Number(totalCopies) < 0 || totalCopies === '') {
      return 'Total copies must be a whole number (0 or more).';
    }
    return null;
  }

  async function handleSave() {
    const error = findError();
    if (error) {
      warnAlert('Check the book details', error);
      return;
    }

    setIsSaving(true);

    // 1. Ada gambar baru? Unggah dulu → dapat alamatnya. Tidak ada? Pakai alamat cover lama.
    let coverUrl = book?.coverPath ?? null;
    if (coverFile) {
      const upload = await uploadCover(coverFile);
      if (!upload.ok || !upload.data) {
        setIsSaving(false);
        errorAlert('Could not upload the cover', upload.message);
        return;
      }
      coverUrl = upload.data;
    }

    // 2. Simpan data buku. Bentuknya sesuai yang diminta backend (lihat readBookInput di books.routes.ts)
    const payload: BookPayload = {
      title: title.trim(),
      author: author.trim(),
      isbn: isbn.trim(),
      publisher: publisher.trim(),
      publicationYear: year === '' ? null : Number(year),
      language: language.trim(),
      synopsis: synopsis.trim(),
      categoryId: Number(categoryId),
      totalCopies: Number(totalCopies),
      coverUrl: coverUrl,
    };

    let result;
    if (book) {
      result = await updateBook(book, payload);
    } else {
      result = await addBook(payload);
    }
    setIsSaving(false);

    if (!result.ok) {
      // contoh dari backend: "ISBN already used by ..." atau "2 copies are currently borrowed ..."
      errorAlert('Could not save the book', result.message);
      return;
    }

    toast(isEditMode ? 'Book updated' : 'Book added');
    onClose();
  }

  return (
    <Modal open title={isEditMode ? 'Edit Book' : 'Add Book'} onClose={onClose} wide>
      <div className="form-grid">
        <label>Title<input value={title} onChange={(event) => setTitle(event.target.value)} /></label>
        <label>ISBN<input value={isbn} onChange={(event) => setIsbn(event.target.value)} placeholder="978-…" /></label>
        <label>Author<input value={author} onChange={(event) => setAuthor(event.target.value)} /></label>
        <label>Year<input inputMode="numeric" value={year} onChange={(event) => setYear(event.target.value)} /></label>

        {/* ===== Kategori: 1 buku = 1 kategori (sesuai ERD) + tombol buat kategori baru ===== */}
        <div className="label-like">
          <span>Category</span>
          <div className="genre-picker">
            <select value={categoryId} onChange={(event) => setCategoryId(event.target.value)} aria-label="Category">
              <option value="">Select category…</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
            <button type="button" className="icon-btn" onClick={handleCreateCategory} aria-label="Create new category">
              <Plus size={20} />
            </button>
          </div>
        </div>

        {/* Total eksemplar yang dimiliki. Stok di rak dihitung backend: total - yang sedang dipinjam */}
        <label>
          Total Copies
          <input inputMode="numeric" value={totalCopies} onChange={(event) => setTotalCopies(event.target.value)} />
        </label>

        <label>Publisher<input value={publisher} onChange={(event) => setPublisher(event.target.value)} /></label>
        <label>Language<input value={language} onChange={(event) => setLanguage(event.target.value)} /></label>

        {/* ===== Cover: tombol cantik yang membuka <input type="file"> tersembunyi ===== */}
        <div className="label-like span2">
          <span>Book Cover</span>
          <button type="button" className="file-box" onClick={() => fileInputRef.current?.click()}>
            {coverPreview && <img src={coverPreview} alt="Cover preview" />}
            <span>{coverFile ? coverFile.name : coverPreview ? 'Change image' : 'Add image here (JPG, PNG, WEBP, max 2 MB)'}</span>
            <Camera size={18} aria-hidden />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={(event) => handleCoverChosen(event.target.files?.[0])}
          />
        </div>

        <label className="span2">Synopsis<textarea rows={5} value={synopsis} onChange={(event) => setSynopsis(event.target.value)} /></label>
      </div>

      <div className="modal-actions">
        <button type="button" className="btn btn-gray" onClick={onClose}>Cancel</button>
        <button type="button" className="btn btn-primary" onClick={handleSave} disabled={isSaving}>
          {isSaving ? 'Saving…' : isEditMode ? 'Save Changes' : 'Add Book'}
        </button>
      </div>
    </Modal>
  );
}
