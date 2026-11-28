export const LOAN_DAYS = 14; // default borrowing duration
export const MAX_LOAN_DAYS = 30; // jatuh tempo paling jauh 30 hari (harus sama dengan backend borrowings.routes.ts)
export const FINE_PER_DAY = 1; // RM per overdue day
export const MAX_ACTIVE_LOANS = 3;
export const PICKUP_SLOTS = ['10:00 - 11:00', '13:00 - 14:00', '15:00 - 16:00', '16:00 - 17:00'];
export const PICKUP_DAYS_AHEAD = 14; // tanggal ambil paling jauh 14 hari lagi (harus sama dengan MAX_DAYS_AHEAD di backend)

// Akun demo dari backend/prisma/seed.ts (untuk tombol di halaman Login)
export const DEMO_PASSWORD = 'Amanah123';
export const DEMO_MEMBER = 'ahmad@amanah.com';
export const DEMO_ADMIN = 'admin@amanah.com';
