import React from 'react';
import { Lock, X } from 'lucide-react';
import { VideoItem } from '../types';

interface SignInModalProps {
  pendingVideo: VideoItem | null;
  showBrowserLink: boolean;
  standaloneUrl: string;
  authError: string | null;
  onClose: () => void;
  onSignIn: () => void;
}

export function SignInModal({
  pendingVideo,
  showBrowserLink,
  standaloneUrl,
  authError,
  onClose,
  onSignIn,
}: SignInModalProps) {
  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        background: 'rgba(0,0,0,0.82)',
        backdropFilter: 'blur(10px)',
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
          maxWidth: '430px',
          background: '#0f1219',
          border: '1px solid rgba(56,189,248,0.32)',
          borderRadius: '22px',
          padding: '2.25rem 2rem',
          textAlign: 'center',
          position: 'relative',
          boxShadow: '0 28px 80px rgba(0,0,0,0.78)',
        }}
      >
        <button
          onClick={onClose}
          aria-label="Close"
          style={{
            position: 'absolute',
            top: '1rem',
            right: '1rem',
            background: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(255,255,255,0.1)',
            color: '#94a3b8',
            borderRadius: '8px',
            padding: '0.35rem',
            cursor: 'pointer',
          }}
        >
          <X size={16} />
        </button>

        <div
          style={{
            width: '52px',
            height: '52px',
            margin: '0 auto 1rem',
            borderRadius: '14px',
            background: 'rgba(56,189,248,0.14)',
            border: '1px solid rgba(56,189,248,0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Lock size={22} color="#38bdf8" />
        </div>

        <h2 style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: '0.5rem' }}>
          Sign In to Watch
        </h2>
        <p style={{ color: '#94a3b8', fontSize: '0.92rem', marginBottom: '1.5rem' }}>
          {pendingVideo
            ? `Please sign in first to watch or download "${pendingVideo.title}".`
            : 'Please sign in with Google to access videos on PRAD Films.'}
        </p>

        <button
          onClick={onSignIn}
          className="pf-btn pf-btn-cyan"
          style={{ width: '100%', padding: '0.85rem 1.25rem', fontSize: '0.96rem' }}
        >
          Sign in with Google
        </button>

        {showBrowserLink && (
          <div style={{ marginTop: '1rem' }}>
            <a
              href={standaloneUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                color: '#fde68a',
                fontSize: '0.86rem',
                textDecoration: 'underline',
              }}
            >
              Open in Browser to Sign In
            </a>
          </div>
        )}

        {authError && (
          <p
            role="alert"
            style={{
              marginTop: '1rem',
              color: '#fde68a',
              fontSize: '0.84rem',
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
