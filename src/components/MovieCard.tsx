import React from 'react';
import { Globe, Pencil, Play, Sparkles, Trash2 } from 'lucide-react';
import { VideoItem } from '../types';
import { resolveThumbnail } from '../utils/media';

interface MovieCardProps {
  video: VideoItem;
  isFeatured?: boolean;
  isSignedIn: boolean;
  isAdmin: boolean;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function MovieCard({
  video,
  isFeatured = false,
  isSignedIn,
  isAdmin,
  onOpen,
  onEdit,
  onDelete,
}: MovieCardProps) {
  const thumb = resolveThumbnail(video);

  return (
    <section
      className="pf-spotlight"
      style={{
        minHeight: isFeatured ? '410px' : '320px',
        marginBottom: 0,
        cursor: 'pointer',
      }}
      onClick={onOpen}
    >
      {isAdmin && (
        <div className="pf-admin-actions" onClick={(e) => e.stopPropagation()}>
          <button onClick={onEdit} title="Edit" className="pf-icon-pill">
            <Pencil size={13} />
          </button>
          <button
            onClick={onDelete}
            title="Delete"
            className="pf-icon-pill"
            style={{ color: '#fde68a' }}
          >
            <Trash2 size={13} />
          </button>
        </div>
      )}

      {thumb && (
        <img src={thumb} alt={video.title} className="pf-spotlight-img" loading="lazy" />
      )}
      <div className="pf-spotlight-grad" />

      <div className="pf-spotlight-body">
        <div
          style={{
            display: 'flex',
            gap: '0.6rem',
            flexWrap: 'wrap',
            marginBottom: '0.95rem',
          }}
        >
          {isFeatured && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.32rem 0.85rem',
                borderRadius: '999px',
                background: 'rgba(245,158,11,0.16)',
                border: '1px solid rgba(245,158,11,0.4)',
                color: '#fde68a',
                fontSize: '0.74rem',
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
              }}
            >
              <Sparkles size={12} />
              Featured Release
            </span>
          )}

          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.32rem 0.85rem',
              borderRadius: '999px',
              background: 'rgba(56,189,248,0.14)',
              border: '1px solid rgba(56,189,248,0.36)',
              color: '#7dd3fc',
              fontSize: '0.74rem',
              fontWeight: 700,
            }}
          >
            <Globe size={12} />
            {video.language || 'Hindi • Dual Audio'}
          </span>
        </div>

        <h2
          style={{
            fontSize: isFeatured
              ? 'clamp(2rem, 4.5vw, 3.35rem)'
              : 'clamp(1.6rem, 3.5vw, 2.5rem)',
            fontWeight: 800,
            letterSpacing: '-0.02em',
            lineHeight: 1.08,
            marginBottom: '0.9rem',
          }}
        >
          {video.title}
        </h2>

        <p
          style={{
            color: '#cbd5e1',
            fontSize: '1.02rem',
            marginBottom: '1.7rem',
            display: '-webkit-box',
            WebkitLineClamp: 3,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {video.description}
        </p>

        <button
          onClick={(e) => {
            e.stopPropagation();
            onOpen();
          }}
          className="pf-btn pf-btn-cyan"
          style={{ padding: '0.85rem 1.65rem', fontSize: '0.96rem' }}
        >
          <Play size={16} fill="#fff" />
          {isSignedIn ? 'View Details & Watch' : 'Sign In to Watch'}
        </button>
      </div>
    </section>
  );
}
