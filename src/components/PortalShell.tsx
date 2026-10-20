import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { apiLogout, getStoredUser } from '../lib/api';
import { confirmAction } from '../lib/confirm';
import './PortalShell.css';

type NavItem = {
  to: string;
  label: string;
  end?: boolean;
};

type PortalShellProps = {
  title: string;
  nav: NavItem[];
};

function initialsFromName(name?: string) {
  if (!name?.trim()) return 'U';
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() || '').join('') || 'U';
}

function NavIcon({ path }: { path: string }) {
  if (path.endsWith('/admin') || path.endsWith('/teacher')) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (path.includes('/admins') || path.includes('/teachers')) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M16 19v-1.2A3.8 3.8 0 0 0 12.2 14H7.8A3.8 3.8 0 0 0 4 17.8V19M14.5 8.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm5.5 10.5v-.9A3.1 3.1 0 0 0 17 14.6m0-8.1a2.5 2.5 0 0 1 0 4.8"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (path.includes('/topics')) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M7 4h7l4 4v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M14 4v4h4M9 13h6M9 17h4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (path.includes('/units')) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M4 7.5 12 4l8 3.5v9L12 20l-8-3.5v-9Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M12 11.5V20M4 7.5l8 4 8-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    );
  }
  if (path.includes('/tips')) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M9 18h6M10 21h4M12 3a6 6 0 0 1 3.5 10.9c-.9.7-1.5 1.6-1.5 2.6V18h-4v-1.5c0-1-.6-1.9-1.5-2.6A6 6 0 0 1 12 3Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (path.includes('/media')) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5v-11Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <path
          d="m8 15 2.2-2.8a1 1 0 0 1 1.5 0L14 15l1.2-1.4a1 1 0 0 1 1.5.1L18 15"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="9" cy="9" r="1.2" fill="currentColor" />
      </svg>
    );
  }
  if (path.includes('/quizzes')) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M9 9.5a3 3 0 1 1 4.2 2.75c-.8.4-1.2.95-1.2 1.75M12 17h.01M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (path.includes('/historic-events')) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 3v18M8 7h8M7 11h10M9 15h6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <circle cx="12" cy="3" r="1.4" fill="currentColor" />
      </svg>
    );
  }
  if (path.includes('/physical-features')) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M3 17 8 9l4 5 3-4 6 7H3Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M4 19h16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (path.includes('/culture')) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 3a4 4 0 0 1 4 4v1h1.5A2.5 2.5 0 0 1 20 10.5V19a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8.5A2.5 2.5 0 0 1 6.5 8H8V7a4 4 0 0 1 4-4Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M8 12h8M8 16h5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (path.includes('/events')) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M7 4v3M17 4v3M4.5 9h15M6 7h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M8 13h3v3H8z" fill="currentColor" />
      </svg>
    );
  }
  if (path.includes('/gastronomy')) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M4 11h16M7 11V7a2 2 0 0 1 2-2h0a2 2 0 0 1 2 2v4M13 11V6a2 2 0 0 1 2-2h0a2 2 0 0 1 2 2v5M6 11v8a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-8"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (path.includes('/explore')) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 21s-7-4.8-7-11a7 7 0 1 1 14 0c0 6.2-7 11-7 11Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="10" r="2.4" fill="none" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }
  if (path.includes('/materials')) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M8 7h8M8 11h6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (path.includes('/exams')) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M8 4h8a2 2 0 0 1 2 2v14l-3-2-3 2-3-2-3 2V6a2 2 0 0 1 2-2Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M9 9h6M9 13h4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="7.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

export default function PortalShell({ title, nav }: PortalShellProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const user = getStoredUser();
  const initials = initialsFromName(user?.name);
  const [menuOpen, setMenuOpen] = useState(false);

  function closeMenu() {
    setMenuOpen(false);
  }

  function toggleMenu() {
    setMenuOpen((open) => !open);
  }

  useEffect(() => {
    closeMenu();
  }, [location.pathname]);

  useEffect(() => {
    const media = window.matchMedia('(min-width: 900px)');

    function syncDesktop(matches: boolean) {
      if (matches) closeMenu();
    }

    syncDesktop(media.matches);
    const onChange = (event: MediaQueryListEvent) => syncDesktop(event.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') closeMenu();
    }

    document.addEventListener('keydown', onKeyDown);
    document.body.classList.add('shell-nav-locked');

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.classList.remove('shell-nav-locked');
    };
  }, [menuOpen]);

  async function handleLogout() {
    const ok = await confirmAction(
      'Sign out?',
      'You will need to sign in again to access the portal.',
      'Yes, sign out'
    );
    if (!ok) return;

    await apiLogout();
    navigate('/login');
  }

  return (
    <div className={`shell${menuOpen ? ' is-nav-open' : ''}`}>
      <header className="shell-topbar">
        <div className="shell-topbar-brand">
          <img className="shell-logo" src="/logo.svg" alt="" width={36} height={36} />
          <p className="shell-brand-name">Edu Learning Namibia</p>
          <span className="shell-brand-divider" aria-hidden="true" />
          <p className="shell-brand-area">{title}</p>
        </div>

        <div className="shell-topbar-user">
          <div className="shell-user-card">
            <div className="shell-user-avatar" aria-hidden="true">
              {initials}
            </div>
            <div className="shell-user-copy">
              <p className="shell-user-name">{user?.name}</p>
              <p className="shell-user-meta">{user?.email}</p>
            </div>
          </div>
          <button className="shell-logout" type="button" onClick={() => void handleLogout()}>
            Sign out
          </button>
          <button
            className="shell-menu-btn"
            type="button"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            aria-controls="shell-sidebar"
            onClick={toggleMenu}
          >
            <span className="shell-menu-btn-bars" aria-hidden="true" />
          </button>
        </div>
      </header>

      <button
        type="button"
        className="shell-backdrop"
        aria-label="Close menu"
        tabIndex={menuOpen ? 0 : -1}
        onClick={closeMenu}
      />

      <aside id="shell-sidebar" className="shell-sidebar">
        <div className="shell-brand">
          <img className="shell-brand-logo" src="/logo.svg" alt="" width={40} height={40} />
          <div className="shell-brand-copy">
            <p className="shell-brand-name">Edu Learning Namibia</p>
            <p className="shell-brand-area">{title}</p>
          </div>
          <button
            className="shell-sidebar-close"
            type="button"
            aria-label="Close menu"
            onClick={closeMenu}
          >
            ×
          </button>
        </div>

        <nav className="shell-nav" aria-label="Portal navigation">
          <p className="shell-nav-label">Navigate</p>
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              title={item.label}
              className={({ isActive }) =>
                isActive ? 'shell-nav-link active' : 'shell-nav-link'
              }
              onClick={closeMenu}
            >
              <span className="shell-nav-icon">
                <NavIcon path={item.to} />
              </span>
              <span className="shell-nav-text">{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>

      <main className="shell-main">
        <Outlet />
      </main>
    </div>
  );
}
