import { useEffect, type ReactNode, type InputHTMLAttributes } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Search, Star, X, type LucideIcon } from 'lucide-react';
import type { Book } from '../types';
import { useStore } from '../context/StoreContext';

export function BookCover({ book, className = '' }: { book: Pick<Book, 'title' | 'cover'>; className?: string }) {
  return book.cover ? (
    <img className={`cover ${className}`} src={book.cover} alt={`Cover of ${book.title}`} loading="lazy" />
  ) : (
    <div className={`cover cover-fallback ${className}`} role="img" aria-label={`No cover for ${book.title}`}>
      <span>{book.title}</span>
    </div>
  );
}

export function StarRating({ value, onChange, size = 20 }: { value: number; onChange?: (v: number) => void; size?: number }) {
  const rounded = Math.round(value);
  return (
    <span className="stars" role="group" aria-label={`Rating ${rounded} of 5`}>
      {[1, 2, 3, 4, 5].map((n) =>
        onChange ? (
          <button key={n} type="button" className="star-btn" onClick={() => onChange(n)} aria-label={`${n} star${n > 1 ? 's' : ''}`}>
            <Star size={size} className={n <= rounded ? 'star on' : 'star'} />
          </button>
        ) : (
          <Star key={n} size={size} className={n <= rounded ? 'star on' : 'star'} aria-hidden />
        ),
      )}
    </span>
  );
}

export function Modal({ open, title, onClose, children, wide = false }: { open: boolean; title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

const LABELS: Record<string, string> = {
  borrowing: 'Borrowing', overdue: 'Overdue', returned: 'Returned', completed: 'Completed',
  available: 'Available', pending: 'Pending', borrowed: 'Borrowed', cancelled: 'Cancelled',
  paid: 'Paid', unpaid: 'Unpaid', active: 'Active', inactive: 'Inactive',
};
export const StatusBadge = ({ status, label }: { status: string; label?: string }) => (
  <span className={`badge badge-${status}`}>{label ?? LABELS[status] ?? status}</span>
);

interface SearchBarProps {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  filter?: string;
  onFilter?: (v: string) => void;
  options?: { value: string; label: string }[];
}
export function SearchBar({ value, onChange, placeholder, filter, onFilter, options }: SearchBarProps) {
  return (
    <div className="searchbar">
      <Search size={20} aria-hidden />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
      {options && onFilter && (
        <div className="searchbar-filter">
          <select value={filter} onChange={(e) => onFilter(e.target.value)} aria-label="Filter">
            {options.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
          <ChevronDown size={16} aria-hidden />
        </div>
      )}
    </div>
  );
}

export function AvatarLink() {
  const { currentUser } = useStore();
  return (
    <Link to="/profile" className="avatar-link" aria-label="My profile">
      <img src={currentUser?.avatar ?? '/images/avatar.png'} alt="" />
    </Link>
  );
}

/** Heading row used at the top of member pages (title on the left, avatar on the right) */
export function PageTop({ title, subtitle, children }: { title?: string; subtitle?: string; children?: ReactNode }) {
  return (
    <div className="page-top">
      <div className="page-top-main">
        {title && <h1>{title}</h1>}
        {subtitle && <p className="muted">{subtitle}</p>}
        {children}
      </div>
      <AvatarLink />
    </div>
  );
}

export const StatCard = ({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: number | string }) => (
  <div className="stat-card">
    <span className="stat-icon"><Icon size={24} aria-hidden /></span>
    <span className="stat-label">{label}</span>
    <strong className="stat-value">{value}</strong>
  </div>
);

export const EmptyState = ({ title, hint }: { title: string; hint?: string }) => (
  <div className="empty">
    <p><strong>{title}</strong></p>
    {hint && <p className="muted">{hint}</p>}
  </div>
);

type FieldProps = { label: string; icon?: LucideIcon; right?: ReactNode; error?: string; id: string } & Omit<InputHTMLAttributes<HTMLInputElement>, 'id'>;
export function Field({ label, icon: Icon, right, error, id, ...input }: FieldProps) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className={`input-wrap ${error ? 'has-error' : ''}`}>
        {Icon && <Icon size={18} aria-hidden />}
        <input id={id} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} {...input} />
        {right}
      </div>
      {error && <p className="field-error" id={`${id}-err`}>{error}</p>}
    </div>
  );
}
