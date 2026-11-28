import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Book, Borrowing, Reservation, ReservationStatus, Result, User } from '../types';
import {
  ApiError, cancelReservationRequest, clearToken, createBookRequest, createBorrowingRequest, createCategoryRequest,
  createReservationRequest, deleteBookRequest, getBooksRequest, getBorrowingsRequest, getCategoriesRequest,
  getMembersRequest, getReservationsRequest, getToken, loginRequest, meRequest, payFinesRequest, rateBorrowingRequest,
  registerRequest, returnBorrowingRequest, saveToken, schedulePickupRequest, setMemberStatusRequest, setNotifyRequest,
  updateBookRequest, updateProfileRequest, uploadCoverRequest,
  type ApiCategory, type ApiUser, type BookPayload, type ProfilePayload,
} from '../lib/api';
import { toBook, toBorrowing, toReservation, toReservationStatus, toUser } from '../lib/convert';

/**
 * "Gudang data" untuk semua halaman.
 * Semua data berasal dari backend (database PostgreSQL). Tidak ada lagi data demo atau localStorage
 * (kecuali token login, lihat lib/api.ts).
 *
 * Pola setiap aksi:  kirim ke API → berhasil? ambil ulang daftar yang berubah → halaman ikut ter-update.
 */
interface Store {
  // ---------- data ----------
  currentUser: User | null;
  isCheckingSession: boolean; // true selama menunggu jawaban GET /auth/me saat aplikasi dibuka
  books: Book[];
  isLoadingBooks: boolean; // true sampai daftar buku pertama kali datang dari backend
  categories: ApiCategory[]; // kategori dengan id, untuk form buku
  genres: string[]; // nama-nama kategori saja, untuk filter
  reservations: Reservation[]; // member: miliknya. librarian: semua
  borrowings: Borrowing[]; // member: miliknya. librarian: semua
  users: User[]; // daftar member (hanya terisi untuk librarian)
  isLoadingMembers: boolean; // true sampai daftar member pertama kali datang (librarian)
  // ---------- auth ----------
  login: (email: string, password: string) => Promise<Result>;
  logout: () => void;
  register: (data: { name: string; studentId: string; email: string; password: string; phone: string }) => Promise<Result>;
  // ---------- profil & member ----------
  updateProfile: (data: ProfilePayload) => Promise<Result>;
  setMemberStatus: (member: User, active: boolean) => Promise<Result>;
  // ---------- buku ----------
  addBook: (data: BookPayload) => Promise<Result>;
  updateBook: (book: Book, data: BookPayload) => Promise<Result>;
  deleteBook: (book: Book) => Promise<Result>;
  addCategory: (name: string) => Promise<Result<ApiCategory>>;
  uploadCover: (file: File) => Promise<Result<string>>; // data = alamat cover di backend
  // ---------- reservasi ----------
  reserve: (book: Book) => Promise<Result<ReservationStatus>>;
  cancelReservation: (reservation: Reservation) => Promise<Result>;
  toggleNotify: (reservation: Reservation) => Promise<Result>;
  schedulePickup: (reservation: Reservation, date: string, time: string) => Promise<Result>;
  approvePickup: (reservation: Reservation) => Promise<Result>;
  // ---------- peminjaman ----------
  createBorrowing: (member: User, book: Book, dueDate: string) => Promise<Result>;
  returnBook: (borrowing: Borrowing) => Promise<Result<{ fine: number; notified: boolean }>>;
  // ---------- denda & rating (data = total RM yang dibayar) ----------
  payMyFines: (method: 'CARD' | 'E_WALLET') => Promise<Result<number>>;
  markFinesPaid: (member: User) => Promise<Result<number>>;
  rateBorrowing: (borrowing: Borrowing, rating: number) => Promise<Result>;
}

const StoreContext = createContext<Store | null>(null);

function fail(message: string): Result<never> {
  return { ok: false, message };
}

// Ubah error dari API jadi Result yang dipakai halaman
function apiFail(error: unknown): Result<never> {
  if (error instanceof ApiError) {
    // Kalau backend mengirim daftar error per kotak (400), gabungkan jadi satu pesan
    if (error.errors) return fail(Object.values(error.errors).join(' '));
    return fail(error.message);
  }
  return fail('Something went wrong.');
}

export function StoreProvider({ children }: { children: ReactNode }) {
  // Setiap jenis data punya state sendiri. Semuanya kosong dulu, lalu diisi dari API.
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isCheckingSession, setIsCheckingSession] = useState(getToken() !== null);
  const [books, setBooks] = useState<Book[]>([]);
  const [isLoadingBooks, setIsLoadingBooks] = useState(true);
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [borrowings, setBorrowings] = useState<Borrowing[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [isLoadingMembers, setIsLoadingMembers] = useState(true);

  // ---------------------------------------------------------------------------
  // Fungsi "ambil ulang" — masing-masing mengisi satu state dari database
  // ---------------------------------------------------------------------------

  async function reloadBooks() {
    const [booksResponse, categoriesResponse] = await Promise.all([getBooksRequest(), getCategoriesRequest()]);
    setBooks(booksResponse.books.map(toBook)); // .map(toBook) = [toBook(b) for b in books] di Python
    setCategories(categoriesResponse.categories);
  }

  async function reloadReservations() {
    const response = await getReservationsRequest();
    setReservations(response.reservations.map(toReservation));
  }

  async function reloadBorrowings() {
    const response = await getBorrowingsRequest();
    setBorrowings(response.borrowings.map(toBorrowing));
  }

  async function reloadMembers() {
    const response = await getMembersRequest();
    setUsers(response.users.map(toUser));
  }

  // Setelah login / saat aplikasi dibuka dengan token valid: ambil data milik user ini.
  // Kalau gagal cukup dicatat di console; halaman akan tampil kosong.
  function loadUserData(user: ApiUser) {
    reloadReservations().catch((error) => console.warn('Could not load reservations.', error));
    reloadBorrowings().catch((error) => console.warn('Could not load borrowings.', error));
    if (user.role === 'LIBRARIAN') {
      reloadMembers()
        .catch((error) => console.warn('Could not load members.', error))
        .finally(() => setIsLoadingMembers(false));
    }
  }

  // Peminjaman baru / pengembalian mengubah 3 hal sekaligus: stok buku, reservasi, peminjaman
  async function reloadAfterBorrowing() {
    await Promise.all([reloadBooks(), reloadReservations(), reloadBorrowings()]);
  }

  // ---------------------------------------------------------------------------
  // Saat aplikasi pertama dibuka
  // ---------------------------------------------------------------------------

  // Buku & kategori boleh dilihat siapa saja → langsung ambil
  useEffect(() => {
    reloadBooks()
      .catch((error) => console.warn('Could not load books. Is the backend running?', error))
      .finally(() => setIsLoadingBooks(false)); // selesai, berhasil ataupun gagal
  }, []);

  // Masih punya token? Tanya backend "siapa saya?"
  useEffect(() => {
    if (!getToken()) return;

    meRequest()
      .then(({ user }) => {
        setCurrentUser(toUser(user));
        loadUserData(user);
      })
      .catch((error) => {
        // Hanya buang token kalau backend MENOLAKNYA (401/403/404).
        // Kalau backend mati (status 0), token disimpan – mungkin backend cuma belum dinyalakan.
        if (error instanceof ApiError && error.status !== 0) {
          clearToken();
        }
      })
      .finally(() => setIsCheckingSession(false)); // selesai menunggu, berhasil ataupun gagal
  }, []);

  // ---------------------------------------------------------------------------
  // Pola yang sering dipakai
  // ---------------------------------------------------------------------------

  // Aksi reservasi: kirim ke API → ambil ulang daftar reservasi
  async function changeReservation(send: () => Promise<unknown>): Promise<Result> {
    try {
      await send();
      await reloadReservations();
      return { ok: true };
    } catch (error) {
      return apiFail(error);
    }
  }

  // Aksi buku (tambah/edit/hapus): kirim ke API → ambil ulang daftar buku
  async function changeBooks(send: () => Promise<unknown>): Promise<Result> {
    try {
      await send();
      await reloadBooks();
      return { ok: true };
    } catch (error) {
      return apiFail(error);
    }
  }

  // Kirim pembayaran denda → ambil ulang peminjaman (denda ada di dalamnya)
  async function sendFinePayment(data: { method?: 'CARD' | 'E_WALLET'; userId?: number }): Promise<Result<number>> {
    try {
      const response = await payFinesRequest(data);
      await reloadBorrowings();
      return { ok: true, data: Number(response.total) };
    } catch (error) {
      return apiFail(error);
    }
  }

  // Catat peminjaman baru. dueDate undefined → backend memakai 14 hari.
  async function sendBorrowing(userId: number, bookId: number, dueDate: string | undefined): Promise<Result> {
    try {
      await createBorrowingRequest({ userId: userId, bookId: bookId, dueDate: dueDate });
      await reloadAfterBorrowing();
      return { ok: true };
    } catch (error) {
      return apiFail(error);
    }
  }

  const store: Store = {
    currentUser,
    isCheckingSession,
    books,
    isLoadingBooks,
    categories,
    genres: categories.map((category) => category.name),
    reservations,
    borrowings,
    users,
    isLoadingMembers,

    // ---------- AUTH ----------
    login: async (email, password) => {
      try {
        const { token, user } = await loginRequest(email, password);
        saveToken(token); // simpan "gelang tiket"
        setCurrentUser(toUser(user)); // isi currentUser → Login.tsx otomatis pindah halaman
        loadUserData(user);
        return { ok: true };
      } catch (error) {
        return apiFail(error);
      }
    },
    logout: () => {
      clearToken();
      // Kosongkan data milik user sebelumnya, supaya tidak terlihat oleh user berikutnya
      setCurrentUser(null);
      setReservations([]);
      setBorrowings([]);
      setUsers([]);
    },
    register: async (data) => {
      try {
        await registerRequest(data);
        return { ok: true };
      } catch (error) {
        return apiFail(error);
      }
    },

    // ---------- BUKU ----------
    addBook: (data) => changeBooks(() => createBookRequest(data)),
    updateBook: (book, data) => changeBooks(() => updateBookRequest(book.id, data)),
    deleteBook: (book) => changeBooks(() => deleteBookRequest(book.id)),
    addCategory: async (name) => {
      try {
        const { category } = await createCategoryRequest(name);
        await reloadBooks();
        return { ok: true, data: category };
      } catch (error) {
        return apiFail(error);
      }
    },
    uploadCover: async (file) => {
      try {
        const { url } = await uploadCoverRequest(file);
        return { ok: true, data: url };
      } catch (error) {
        return apiFail(error);
      }
    },

    // ---------- RESERVASI ----------
    reserve: async (book) => {
      try {
        const { reservation } = await createReservationRequest(book.id);
        await reloadReservations();
        return { ok: true, data: toReservationStatus(reservation.status) }; // 'available' atau 'pending'
      } catch (error) {
        return apiFail(error);
      }
    },
    cancelReservation: (reservation) => changeReservation(() => cancelReservationRequest(reservation.id)),
    toggleNotify: (reservation) => changeReservation(() => setNotifyRequest(reservation.id, !reservation.notify)),
    schedulePickup: (reservation, date, time) =>
      changeReservation(() => schedulePickupRequest(reservation.id, date, time)),

    // ---------- PEMINJAMAN ----------
    // Walk-in: librarian memilih member + buku + jatuh tempo di halaman "Borrow"
    createBorrowing: (member, book, dueDate) => sendBorrowing(member.id, book.id, dueDate),

    // Tombol ✓ di tabel reservasi: member datang mengambil buku.
    // Backend menandai reservasinya COMPLETED dan memakai jatuh tempo bawaan (14 hari).
    approvePickup: (reservation) => sendBorrowing(reservation.userId, reservation.bookId, undefined),

    // Tombol ✓ di halaman Borrowed Books: buku dikembalikan.
    // Backend yang menghitung denda, menambah stok, dan memberi buku ke member yang menunggu.
    returnBook: async (borrowing) => {
      try {
        const response = await returnBorrowingRequest(borrowing.id);
        await reloadAfterBorrowing();

        let fine = 0;
        if (response.borrowing.fine) {
          fine = Number(response.borrowing.fine.amount); // "38.00" → 38
        }
        return { ok: true, data: { fine: fine, notified: response.notified } };
      } catch (error) {
        return apiFail(error);
      }
    },

    // ---------- DENDA & RATING ----------
    payMyFines: (method) => sendFinePayment({ method: method }), // member bayar sendiri
    markFinesPaid: (member) => sendFinePayment({ userId: member.id }), // librarian: tunai di meja

    // Ambil ulang buku juga, supaya rata-rata rating ikut berubah
    rateBorrowing: async (borrowing, rating) => {
      try {
        await rateBorrowingRequest(borrowing.id, rating);
        await Promise.all([reloadBorrowings(), reloadBooks()]);
        return { ok: true };
      } catch (error) {
        return apiFail(error);
      }
    },

    // ---------- PROFIL & MEMBER ----------
    updateProfile: async (data) => {
      try {
        const { user } = await updateProfileRequest(data);
        setCurrentUser(toUser(user)); // backend mengirim data terbaru → langsung pakai
        return { ok: true };
      } catch (error) {
        return apiFail(error);
      }
    },
    setMemberStatus: async (member, active) => {
      let status: 'ACTIVE' | 'INACTIVE' = 'INACTIVE';
      if (active) {
        status = 'ACTIVE';
      }
      try {
        await setMemberStatusRequest(member.id, status);
        await reloadMembers();
        return { ok: true };
      } catch (error) {
        return apiFail(error);
      }
    },
  };

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside <StoreProvider>');
  return ctx;
}
