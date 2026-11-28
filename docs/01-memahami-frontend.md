# Pelajaran FE-01 — Membaca Frontend Amanah dari Nol

> Untuk kamu yang terakhir belajar **C dan Python**, dan sudah lupa React.
> Cara bacanya: jangan dihafal. Buka file yang disebut di sebelah panduan ini, cocokkan barisnya.

Daftar isi:
1. [Peta folder](#1-peta-folder--apa-ada-di-mana)
2. [JavaScript/TypeScript untuk orang Python & C](#2-javascript--typescript-untuk-orang-python--c)
3. [React: 6 konsep inti](#3-react-6-konsep-inti)
4. [Alur aplikasi dari awal sampai halaman muncul](#4-alur-aplikasi-dari-awal-sampai-halaman-muncul)
5. [StoreContext: "backend palsu"](#5-storecontext-backend-palsu)
6. [Bedah file: `Catalogue.tsx` baris per baris](#6-bedah-file-cataloguetsx-baris-per-baris)
7. [Bedah file: `Login.tsx`](#7-bedah-file-logintsx)
8. [Peta halaman → file → tabel database](#8-peta-halaman--file--tabel-database)
9. [Strategi membaca file yang belum pernah kamu lihat](#9-strategi-membaca-file-yang-belum-pernah-kamu-lihat)
10. [Latihan](#10-latihan)

---

## 1. Peta folder — apa ada di mana

```
amanah-library/
├── index.html            ← satu-satunya file HTML. Isinya hampir kosong: <div id="root">
├── vite.config.ts        ← setting Vite (alat yang menjalankan `npm run dev`)
├── package.json          ← daftar library + perintah (mirip requirements.txt di Python)
├── public/images/        ← gambar (cover buku, logo). Diakses sebagai "/images/..."
└── src/                  ← SEMUA kode ada di sini
    ├── main.tsx          ← titik mulai program (seperti main() di C)
    ├── App.tsx           ← daftar URL → halaman mana yang ditampilkan
    ├── types.ts          ← bentuk data (User, Book, ...) — seperti struct di C
    ├── context/
    │   └── StoreContext.tsx  ← tempat SEMUA data & logika (pengganti backend sementara)
    ├── data/
    │   ├── seed.ts       ← data dummy (Ahmad, Bagas, buku Tere Liye)
    │   └── config.ts     ← konstanta: lama pinjam 14 hari, denda RM 1/hari, max 3 buku
    ├── lib/              ← fungsi bantu biasa (bukan React): tanggal, hitung denda, popup alert
    ├── components/       ← "potongan UI" yang dipakai berulang: tombol, search bar, sidebar
    ├── pages/            ← satu file = satu halaman
    │   ├── auth/         ← Login, Register
    │   ├── member/       ← Catalogue, BookDetail, Reservations, Borrowings, Profile, Payment, BorrowForm
    │   └── admin/        ← Dashboard, ManageBooks, BorrowedBooks, AdminBorrow, ...
    └── styles/global.css ← semua tampilan (warna, ukuran, layout)
```

**Aturan praktis:**
- Mau ubah **tampilan** satu halaman → `pages/...`
- Mau ubah **warna/ukuran** → `styles/global.css`
- Mau ubah **aturan bisnis** (misal: max pinjam 5 buku) → `data/config.ts` atau `context/StoreContext.tsx`

**Ekstensi file:**
- `.ts` = TypeScript biasa (logika saja)
- `.tsx` = TypeScript + **JSX** (boleh berisi "HTML" di dalam kode, dijelaskan di bagian 3)

---

## 2. JavaScript / TypeScript untuk orang Python & C

TypeScript = JavaScript + **tipe data** (seperti di C, kamu menulis `int x`). Tipe ini hanya dicek saat
menulis kode; di browser, semuanya jadi JavaScript biasa.

### 2.1 Kamus cepat

| Python | C | JavaScript / TypeScript | Catatan |
|---|---|---|---|
| `x = 5` | `int x = 5;` | `let x = 5;` | `let` = boleh diubah |
| (konstanta) | `const int X = 5;` | `const x = 5;` | `const` = **tidak boleh di-assign ulang**. Dipakai 90% waktu |
| `x: int = 5` | `int x = 5;` | `let x: number = 5;` | tipe ditulis **setelah** nama |
| `None` | `NULL` | `null` / `undefined` | dua-duanya artinya "kosong" |
| `True` / `False` | `1` / `0` | `true` / `false` | huruf kecil |
| `and` / `or` / `not` | `&&` `\|\|` `!` | `&&` `\|\|` `!` | sama dengan C |
| `==` | `==` | `===` | **selalu pakai `===`** (`==` di JS punya aturan aneh) |
| `f"Halo {nama}"` | `printf("Halo %s", nama)` | `` `Halo ${nama}` `` | pakai **backtick** `` ` `` |
| `[1, 2, 3]` (list) | `int a[] = {1,2,3}` | `[1, 2, 3]` (array) | |
| `{"name": "Ahmad"}` (dict) | `struct` | `{ name: 'Ahmad' }` (object) | akses: `user.name` |
| `len(a)` | — | `a.length` | |
| `print(x)` | `printf(...)` | `console.log(x)` | muncul di **DevTools browser** (F12 → Console) |
| `# komentar` | `// komentar` | `// komentar` | `{/* ... */}` kalau di dalam JSX |

### 2.2 Fungsi

```python
# Python
def tambah(a, b):
    return a + b
```

```ts
// TypeScript — cara 1 (seperti C)
function tambah(a: number, b: number): number {
  return a + b;
}

// cara 2: "arrow function" — PALING SERING di kode kita
const tambah = (a: number, b: number) => a + b;
//                                     ^^^^^ kalau cuma 1 ekspresi, tidak perlu `return` dan {}
```

Contoh nyata dari [`lib/date.ts`](../src/lib/date.ts):

```ts
const pad = (n: number) => String(n).padStart(2, '0');
// pad(7) → "07"      Python: str(n).zfill(2)
```

### 2.3 Tiga operator yang paling bikin bingung

**a. Ternary `a ? b : c`** = `b if a else c` di Python.

```ts
currentUser.role === 'admin' ? '/admin' : '/catalogue'
// Python: '/admin' if current_user.role == 'admin' else '/catalogue'
```

**b. Destructuring `{ a, b } = obj`** = ambil beberapa field sekaligus.

```ts
const { books } = useStore();
// sama dengan:
const store = useStore();
const books = store.books;
```

```ts
const [q, setQ] = useState('');
// array destructuring — Python: q, set_q = use_state('')
```

**c. Spread `...`** = "salin semua isinya ke sini".

```ts
const baru = { ...user, name: 'Budi' };
// Python: baru = {**user, "name": "Budi"}
// Salin semua field `user`, lalu timpa `name`. Objek `user` yang lama TIDAK berubah.

const daftar = [bukuBaru, ...books];
// Python: daftar = [buku_baru, *books]
```

Bonus: **`?.`** (optional chaining) dan **`??`**:

```ts
currentUser?.role      // kalau currentUser null → hasilnya undefined, TIDAK crash
                       // Python: current_user.role if current_user else None
x ?? 'default'         // kalau x null/undefined → pakai 'default'
```

### 2.4 Array: `map`, `filter`, `some`, `find`

Ini dipakai di **hampir setiap halaman**. Bandingkan dengan list comprehension Python:

| JavaScript | Python | Artinya |
|---|---|---|
| `books.map(b => b.title)` | `[b.title for b in books]` | ubah tiap elemen |
| `books.filter(b => b.stock > 0)` | `[b for b in books if b.stock > 0]` | saring |
| `books.find(b => b.id === id)` | `next((b for b in books if b.id == id), None)` | ambil **yang pertama** cocok |
| `books.some(b => b.stock === 0)` | `any(b.stock == 0 for b in books)` | ada minimal satu? |
| `books.reduce((sum, b) => sum + b.stock, 0)` | `sum(b.stock for b in books)` | gabungkan jadi satu nilai |

### 2.5 Tipe data: `interface` ≈ `struct`

Dari [`types.ts`](../src/types.ts):

```ts
export interface Book {
  id: string;
  title: string;
  genres: string[];   // array of string
  stock: number;
  cover?: string;     // ?  = boleh tidak ada (opsional)
}
```

```c
// versi C-nya kira-kira
struct Book {
  char *id;
  char *title;
  char **genres;
  int stock;
  char *cover;  /* boleh NULL */
};
```

```ts
export type Role = 'member' | 'admin';
// Role HANYA boleh berisi 'member' atau 'admin'. Seperti enum di C.
```

### 2.6 `import` / `export`

```ts
// di file A
export const LOAN_DAYS = 14;
export default function Catalogue() { ... }   // "default" = barang utama file ini

// di file B
import Catalogue from './pages/member/Catalogue';   // default → tanpa {}
import { LOAN_DAYS } from './data/config';           // bukan default → pakai {}
```

Python: `from data.config import LOAN_DAYS`. `./` = folder yang sama, `../` = naik satu folder.

### 2.7 `async` / `await`

```ts
const forgot = async () => {
  const v = await promptText('Reset your password', ...);  // TUNGGU user isi popup
  if (v) await success(...);
};
```

`await` = "tunggu sampai selesai, baru lanjut". Dipakai untuk hal yang butuh waktu: popup, dan
**nanti: request ke backend** (`await fetch(...)`). Python juga punya `async`/`await` yang sama persis konsepnya.

---

## 3. React: 6 konsep inti

### Konsep 1 — Component = fungsi yang mengembalikan tampilan

```tsx
const EmptyState = ({ title, hint }) => (
  <div className="empty">
    <p><strong>{title}</strong></p>
    {hint && <p className="muted">{hint}</p>}
  </div>
);
```

- Nama component **diawali huruf besar** (`EmptyState`, bukan `emptyState`).
- Dipakai seperti tag HTML: `<EmptyState title="No books found" hint="Try another title" />`
- Seluruh website kamu = **pohon component**: `App` → `MemberLayout` → `Catalogue` → `SearchBar`, `BookCover`, ...

### Konsep 2 — JSX = "HTML" di dalam JavaScript

```tsx
<div className="book-card-info">
  <strong>{b.title}</strong>
</div>
```

Bedanya dengan HTML:
| HTML | JSX | Kenapa |
|---|---|---|
| `class="..."` | `className="..."` | `class` sudah dipakai JavaScript |
| `for="email"` | `htmlFor="email"` | `for` sudah dipakai JavaScript |
| `onclick="..."` | `onClick={fungsi}` | camelCase, isinya fungsi |
| — | `{ ekspresi }` | **kurung kurawal = "masuk ke mode JavaScript"** |

`{b.title}` artinya: tampilkan isi variabel `b.title`. Python f-string `f"{b.title}"` mirip konsepnya.

`<> ... </>` (tag kosong) = **Fragment**: pembungkus yang tidak muncul di HTML. Dipakai karena component
harus mengembalikan **satu** elemen paling luar.

### Konsep 3 — Props = parameter component

```tsx
// MEMANGGIL (di Catalogue.tsx)
<EmptyState title="No books found" hint="Try another title, author or genre." />

// MENERIMA (di ui.tsx)
const EmptyState = ({ title, hint }: { title: string; hint?: string }) => ( ... )
//                   ^^^^^^^^^^^^^   ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
//                   destructuring   tipe props-nya
```

Sama seperti memanggil fungsi Python: `empty_state(title="No books found", hint="...")`.

### Konsep 4 — State = variabel yang kalau berubah, layar ikut berubah ⭐

**Ini konsep terpenting.** Di C/Python, mengubah variabel tidak mengubah apa pun di layar.
Di React, kamu menyimpan data di **state**, dan setiap kali state diubah, React **memanggil ulang**
fungsi component-nya lalu memperbarui layar.

```tsx
const [q, setQ] = useState('');
//     ^  ^^^^           ^^ nilai awal
//     |  fungsi untuk MENGUBAH nilainya
//     nilai sekarang
```

```tsx
<input value={q} onChange={(e) => setQ(e.target.value)} />
```

Alurnya saat kamu mengetik huruf "B":
```
ketik "B" → onChange dipanggil → setQ("B") → React memanggil ulang Catalogue()
         → q sekarang "B" → daftar buku difilter ulang → layar menampilkan hasil baru
```

⚠️ **Jangan pernah** `q = "B"` langsung. React tidak akan tahu ada perubahan. **Selalu lewat `setQ`.**

### Konsep 5 — Render bersyarat dan render daftar

```tsx
{b.stock < 1 && <span>Out of stock</span>}
// kalau stock < 1 → tampilkan span. Kalau tidak → tidak tampil apa-apa.

{list.length ? <div>...daftar...</div> : <EmptyState ... />}
// ternary: ada isinya → tampilkan grid, kosong → tampilkan "No books found"

{list.map((b) => (
  <Link key={b.id} to={`/books/${b.id}`}>...</Link>
))}
// for loop yang menghasilkan elemen. `key` WAJIB & unik — supaya React tahu elemen mana yang mana.
```

### Konsep 6 — Hooks lain: `useEffect`, `useMemo`, `useNavigate`

Fungsi yang diawali `use...` disebut **hook**. Aturan: hanya dipanggil di baris paling atas component.

| Hook | Artinya sederhana |
|---|---|
| `useState` | variabel yang memicu update layar |
| `useEffect(fn, [a, b])` | "jalankan `fn` setiap kali `a` atau `b` berubah" (juga sekali saat halaman muncul) |
| `useMemo(fn, [a, b])` | "hitung `fn`, simpan hasilnya, hitung ulang HANYA kalau `a`/`b` berubah" (optimasi) |
| `useNavigate()` | memberi fungsi `navigate('/login')` untuk pindah halaman lewat kode |
| `useParams()` | ambil bagian URL, misal `/books/b-bintang` → `id = 'b-bintang'` |
| `useStore()` | hook **buatan kita sendiri**: ambil data & fungsi dari StoreContext |

---

## 4. Alur aplikasi dari awal sampai halaman muncul

```
npm run dev → browser buka index.html
                 │   <div id="root"></div>  ← kosong
                 ▼
          src/main.tsx
                 │   createRoot(...root...).render(...)
                 ▼
   <StrictMode>                 ← mode pengecekan saat development
     <BrowserRouter>            ← mengaktifkan sistem URL (/login, /catalogue, ...)
       <StoreProvider>          ← menyediakan DATA ke semua halaman di bawahnya
         <App />                ← daftar route
```

### `App.tsx` = tabel "URL → halaman"

```tsx
<Route path="/login" element={<Login />} />
// kalau URL = /login → tampilkan component Login
```

Route bisa **bersarang** (nested). Lihat bagian member:

```tsx
<Route element={<ProtectedRoute role="member" />}>     ← 1. satpam: sudah login & role member?
  <Route element={<MemberLayout />}>                   ← 2. bingkai: sidebar kiri + area utama
    <Route path="/catalogue" element={<Catalogue />} /> ← 3. isi halaman
```

Jadi untuk URL `/catalogue`, React menyusun:

```
ProtectedRoute
  └─ MemberLayout   (sidebar + <main>)
       └─ <Outlet/> diganti dengan → Catalogue
```

**`<Outlet />`** (di [`Layouts.tsx`](../src/components/Layouts.tsx)) = "lubang" tempat halaman anak dimasukkan.
Seperti template: bingkainya tetap, isinya berganti.

### `ProtectedRoute` — satpam halaman

```tsx
export function ProtectedRoute({ role }: { role: Role }) {
  const { currentUser } = useStore();
  if (!currentUser) return <Navigate to="/login" replace />;          // belum login → ke /login
  if (currentUser.role !== role) return <Navigate to={...} replace />; // salah role → ke halamannya sendiri
  return <Outlet />;                                                   // lolos → tampilkan halaman
}
```

Logikanya persis seperti `if` biasa di C. `<Navigate>` = pindah halaman otomatis.

⚠️ Ini hanya keamanan **tampilan**. Orang bisa mengakali JavaScript di browser. Keamanan sebenarnya
**harus** ada di backend (nanti: setiap API mengecek token & role).

### Tiga layout

| Layout | Dipakai di | Bentuknya |
|---|---|---|
| `MemberLayout` | Catalogue, Reservations, Borrowings, Profile | sidebar menu member |
| `AdminLayout` | Dashboard, Books, Members, ... | sidebar menu librarian |
| `FocusLayout` | BookDetail, Payment, form pinjam | **tanpa sidebar**, ada tombol back |

---

## 5. StoreContext: "backend palsu"

> ⚠️ **Catatan (pelajaran 11):** bagian ini menjelaskan versi LAMA. Sekarang StoreContext tidak lagi
> menyimpan data di localStorage. Semua data diambil dari backend. Lihat
> [backend/docs/11-bersih-bersih-frontend.md](../../backend/docs/11-bersih-bersih-frontend.md).
> Konsep Context & immutability di bawah tetap berlaku.

Buka [`context/StoreContext.tsx`](../src/context/StoreContext.tsx). Komentar di atasnya sudah menjelaskan:

> Tiny in-memory "backend" (persisted to localStorage) so every flow works without a server.

Artinya: **semua data disimpan di browser** (localStorage), bukan di database. Refresh tetap ada,
tapi beda laptop = beda data. Itulah kenapa kita sedang membuat backend.

### Apa itu Context?

Masalahnya: banyak halaman butuh data yang sama (`books`, `currentUser`). Kalau dioper lewat props
satu-satu dari `App` → `Layout` → `Page` → `Component`, ribet.
**Context** = "papan pengumuman global": `StoreProvider` menaruh data di papan, dan component mana pun
bisa membacanya dengan `useStore()`.

```
StoreProvider (pemilik data: db, login(), reserve(), returnBook(), ...)
   │
   ├── Catalogue      → const { books } = useStore();
   ├── Login          → const { login, currentUser } = useStore();
   └── Dashboard      → const { borrowings, books, users } = useStore();
```

### Pola "jangan ubah, buat baru" (immutability)

Lihat fungsi `reserve`:

```ts
setDb((d) => ({ ...d, reservations: [r, ...d.reservations] }));
```

Bahasa manusia: "buat salinan `db` (`...d`), tapi ganti `reservations` dengan array baru yang berisi
reservation baru `r` di depan, diikuti semua reservation lama".

Kenapa tidak `d.reservations.push(r)` saja (seperti `list.append()` di Python)? Karena React mendeteksi
perubahan dengan membandingkan **apakah objeknya baru**. Kalau kamu ubah isi objek lama, React mengira
tidak ada yang berubah → layar tidak update.

Contoh update satu elemen (fungsi `cancelReservation`):

```ts
reservations: d.reservations.map((r) => (r.id === id ? { ...r, status: 'cancelled' } : r))
// Python: [ {**r, "status": "cancelled"} if r["id"] == id else r for r in d["reservations"] ]
```

### Hubungan dengan backend

Perhatikan bentuk fungsi `login`:

```ts
login: (email, password) => {
  const u = db.users.find(...);
  if (!u || u.password !== password) return fail('Email or password is incorrect.');
  ...
  return { ok: true };
}
```

Nanti isinya **diganti** menjadi request ke backend:

```ts
login: async (email, password) => {
  const res = await fetch('http://localhost:3000/api/auth/login', { method: 'POST', body: ... });
  ...
}
```

Halaman-halaman (Login.tsx, dll.) **hampir tidak perlu diubah**, karena mereka hanya memanggil
`login()` dan tidak peduli isinya. Ini desain yang disengaja — dan pengecekan seperti
"email sudah terdaftar" atau "max 3 buku" akan **pindah ke backend**.

---

## 6. Bedah file: `Catalogue.tsx` baris per baris

Buka [`pages/member/Catalogue.tsx`](../src/pages/member/Catalogue.tsx) di sebelah.

```tsx
import { useMemo, useState } from 'react';                    // hook dari React
import { Link } from 'react-router-dom';                       // <a> versi React (pindah halaman tanpa reload)
import { BookCover, EmptyState, PageTop, SearchBar } from '../../components/ui';  // component kita sendiri
import { useStore } from '../../context/StoreContext';        // akses data
```

```tsx
const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'title', label: 'Title' },
  ...
];
// konstanta biasa: isi dropdown filter. `value` = kode internal, `label` = teks yang dilihat user.
```

```tsx
export default function Catalogue() {
  const { books } = useStore();              // ambil daftar buku dari "papan pengumuman"
  const [q, setQ] = useState('');            // teks pencarian, awalnya kosong
  const [filter, setFilter] = useState('all'); // pilihan dropdown, awalnya 'all'
```

```tsx
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();        // Python: s = q.strip().lower()
    if (!s) return books;                    // kalau kosong → tampilkan semua buku
    return books.filter((b) => {
      const t = b.title.toLowerCase().includes(s);          // judul mengandung s?   Python: s in b.title.lower()
      const a = b.author.toLowerCase().includes(s);         // penulis mengandung s?
      const g = b.genres.some((x) => x.toLowerCase().includes(s)); // ada genre yang cocok?
      return filter === 'title' ? t : filter === 'author' ? a : filter === 'genre' ? g : t || a || g;
    });
  }, [books, q, filter]);                    // hitung ulang hanya jika books, q, atau filter berubah
```

Baris `return filter === 'title' ? t : ...` adalah ternary berantai. Versi Python-nya:

```python
if filter == 'title':    return t
elif filter == 'author': return a
elif filter == 'genre':  return g
else:                    return t or a or g
```

```tsx
  return (
    <>
      <PageTop>
        <SearchBar value={q} onChange={setQ} placeholder="..." filter={filter} onFilter={setFilter} options={FILTERS} />
      </PageTop>
```

`SearchBar` diberi `value={q}` (nilai sekarang) dan `onChange={setQ}` (cara mengubahnya).
Saat user mengetik, `SearchBar` memanggil `setQ(...)` → `Catalogue` dirender ulang → `list` dihitung ulang.
Pola "state di parent, dioper ke child" ini **sangat umum** di React.

```tsx
      {list.length ? (
        <div className="book-grid">
          {list.map((b) => (
            <Link key={b.id} to={`/books/${b.id}`} className="book-card">
              <BookCover book={b} />
              <div className="book-card-info">
                <strong>{b.title}</strong>
                <span>{b.author}</span>
                {b.stock < 1 && <span className="badge badge-pending">Out of stock</span>}
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState title="No books found" hint="Try another title, author or genre." />
      )}
    </>
  );
}
```

- Ada hasil → grid kartu buku. Tiap kartu adalah `Link` ke `/books/<id>` (halaman BookDetail).
- Stok habis → muncul badge "Out of stock".
- Tidak ada hasil → `EmptyState`.

🎉 Kalau kamu paham file ini, kamu sudah paham ~60% pola di semua halaman lain.

---

## 7. Bedah file: `Login.tsx`

Buka [`pages/auth/Login.tsx`](../src/pages/auth/Login.tsx). Hal baru di sini:

**a. Controlled input** — isi input selalu sama dengan state:

```tsx
const [email, setEmail] = useState('');
<Field ... value={email} onChange={(e) => setEmail(e.target.value)} />
//                       e = event (kejadian). e.target = elemen <input>. .value = teks di dalamnya.
```

**b. Submit form:**

```tsx
const onSubmit = (e: FormEvent) => {
  e.preventDefault();               // cegah browser reload halaman (perilaku default <form>)
  const res = login(email, password);
  if (!res.ok) errorAlert('Sign in failed', res.message);  // gagal → popup merah
  else toast('Welcome back!');                             // berhasil → notifikasi kecil
};
<form onSubmit={onSubmit}> ... <button type="submit">Sign In</button> </form>
```

**c. Kenapa setelah login langsung pindah halaman?** Bukan di `onSubmit`, tapi di sini:

```tsx
useEffect(() => {
  if (currentUser) navigate(currentUser.role === 'admin' ? '/admin' : '/catalogue', { replace: true });
}, [currentUser, navigate]);
```

"Setiap kali `currentUser` berubah: kalau sudah ada user, pindahkan ke halaman sesuai role."
Jadi `login()` cukup mengisi `currentUser`, dan efek ini yang mengurus perpindahan.

**d.** `disabled={!email || !password}` → tombol mati kalau email atau password masih kosong.

---

## 8. Peta halaman → file → tabel database

| URL | File | Isi | Tabel backend nanti |
|---|---|---|---|
| `/login`, `/register` | `pages/auth/*` | form | `users` |
| `/catalogue` | `member/Catalogue.tsx` | grid buku + search | `books`, `categories` |
| `/books/:id` | `member/BookDetail.tsx` | detail + tombol Reserve | `books`, `reservations` |
| `/reservations` | `member/Reservations.tsx` | daftar reservasi member | `reservations` |
| `/borrow/:reservationId` | `member/BorrowForm.tsx` | pilih jadwal ambil buku | `reservations` (pickup) |
| `/borrowings` | `member/Borrowings.tsx` | buku yang dipinjam + riwayat | `borrowings` |
| `/profile` | `member/Profile.tsx` | data diri + ringkasan | `users` + hitungan |
| `/pay` | `member/Payment.tsx` | bayar denda | `fines` |
| `/admin` | `admin/Dashboard.tsx` | ringkasan angka | hitungan dari semua tabel |
| `/admin/books` | `admin/ManageBooks.tsx` (+ `components/BookFormModal.tsx`) | CRUD buku | `books`, `categories` |
| `/admin/borrowings` | `admin/BorrowedBooks.tsx` | daftar pinjaman + tombol return | `borrowings`, `fines` |
| `/admin/borrowings/new` | `admin/AdminBorrow.tsx` | proses pinjam di meja | `borrowings` |
| `/admin/reservations` | `admin/AdminReservations.tsx` (+ `components/ReservationTable.tsx`) | approve reservasi | `reservations` |
| `/admin/members`, `/admin/members/:id` | `admin/ManageMembers.tsx`, `MemberDetail.tsx` | daftar & detail member | `users`, `borrowings`, `fines` |
| `/admin/report` | `admin/Report.tsx` | laporan bulanan | `borrowings` |

---

## 9. Strategi membaca file yang belum pernah kamu lihat

Ini skill problem solving yang sama dipakai programmer profesional:

1. **Baca `import` di atas.** Dari situ kamu tahu file ini bergantung pada apa.
2. **Cari `useStore()`.** Data apa yang diambil? Fungsi apa yang dipanggil?
3. **Cari `useState`.** Itu daftar "hal yang bisa berubah" di halaman ini.
4. **Lompat ke `return (`.** Baca JSX-nya seperti membaca halaman di browser — dari atas ke bawah.
5. **Cari `onClick` / `onSubmit`.** Itu "apa yang terjadi kalau user melakukan sesuatu".
6. **Buka halamannya di browser bersamaan.** Ubah satu teks kecil, simpan, lihat yang berubah.
   (Vite otomatis refresh. Ini cara tercepat memastikan tebakanmu benar.)
7. **Pakai `console.log`.** Tidak yakin isi variabel? Tulis `console.log('list:', list)`, buka F12 → Console.

---

## 10. Latihan

Kerjakan berurutan. Setelah selesai, **kembalikan kodenya seperti semula** (atau biarkan kalau kamu suka hasilnya).

1. **Ubah teks.** Di `Catalogue.tsx`, ubah "No books found" jadi "Buku tidak ditemukan". Lalu di halaman Catalogue, ketik kata yang pasti tidak ada (misal `zzzz`) di kolom pencarian untuk melihat hasilnya.
2. **`console.log`.** Di `Catalogue.tsx`, tepat setelah `const { books } = useStore();`, tambahkan `console.log(books);`. Buka F12 → Console. Klik salah satu buku di log — field apa saja yang ada? Cocokkan dengan `interface Book` di `types.ts`.
3. **Render bersyarat.** Di kartu buku, tambahkan teks `Stock: {b.stock}` hanya kalau stok > 0. (Petunjuk: tiru baris "Out of stock".)
4. **Ubah aturan bisnis.** Di `data/config.ts`, ubah `MAX_ACTIVE_LOANS` jadi `1`. Login sebagai librarian, coba pinjamkan buku ke Ahmad (dia sudah punya pinjaman aktif). Pesan apa yang muncul? Cari di `StoreContext.tsx` baris mana yang menghasilkan pesan itu.
5. **Membaca sendiri.** Pakai strategi di bagian 9 untuk membaca `pages/member/BookDetail.tsx`. Tulis jawabanmu:
   - data apa yang diambil dari `useStore()`?
   - bagaimana halaman ini tahu buku mana yang ditampilkan? (petunjuk: `useParams`)
   - apa yang terjadi saat tombol Reserve diklik — fungsi apa yang dipanggil di StoreContext?
6. **Tantangan.** Tambahkan pilihan filter `{ value: 'publisher', label: 'Publisher' }` di Catalogue, lalu buat filter-nya benar-benar bekerja.

Kirim jawaban no. 5 dan hasil no. 6 untuk kita bahas.

---

**Pelajaran berikutnya (FE-02):** bedah `StoreContext.tsx` sepenuhnya dan halaman librarian
(`AdminBorrow`, `BorrowedBooks`) — persis bagian yang nanti diganti dengan API backend.
