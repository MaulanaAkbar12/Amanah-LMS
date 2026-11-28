import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout, FocusLayout, MemberLayout, ProtectedRoute } from './components/Layouts';
import { useStore } from './context/StoreContext';

import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import ResetPassword from './pages/auth/ResetPassword';
import Catalogue from './pages/member/Catalogue';
import BookDetail from './pages/member/BookDetail';
import Reservations from './pages/member/Reservations';
import BorrowForm from './pages/member/BorrowForm';
import Borrowings from './pages/member/Borrowings';
import Profile from './pages/member/Profile';
import Payment from './pages/member/Payment';
import Dashboard from './pages/admin/Dashboard';
import ManageBooks from './pages/admin/ManageBooks';
import BorrowedBooks from './pages/admin/BorrowedBooks';
import AdminBorrow from './pages/admin/AdminBorrow';
import AdminReservations from './pages/admin/AdminReservations';
import ManageMembers from './pages/admin/ManageMembers';
import MemberDetail from './pages/admin/MemberDetail';
import Report from './pages/admin/Report';

function Home() {
  const { currentUser, isCheckingSession } = useStore();
  if (isCheckingSession) return <p className="center muted">Loading…</p>; // tunggu GET /auth/me
  if (!currentUser) return <Navigate to="/login" replace />;
  return <Navigate to={currentUser.role === 'admin' ? '/admin' : '/catalogue'} replace />;
}

const NotFound = () => (
  <div className="notfound">
    <h1>404</h1>
    <p>We couldn't find that page.</p>
    <Link to="/" className="btn btn-primary">Back to home</Link>
  </div>
);

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/reset-password" element={<ResetPassword />} /> {/* link dari email "lupa password" */}

      {/* Member */}
      <Route element={<ProtectedRoute role="member" />}>
        <Route element={<MemberLayout />}>
          <Route path="/catalogue" element={<Catalogue />} />
          <Route path="/reservations" element={<Reservations />} />
          <Route path="/borrowings" element={<Borrowings />} />
          <Route path="/profile" element={<Profile />} />
        </Route>
        <Route element={<FocusLayout />}>
          <Route path="/books/:id" element={<BookDetail />} />
          <Route path="/borrow/:reservationId" element={<BorrowForm />} />
          <Route path="/pay" element={<Payment />} />
        </Route>
      </Route>

      {/* Librarian */}
      <Route path="/admin" element={<ProtectedRoute role="admin" />}>
        <Route element={<AdminLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="books" element={<ManageBooks />} />
          <Route path="borrowings" element={<BorrowedBooks />} />
          <Route path="reservations" element={<AdminReservations />} />
          <Route path="members" element={<ManageMembers />} />
          <Route path="report" element={<Report />} />
        </Route>
        <Route element={<FocusLayout />}>
          <Route path="borrowings/new" element={<AdminBorrow />} />
          <Route path="members/:id" element={<MemberDetail />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
