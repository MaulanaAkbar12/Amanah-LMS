// =============================================================================
// PENERJEMAH: data dari backend (Api...) → bentuk yang dipakai halaman (types.ts)
//
// Dulu ada "jembatan" linkApi... yang MENCOCOKKAN data API dengan data demo
// lewat email / ISBN. Sekarang data demo sudah tidak ada, jadi cukup menerjemahkan:
// satu objek masuk → satu objek keluar. Mirip fungsi biasa di Python:
//     def to_book(api_book): return Book(id=api_book["id"], ...)
// =============================================================================
import type { Book, Borrowing, Reservation, ReservationStatus, User } from '../types';
import { fileUrl, type ApiBook, type ApiBorrowing, type ApiReservation, type ApiUser } from './api';

// "2026-10-11T08:13:00.000Z" → "2026-10-11"
function dateOnly(isoText: string) {
  return isoText.slice(0, 10);
}

export function toUser(apiUser: ApiUser): User {
  let role: User['role'] = 'member';
  if (apiUser.role === 'LIBRARIAN') {
    role = 'admin';
  }

  let status: User['status'] = 'inactive';
  if (apiUser.status === 'ACTIVE') {
    status = 'active';
  }

  return {
    id: apiUser.id,
    name: apiUser.name,
    studentId: apiUser.studentId,
    email: apiUser.email,
    phone: apiUser.phone ?? '',
    role: role,
    status: status,
    avatar: apiUser.avatarUrl ? fileUrl(apiUser.avatarUrl) : undefined,
  };
}

export function toBook(apiBook: ApiBook): Book {
  return {
    id: apiBook.id,
    title: apiBook.title,
    author: apiBook.author,
    genres: [apiBook.category.name],
    year: apiBook.publicationYear ?? 0,
    publisher: apiBook.publisher ?? '',
    isbn: apiBook.isbn,
    language: apiBook.language,
    stock: apiBook.availableCopies,
    totalCopies: apiBook.totalCopies,
    synopsis: apiBook.synopsis ?? '',
    cover: apiBook.coverUrl ? fileUrl(apiBook.coverUrl) : undefined,
    coverPath: apiBook.coverUrl,
    addedAt: dateOnly(apiBook.createdAt),
    ratingAverage: apiBook.ratingAverage ?? null,
    ratingCount: apiBook.ratingCount ?? 0,
  };
}

/**
 * Denda di database ada di tabel fines (0 atau 1 baris per peminjaman).
 * Halaman memakai 2 kotak: fine (jumlah RM) + finePaid (sudah beres?). Aturannya:
 *   - ada baris fine                        → fine = jumlahnya, finePaid = statusnya bukan UNPAID
 *   - belum dikembalikan, tidak ada fine    → finePaid = false (supaya denda berjalan bisa dihitung)
 *   - sudah dikembalikan, tidak ada fine    → tepat waktu, tidak ada denda
 */
export function toBorrowing(apiBorrowing: ApiBorrowing): Borrowing {
  let fine = 0;
  let finePaid = apiBorrowing.returnDate !== null;
  if (apiBorrowing.fine) {
    fine = Number(apiBorrowing.fine.amount); // "5.00" → 5
    finePaid = apiBorrowing.fine.status !== 'UNPAID';
  }

  return {
    id: apiBorrowing.id,
    bookId: apiBorrowing.bookId,
    userId: apiBorrowing.userId,
    borrowDate: dateOnly(apiBorrowing.borrowDate),
    dueDate: dateOnly(apiBorrowing.dueDate),
    returnDate: apiBorrowing.returnDate ? dateOnly(apiBorrowing.returnDate) : undefined,
    fine: fine,
    finePaid: finePaid,
    rating: apiBorrowing.rating ?? undefined,
  };
}

// Status di database (6 macam) → status yang dikenal halaman (4 macam)
export function toReservationStatus(status: ApiReservation['status']): ReservationStatus {
  if (status === 'READY') return 'available';
  if (status === 'PENDING') return 'pending';
  if (status === 'COMPLETED') return 'borrowed';
  return 'cancelled'; // CANCELLED, REJECTED, EXPIRED
}

export function toReservation(apiReservation: ApiReservation): Reservation {
  return {
    id: apiReservation.id,
    bookId: apiReservation.bookId,
    userId: apiReservation.userId,
    createdAt: dateOnly(apiReservation.reservedAt),
    status: toReservationStatus(apiReservation.status),
    notify: apiReservation.notify,
    pickupDate: apiReservation.pickupDate ? dateOnly(apiReservation.pickupDate) : undefined,
    pickupTime: apiReservation.pickupTime ?? undefined,
  };
}
