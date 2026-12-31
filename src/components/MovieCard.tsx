import React from 'react';
import { Film, Globe, Pencil, Trash2 } from 'lucide-react';
import { VideoItem } from '../types';
import { resolveThumbnail } from '../utils/media';

interface MovieCardProps {
  video: VideoItem;
  isAdmin: boolean;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function MovieCard({
  video,
  isAdmin,
  onOpen,
  onEdit,
  onDelete,
}: MovieCardProps) {
  const thumb = resolveThumbnail(video);

  return (
    <article className="pf-poster-card" onClick={onOpen}>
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

      <div className="pf-poster-media">
        {thumb ? (
          <img src={thumb} alt={video.title} loading="lazy" />
        ) : (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'linear-gradient(135deg, #161b29, #090c12)',
            }}
          >
            <Film size={34} color="#475569" />
          </div>
        )}
        <div className="pf-poster-scrim" />

        <span
          style={{
            position: 'absolute',
            bottom: '0.6rem',
            left: '0.65rem',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.3rem',
            padding: '0.22rem 0.58rem',
            borderRadius: '6px',
            background: 'rgba(4, 5, 7, 0.82)',
            backdropFilter: 'blur(8px)',
            border: '1px solid rgba(56, 189, 248, 0.32)',
            fontSize: '0.68rem',
            fontWeight: 600,
            color: '#7dd3fc',
          }}
        >
          <Globe size={10} />
          {video.language || 'Hindi • Dual Audio'}
        </span>
      </div>

      <div className="pf-poster-info">
        <h3
          style={{
            fontSize: '1.02rem',
            fontWeight: 700,
            color: '#f8fafc',
            marginBottom: '0.25rem',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {video.title}
        </h3>
        <p
          style={{
            fontSize: '0.8rem',
            color: '#94a3b8',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            minHeight: '2.4em',
          }}
        >
          {video.description}
        </p>
      </div>
    </article>
  );
}
