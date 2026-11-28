// Bentuk data yang dipakai HALAMAN frontend.
// Semua `id` = id dari database (angka), jadi tidak perlu lagi "apiId" atau id lokal seperti 'u-ahmad'.
// Data dari backend diterjemahkan ke bentuk ini di lib/convert.ts.

export type Role = 'member' | 'admin';

export interface User {
  id: number;
  name: string;
  studentId: string;
  email: string;
  phone: string;
  role: Role;
  status: 'active' | 'inactive';
  avatar?: string;
}

export interface Book {
  id: number;
  title: string;
  author: string;
  genres: string[]; // database: 1 kategori per buku, jadi isinya selalu 1 nama
  year: number;
  publisher: string;
  isbn: string;
  language: string;
  stock: number; // eksemplar yang sedang ada di rak
  totalCopies: number; // eksemplar yang dimiliki perpustakaan
  synopsis: string;
  cover?: string; // alamat lengkap untuk <img>
  coverPath: string | null; // alamat persis seperti di database, contoh "/uploads/covers/abc.jpg"
  addedAt: string; // YYYY-MM-DD
  ratingAverage: number | null; // rata-rata bintang dari SEMUA member (dihitung backend)
  ratingCount: number;
}

export type ReservationStatus = 'available' | 'pending' | 'borrowed' | 'cancelled';

export interface Reservation {
  id: number;
  bookId: number;
  userId: number;
  createdAt: string;
  status: ReservationStatus;
  notify: boolean;
  pickupDate?: string;
  pickupTime?: string;
}

export interface Borrowing {
  id: number;
  bookId: number;
  userId: number;
  borrowDate: string;
  dueDate: string;
  returnDate?: string;
  fine: number;
  finePaid: boolean;
  rating?: number;
}

export type BorrowStatus = 'borrowing' | 'overdue' | 'returned';

export interface Result<T = void> {
  ok: boolean;
  message?: string;
  data?: T;
}
