import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Mail, X } from 'lucide-react';
import { VideoItem } from '../types';

interface SignInModalProps {
  pendingVideo: VideoItem | null;
  showBrowserLink: boolean;
  standaloneUrl: string;
  authError: string | null;
  authNotice: string | null;
  authSubmitting: boolean;
  onClose: () => void;
  onGoogleSignIn: () => void;
  onEmailSignIn: (email: string, password: string) => void;
  onEmailSignUp: (email: string, password: string) => void;
  onForgotPassword: (email: string) => void;
}

export function SignInModal({
  pendingVideo,
  showBrowserLink,
  standaloneUrl,
  authError,
  authNotice,
  authSubmitting,
  onClose,
  onGoogleSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onForgotPassword,
}: SignInModalProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'signin') {
      onEmailSignIn(email.trim(), password);
    } else {
      onEmailSignUp(email.trim(), password);
    }
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        background: 'rgba(2, 3, 5, 0.85)',
        backdropFilter: 'blur(14px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.25rem',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '440px',
          background: 'linear-gradient(180deg, #111520 0%, #090b10 100%)',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          borderRadius: '24px',
          padding: '2.2rem 2rem 2rem',
          position: 'relative',
          boxShadow: '0 32px 90px rgba(0, 0, 0, 0.85)',
        }}
      >
        <button
          onClick={onClose}
          aria-label="Close"
          style={{
            position: 'absolute',
            top: '1.1rem',
            right: '1.1rem',
            background: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(255,255,255,0.1)',
            color: '#94a3b8',
            borderRadius: '10px',
            padding: '0.4rem',
            cursor: 'pointer',
            display: 'flex',
          }}
        >
          <X size={16} />
        </button>

        {/* Studio Logo */}
        <div style={{ textAlign: 'center', marginBottom: '1.35rem' }}>
          <img
            src="/logo.png"
            alt="PRAD Films"
            style={{
              height: '44px',
              width: 'auto',
              margin: '0 auto 0.75rem',
              display: 'block',
              mixBlendMode: 'lighten',
            }}
          />
          <p style={{ color: '#94a3b8', fontSize: '0.88rem' }}>
            {pendingVideo
              ? `Sign in to watch or download "${pendingVideo.title}"`
              : 'Sign in or create an account to stream on PRAD Films'}
          </p>
        </div>

        {/* Mode Switcher */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '0.35rem',
            padding: '0.3rem',
            borderRadius: '12px',
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid rgba(255,255,255,0.07)',
            marginBottom: '1.35rem',
          }}
        >
          <button
            type="button"
            onClick={() => setMode('signin')}
            style={{
              padding: '0.52rem',
              borderRadius: '9px',
              border: 'none',
              background: mode === 'signin' ? '#1e293b' : 'transparent',
              color: mode === 'signin' ? '#f8fafc' : '#94a3b8',
              fontWeight: 600,
              fontSize: '0.86rem',
              cursor: 'pointer',
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode('signup')}
            style={{
              padding: '0.52rem',
              borderRadius: '9px',
              border: 'none',
              background: mode === 'signup' ? '#1e293b' : 'transparent',
              color: mode === 'signup' ? '#f8fafc' : '#94a3b8',
              fontWeight: 600,
              fontSize: '0.86rem',
              cursor: 'pointer',
            }}
          >
            Create Account
          </button>
        </div>

        {/* Email & Password Form */}
        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '0.9rem' }}>
          <div>
            <label style={fieldLabel}>Email Address</label>
            <div style={{ position: 'relative' }}>
              <Mail
                size={15}
                color="#64748b"
                style={{
                  position: 'absolute',
                  left: '0.9rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                }}
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="pf-input"
                style={{ paddingLeft: '2.5rem' }}
              />
            </div>
          </div>

          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '0.35rem',
              }}
            >
              <label style={{ ...fieldLabel, marginBottom: 0 }}>Password</label>
              {mode === 'signin' && (
                <button
                  type="button"
                  onClick={() => onForgotPassword(email.trim())}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#38bdf8',
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                  }}
                >
                  Forgot password?
                </button>
              )}
            </div>

            <div style={{ position: 'relative' }}>
              <Lock
                size={15}
                color="#64748b"
                style={{
                  position: 'absolute',
                  left: '0.9rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                }}
              />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter your password'}
                className="pf-input"
                style={{ paddingLeft: '2.5rem', paddingRight: '2.6rem' }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                style={{
                  position: 'absolute',
                  right: '0.75rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: '#64748b',
                  cursor: 'pointer',
                  display: 'flex',
                }}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={authSubmitting}
            className="pf-btn pf-btn-cyan"
            style={{ width: '100%', padding: '0.82rem 1.25rem', fontSize: '0.94rem', marginTop: '0.15rem' }}
          >
            {authSubmitting
              ? 'Please wait...'
              : mode === 'signin'
              ? 'Sign In with Email'
              : 'Create Account'}
          </button>
        </form>

        {/* Divider */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            margin: '1.25rem 0',
            color: '#64748b',
            fontSize: '0.78rem',
          }}
        >
          <div style={{ flex: 1, height: '1px', background: 'rgba(255,255,255,0.08)' }} />
          <span>OR</span>
          <div style={{ flex: 1, height: '1px', background: 'rgba(255,255,255,0.08)' }} />
        </div>

        {/* Google Sign-In */}
        <button
          type="button"
          disabled={authSubmitting}
          onClick={onGoogleSignIn}
          className="pf-btn pf-btn-glass"
          style={{ width: '100%', padding: '0.78rem 1.25rem', fontSize: '0.92rem' }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M12 5c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.49 14.97 0 12 0 7.39 0 3.41 2.69 1.48 6.6l3.66 2.84C6.01 6.86 8.77 5 12 5z"
            />
            <path
              fill="#4285F4"
              d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.71 2.88c2.17-2 3.71-4.94 3.71-8.7z"
            />
            <path
              fill="#FBBC05"
              d="M5.14 14.56A7.01 7.01 0 0 1 4.77 12c0-.89.16-1.75.37-2.56L1.48 6.6A11.97 11.97 0 0 0 0 12c0 1.94.46 3.77 1.48 5.4l3.66-2.84z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.71-2.88c-1.08.72-2.45 1.16-4.22 1.16-3.23 0-5.99-1.86-6.86-4.44L1.48 17.4C3.41 21.31 7.39 24 12 24z"
            />
          </svg>
          Continue with Google
        </button>

        {showBrowserLink && (
          <div style={{ marginTop: '0.9rem', textAlign: 'center' }}>
            <a
              href={standaloneUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                color: '#fde68a',
                fontSize: '0.84rem',
                textDecoration: 'underline',
              }}
            >
              Open in Browser to Sign In
            </a>
          </div>
        )}

        {authNotice && (
          <p
            style={{
              marginTop: '0.95rem',
              color: '#7dd3fc',
              fontSize: '0.84rem',
              textAlign: 'center',
            }}
          >
            {authNotice}
          </p>
        )}

        {authError && (
          <p
            role="alert"
            style={{
              marginTop: '0.95rem',
              color: '#fde68a',
              fontSize: '0.84rem',
              textAlign: 'center',
              wordBreak: 'break-word',
            }}
          >
            {authError}
          </p>
        )}
      </div>
    </div>
  );
}

const fieldLabel: React.CSSProperties = {
  display: 'block',
  fontSize: '0.8rem',
  fontWeight: 600,
  color: '#cbd5e1',
  marginBottom: '0.35rem',
};
