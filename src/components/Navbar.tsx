import React from 'react';
import { User } from 'firebase/auth';
import { LogIn, LogOut, Search, ShieldCheck } from 'lucide-react';

interface NavbarProps {
  user: User | null;
  authLoading: boolean;
  isAdmin: boolean;
  showAdminPanel: boolean;
  showSearch: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onGoHome: () => void;
  onToggleAdmin: () => void;
  onOpenSignIn: () => void;
  onSignOut: () => void;
}

export function Navbar({
  user,
  authLoading,
  isAdmin,
  showAdminPanel,
  showSearch,
  searchQuery,
  onSearchChange,
  onGoHome,
  onToggleAdmin,
  onOpenSignIn,
  onSignOut,
}: NavbarProps) {
  return (
    <header className="pf-nav">
      <div className="pf-nav-inner">
        <button className="pf-logo-btn" onClick={onGoHome}>
          <div className="pf-logo-pill">
            <svg
              width="32"
              height="32"
              viewBox="0 0 36 36"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="pfLogoGrad" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#F59E0B" />
                  <stop offset="100%" stopColor="#38BDF8" />
                </linearGradient>
              </defs>
              <rect x="2" y="2" width="32" height="32" rx="9" fill="#07090E" stroke="url(#pfLogoGrad)" strokeWidth="2" />
              <path d="M14 11.5L25 18L14 24.5V11.5Z" fill="url(#pfLogoGrad)" />
              <circle cx="8" cy="10" r="1.3" fill="#F59E0B" />
              <circle cx="8" cy="18" r="1.3" fill="#38BDF8" />
              <circle cx="8" cy="26" r="1.3" fill="#F59E0B" />
            </svg>
            <div className="pf-logo-text">
              <span className="pf-logo-name">PRAD Films</span>
              <span className="pf-logo-tag">Cinema &amp; Streams</span>
            </div>
          </div>
        </button>

        {showSearch && (
          <div className="pf-search-wrap">
            <Search
              size={16}
              color="#64748b"
              style={{
                position: 'absolute',
                left: '1rem',
                top: '50%',
                transform: 'translateY(-50%)',
                pointerEvents: 'none',
              }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search movies, languages, or titles..."
              className="pf-search-input"
            />
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          {isAdmin && (
            <button
              onClick={onToggleAdmin}
              className={`pf-btn pf-btn-gold ${showAdminPanel ? 'active' : ''}`}
            >
              <ShieldCheck size={16} />
              {showAdminPanel ? 'Close Studio' : 'Admin Studio'}
            </button>
          )}

          {authLoading ? null : user ? (
            <>
              <div
                style={{
                  padding: '0.42rem 0.9rem',
                  borderRadius: '999px',
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  fontSize: '0.82rem',
                  color: '#94a3b8',
                }}
              >
                {user.email}
              </div>
              <button onClick={onSignOut} className="pf-btn pf-btn-glass">
                <LogOut size={15} />
                Sign Out
              </button>
            </>
          ) : (
            <button onClick={onOpenSignIn} className="pf-btn pf-btn-cyan">
              <LogIn size={15} />
              Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
