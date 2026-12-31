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
        <button className="pf-logo-btn" onClick={onGoHome} aria-label="PRAD Films Home">
          <img
            src="/logo.png"
            alt="PRAD Films"
            className="pf-logo-img"
            style={{
              height: '46px',
              width: 'auto',
              display: 'block',
              objectFit: 'contain',
              mixBlendMode: 'lighten',
            }}
          />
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
