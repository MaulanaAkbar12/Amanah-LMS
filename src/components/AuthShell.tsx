import type { ReactNode } from 'react';

interface Props { eyebrow: string; title: string; highlight: string; subtitle: string; children: ReactNode }

export default function AuthShell({ eyebrow, title, highlight, subtitle, children }: Props) {
  return (
    <div className="auth">
      <div className="auth-photo">
        <img src="/images/auth-library.jpg" alt="Curved library shelves full of books" />
      </div>
      <section className="auth-panel">
        <div className="auth-card">
          <img className="auth-logo" src="/images/logo.png" alt="Amanah" />
          <p className="eyebrow">{eyebrow}</p>
          <h1>{title} <span className="hl">{highlight}</span></h1>
          <p className="muted">{subtitle}</p>
          {children}
        </div>
      </section>
    </div>
  );
}
