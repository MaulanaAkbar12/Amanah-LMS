import { NavLink, Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Bookmark, BookOpen, FileText, Library, LayoutDashboard, LogOut, User, Users, Book, CalendarClock, type LucideIcon,
} from 'lucide-react';
import type { Role } from '../types';
import { useStore } from '../context/StoreContext';
import { confirmDialog } from '../lib/alert';
import { AvatarLink } from './ui';

interface NavItem { to: string; label: string; icon: LucideIcon; end?: boolean }

const MEMBER_NAV: NavItem[] = [
  { to: '/catalogue', label: 'Catalogue', icon: Library },
  { to: '/reservations', label: 'My Reservation', icon: Bookmark },
  { to: '/borrowings', label: 'Borrowed Books', icon: BookOpen },
  { to: '/profile', label: 'Profile', icon: User },
];

const ADMIN_NAV: NavItem[] = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/books', label: 'Books', icon: Book },
  { to: '/admin/borrowings', label: 'Borrowings', icon: Bookmark },
  { to: '/admin/reservations', label: 'Reservations', icon: CalendarClock },
  { to: '/admin/members', label: 'Members', icon: Users },
  { to: '/admin/report', label: 'Report', icon: FileText },
];

function Sidebar({ items }: { items: NavItem[] }) {
  const { logout } = useStore();
  const navigate = useNavigate();

  const onLogout = async () => {
    if (await confirmDialog('Log out?', 'You will need to sign in again.', 'Log out', 'Stay')) {
      logout();
      navigate('/login');
    }
  };

  return (
    <aside className="sidebar">
      <img className="sidebar-logo" src="/images/logo.png" alt="Amanah – since 2026" />
      <nav aria-label="Main navigation">
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Icon size={22} aria-hidden />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
      <button type="button" className="nav-link logout" onClick={onLogout}>
        <LogOut size={22} aria-hidden />
        <span>Log Out</span>
      </button>
    </aside>
  );
}

export const MemberLayout = () => (
  <div className="shell">
    <Sidebar items={MEMBER_NAV} />
    <main className="main"><Outlet /></main>
  </div>
);

export const AdminLayout = () => (
  <div className="shell">
    <Sidebar items={ADMIN_NAV} />
    <main className="main"><Outlet /></main>
  </div>
);

/** Page without sidebar: top bar with back button + logo (book detail, borrowing form, payment, …) */
export function FocusLayout() {
  const navigate = useNavigate();
  const { currentUser } = useStore();
  const home = currentUser?.role === 'admin' ? '/admin' : '/catalogue';
  return (
    <div className="focus">
      <header className="focus-bar">
        <button type="button" className="icon-btn" onClick={() => navigate(-1)} aria-label="Go back">
          <ArrowLeft size={24} />
        </button>
        <Link to={home} className="focus-brand" aria-label="Amanah home">
          <img src="/images/logo.png" alt="Amanah" />
        </Link>
        <div className="focus-bar-end">{currentUser?.role === 'member' && <AvatarLink />}</div>
      </header>
      <main className="focus-main"><Outlet /></main>
    </div>
  );
}

export function ProtectedRoute({ role }: { role: Role }) {
  const { currentUser, isCheckingSession } = useStore();
  const location = useLocation();
  // Halaman baru di-refresh: tunggu dulu jawaban backend "siapa saya?" sebelum memutuskan.
  // Tanpa ini, user yang sudah login akan terlempar ke /login selama sepersekian detik.
  if (isCheckingSession) return <p className="center muted">Loading…</p>;
  if (!currentUser) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (currentUser.role !== role) return <Navigate to={currentUser.role === 'admin' ? '/admin' : '/catalogue'} replace />;
  return <Outlet />;
}
