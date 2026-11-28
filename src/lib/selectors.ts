import type { Borrowing, BorrowStatus } from '../types';
import { FINE_PER_DAY } from '../data/config';
import { diffDays, today } from './date';

export const statusOf = (b: Borrowing): BorrowStatus =>
  b.returnDate ? 'returned' : diffDays(today(), b.dueDate) > 0 ? 'overdue' : 'borrowing';

/** Fine for one borrowing (live while overdue, frozen after return/payment). */
export const fineOf = (b: Borrowing) =>
  b.returnDate || b.finePaid ? b.fine : Math.max(0, diffDays(today(), b.dueDate)) * FINE_PER_DAY;

export const unpaidFine = (b: Borrowing) => (b.finePaid ? 0 : fineOf(b));

export const outstandingFine = (list: Borrowing[], userId: number) =>
  list.filter((b) => b.userId === userId).reduce((sum, b) => sum + unpaidFine(b), 0);

/**
 * Denda yang BISA DIBAYAR sekarang = denda dari buku yang SUDAH dikembalikan.
 * Buku yang masih dipinjam & terlambat dendanya masih terus bertambah, dan baru dicatat
 * backend saat bukunya dikembalikan (pelajaran 07), jadi belum bisa dibayar.
 */
export function payableFine(list: Borrowing[], userId: number) {
  let total = 0;
  for (const borrowing of list) {
    const isReturned = borrowing.returnDate !== undefined;
    if (borrowing.userId === userId && isReturned && !borrowing.finePaid) {
      total += borrowing.fine;
    }
  }
  return total;
}

export const daysRemaining = (b: Borrowing) => diffDays(b.dueDate, today());


export const rm = (n: number) => `RM ${n}`;
