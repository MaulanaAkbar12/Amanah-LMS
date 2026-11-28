// Semua komunikasi frontend → backend lewat file ini.
// Halaman tidak memanggil fetch() langsung; mereka memanggil fungsi di StoreContext,
// dan StoreContext memanggil fungsi-fungsi di sini.

// Alamat backend. Bisa diganti lewat file amanah-library/.env → VITE_API_URL=...
const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api';

// Alamat server tanpa "/api" → "http://localhost:3000". Dipakai untuk file yang disajikan backend.
const SERVER_URL = API_URL.replace(/\/api\/?$/, '');

// Gambar cover bisa berasal dari 2 tempat:
//   "/images/covers/bintang.jpg"  → file bawaan di folder public FRONTEND → dipakai apa adanya
//   "/uploads/covers/abc.jpg"     → file yang diunggah ke BACKEND → harus diawali alamat backend
export function fileUrl(path: string) {
  if (path.startsWith('/uploads/')) {
    return SERVER_URL + path;
  }
  return path;
}

// Token login disimpan di localStorage supaya tetap login walaupun halaman di-refresh
const TOKEN_KEY = 'amanah-token';

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function saveToken(token: string) {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    /* storage diblokir browser – user tetap login sampai halaman ditutup */
  }
}

export function clearToken() {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* abaikan */
  }
}

// Error dari API, lengkap dengan status code (401, 409, ...) dan pesan dari backend
export class ApiError extends Error {
  status: number;
  errors?: Record<string, string>;

  constructor(status: number, message: string, errors?: Record<string, string>) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

// Fungsi umum untuk memanggil API.
//   path   → contoh '/auth/login'
//   method → 'GET' | 'POST' | ...
//   body   → data yang dikirim: objek biasa (otomatis diubah jadi JSON) atau FormData (untuk file)
// Kalau berhasil → mengembalikan data JSON dari backend.
// Kalau gagal    → melempar ApiError (tangkap dengan try/catch).
export async function apiRequest<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const isFile = body instanceof FormData;
  const headers: Record<string, string> = {};
  // FormData: JANGAN tulis Content-Type sendiri. Browser yang mengisinya (termasuk "boundary" pemisah file).
  if (!isFile) {
    headers['Content-Type'] = 'application/json';
  }

  // Sudah login → tunjukkan "gelang tiket" ke backend
  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(API_URL + path, {
      method: method,
      headers: headers,
      body: body === undefined ? undefined : isFile ? body : JSON.stringify(body),
    });
  } catch {
    // fetch gagal total = server tidak bisa dihubungi (belum dinyalakan, salah alamat, atau diblokir CORS)
    throw new ApiError(0, 'Cannot reach the server. Is the backend running?');
  }

  // Ubah teks JSON dari backend jadi objek. Kalau kosong/bukan JSON, pakai objek kosong.
  const data = await response.json().catch(() => ({}));

  // response.ok = true kalau status 200–299
  if (!response.ok) {
    throw new ApiError(response.status, data.message ?? 'Something went wrong.', data.errors);
  }

  return data as T;
}

// =============================================================================
// Endpoint auth
// =============================================================================

// Bentuk user yang dikirim backend (lihat toPublicUser di backend/src/lib/users.ts)
export interface ApiUser {
  id: number;
  name: string;
  studentId: string;
  email: string;
  phone: string | null;
  role: 'MEMBER' | 'LIBRARIAN';
  status: 'ACTIVE' | 'INACTIVE';
  avatarUrl: string | null;
}

export function loginRequest(email: string, password: string) {
  return apiRequest<{ token: string; user: ApiUser }>('/auth/login', 'POST', { email, password });
}

export function registerRequest(data: { name: string; studentId: string; email: string; password: string; phone: string }) {
  return apiRequest<{ user: ApiUser }>('/auth/register', 'POST', data);
}

export function meRequest() {
  return apiRequest<{ user: ApiUser }>('/auth/me');
}

// Lupa password langkah 1: minta link reset dikirim ke email (jawabannya selalu sama)
export function forgotPasswordRequest(email: string) {
  return apiRequest<{ message: string }>('/auth/forgot-password', 'POST', { email });
}

// Lupa password langkah 2: token dari link email + password baru
export function resetPasswordRequest(token: string, newPassword: string) {
  return apiRequest<{ message: string }>('/auth/reset-password', 'POST', { token, newPassword });
}

// =============================================================================
// Endpoint buku & kategori
// =============================================================================

export interface ApiCategory {
  id: number;
  name: string;
}

// Bentuk buku dari backend (kolom tabel books + kategori dari `include: { category: true }`)
export interface ApiBook {
  id: number;
  title: string;
  author: string;
  isbn: string;
  publisher: string | null;
  publicationYear: number | null;
  language: string;
  synopsis: string | null;
  coverUrl: string | null;
  totalCopies: number;
  availableCopies: number;
  categoryId: number;
  createdAt: string; // tanggal dikirim sebagai teks, contoh "2026-10-11T08:13:49.242Z"
  category: ApiCategory;
  // Hanya ada di GET /books (pelajaran 08). null / 0 = belum pernah dirating.
  ratingAverage?: number | null;
  ratingCount?: number;
}

export function getBooksRequest() {
  return apiRequest<{ books: ApiBook[] }>('/books');
}

export function getCategoriesRequest() {
  return apiRequest<{ categories: ApiCategory[] }>('/categories');
}

// Isian form tambah/edit buku yang dikirim ke backend
export interface BookPayload {
  title: string;
  author: string;
  isbn: string;
  publisher: string;
  publicationYear: number | null;
  language: string;
  synopsis: string;
  categoryId: number;
  totalCopies: number;
  coverUrl: string | null; // alamat dari uploadCoverRequest, alamat lama, atau null (tanpa cover)
}

// Unggah 1 gambar cover. Backend menjawab { url: "/uploads/covers/xxxx.jpg" }
export function uploadCoverRequest(file: File) {
  const formData = new FormData();
  formData.append('cover', file); // "cover" = nama yang ditunggu upload.single("cover") di backend
  return apiRequest<{ url: string }>('/uploads/cover', 'POST', formData);
}

export function createBookRequest(data: BookPayload) {
  return apiRequest<{ book: ApiBook }>('/books', 'POST', data);
}

export function updateBookRequest(bookId: number, data: BookPayload) {
  return apiRequest<{ book: ApiBook }>(`/books/${bookId}`, 'PUT', data);
}

export function deleteBookRequest(bookId: number) {
  return apiRequest<unknown>(`/books/${bookId}`, 'DELETE');
}

export function createCategoryRequest(name: string) {
  return apiRequest<{ category: ApiCategory }>('/categories', 'POST', { name });
}

// =============================================================================
// Endpoint reservasi
// =============================================================================

// Bentuk reservasi dari backend (kolom tabel reservations + buku & member dari RESERVATION_INCLUDE)
export interface ApiReservation {
  id: number;
  userId: number;
  bookId: number;
  status: 'PENDING' | 'READY' | 'COMPLETED' | 'CANCELLED' | 'REJECTED' | 'EXPIRED';
  notify: boolean;
  pickupDate: string | null; // contoh "2026-11-27T00:00:00.000Z"
  pickupTime: string | null; // contoh "13:00 - 14:00"
  reservedAt: string;
  book: ApiBook;
  user: { id: number; name: string; studentId: string; email: string };
}

// Member → reservasi miliknya. Librarian → semua reservasi.
export function getReservationsRequest() {
  return apiRequest<{ reservations: ApiReservation[] }>('/reservations');
}

export function createReservationRequest(bookId: number) {
  return apiRequest<{ reservation: ApiReservation }>('/reservations', 'POST', { bookId });
}

export function cancelReservationRequest(reservationId: number) {
  return apiRequest<{ reservation: ApiReservation }>(`/reservations/${reservationId}/cancel`, 'PATCH');
}

export function setNotifyRequest(reservationId: number, notify: boolean) {
  return apiRequest<{ reservation: ApiReservation }>(`/reservations/${reservationId}/notify`, 'PATCH', { notify });
}

export function schedulePickupRequest(reservationId: number, pickupDate: string, pickupTime: string) {
  return apiRequest<{ reservation: ApiReservation }>(`/reservations/${reservationId}/pickup`, 'PATCH', { pickupDate, pickupTime });
}

// =============================================================================
// Endpoint peminjaman & member
// =============================================================================

// Denda dari tabel fines. amount dikirim sebagai TEKS ("5" / "5.00") karena tipe Decimal di database.
export interface ApiFine {
  id: number;
  daysOverdue: number;
  amount: string;
  status: 'UNPAID' | 'PAID' | 'WAIVED';
  paymentMethod: 'CARD' | 'E_WALLET' | 'CASH' | null;
  paidAt: string | null;
}

// Bentuk peminjaman dari backend (kolom tabel borrowings + buku, member & denda dari BORROWING_INCLUDE)
export interface ApiBorrowing {
  id: number;
  userId: number;
  bookId: number;
  reservationId: number | null;
  borrowDate: string; // contoh "2026-11-26T00:00:00.000Z"
  dueDate: string;
  returnDate: string | null;
  status: 'BORROWED' | 'RETURNED';
  rating: number | null;
  book: ApiBook;
  member: { id: number; name: string; studentId: string; email: string };
  fine: ApiFine | null;
}

// Member → peminjaman miliknya. Librarian → semua peminjaman.
export function getBorrowingsRequest() {
  return apiRequest<{ borrowings: ApiBorrowing[] }>('/borrowings');
}

// dueDate boleh tidak dikirim → backend memakai 14 hari dari hari ini
export function createBorrowingRequest(data: { userId: number; bookId: number; dueDate?: string }) {
  return apiRequest<{ borrowing: ApiBorrowing }>('/borrowings', 'POST', data);
}

// Buku dikembalikan. notified = true kalau ada member menunggu yang menyalakan "notify me".
export function returnBorrowingRequest(id: number) {
  return apiRequest<{ borrowing: ApiBorrowing; notified: boolean }>(`/borrowings/${id}/return`, 'PATCH');
}

// Member memberi bintang 1–5 untuk peminjaman yang sudah dikembalikan
export function rateBorrowingRequest(id: number, rating: number) {
  return apiRequest<{ borrowing: ApiBorrowing }>(`/borrowings/${id}/rating`, 'PATCH', { rating });
}

// Lunasi semua denda UNPAID.
// Member: kirim { method }. Librarian (bayar tunai di meja): kirim { userId }.
export function payFinesRequest(data: { method?: 'CARD' | 'E_WALLET'; userId?: number }) {
  return apiRequest<{ paidCount: number; total: string }>('/fines/pay', 'POST', data);
}

// Daftar semua member (khusus librarian)
export function getMembersRequest() {
  return apiRequest<{ users: ApiUser[] }>('/users');
}

// Edit profil sendiri. newPassword kosong = password tidak diganti (currentPassword wajib kalau diganti).
export interface ProfilePayload {
  name: string;
  email: string;
  phone: string;
  newPassword?: string;
  currentPassword?: string;
}

export function updateProfileRequest(data: ProfilePayload) {
  return apiRequest<{ user: ApiUser }>('/users/me', 'PATCH', data);
}

// =============================================================================
// STATISTIK & LAPORAN (khusus librarian)
// =============================================================================

// Versi ringkas member & buku yang dikirim di laporan
export interface ApiPerson { id: number; name: string; studentId: string; email: string }
export interface ApiBookTitle { id: number; title: string }

export interface ApiReportBorrowing {
  id: number;
  borrowDate: string;
  dueDate: string;
  returnDate: string | null;
  status: 'BORROWED' | 'RETURNED';
  member: ApiPerson;
  book: ApiBookTitle;
}

export interface ApiDashboard {
  totalCopies: number;
  borrowed: number;
  overdue: number;
  members: number;
  dueToday: ApiReportBorrowing[];
}

export function getDashboardRequest() {
  return apiRequest<ApiDashboard>('/stats/dashboard');
}

export interface ApiBorrowingReport {
  summary: { total: number; returned: number; inProgress: number; overdue: number };
  borrowings: ApiReportBorrowing[];
}

export interface ApiFineReport {
  summary: { total: number; paid: number; unpaid: number; waived: number };
  fines: (ApiFine & { createdAt: string; borrowing: ApiReportBorrowing })[];
}

export interface ApiReservationReport {
  summary: { total: number; active: number; completed: number; closed: number };
  reservations: {
    id: number;
    status: ApiReservation['status'];
    reservedAt: string;
    pickupDate: string | null;
    pickupTime: string | null;
    user: ApiPerson;
    book: ApiBookTitle;
  }[];
}

// month: 'all' atau '1'–'12'
function periodQuery(year: string, month: string) {
  return `?year=${encodeURIComponent(year)}&month=${encodeURIComponent(month)}`;
}

export function getBorrowingReportRequest(year: string, month: string) {
  return apiRequest<ApiBorrowingReport>('/stats/reports/borrowings' + periodQuery(year, month));
}

export function getFineReportRequest(year: string, month: string) {
  return apiRequest<ApiFineReport>('/stats/reports/fines' + periodQuery(year, month));
}

export function getReservationReportRequest(year: string, month: string) {
  return apiRequest<ApiReservationReport>('/stats/reports/reservations' + periodQuery(year, month));
}

// Librarian mengaktifkan / menonaktifkan member
export function setMemberStatusRequest(id: number, status: 'ACTIVE' | 'INACTIVE') {
  return apiRequest<{ user: ApiUser }>(`/users/${id}/status`, 'PATCH', { status });
}
