import React from 'react';
import { Plus } from 'lucide-react';

const CATEGORIES = [
  'Action',
  'Drama',
  'Sci-Fi',
  'Comedy',
  'Thriller',
  'Short Film',
  'Other',
];

interface AdminStudioProps {
  editingId: string | null;
  title: string;
  language: string;
  category: string;
  videoUrl: string;
  thumbnailUrl: string;
  description: string;
  saving: boolean;
  formError: string | null;
  onTitleChange: (v: string) => void;
  onLanguageChange: (v: string) => void;
  onCategoryChange: (v: string) => void;
  onVideoUrlChange: (v: string) => void;
  onThumbnailUrlChange: (v: string) => void;
  onDescriptionChange: (v: string) => void;
  onCancelEdit: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function AdminStudio({
  editingId,
  title,
  language,
  category,
  videoUrl,
  thumbnailUrl,
  description,
  saving,
  formError,
  onTitleChange,
  onLanguageChange,
  onCategoryChange,
  onVideoUrlChange,
  onThumbnailUrlChange,
  onDescriptionChange,
  onCancelEdit,
  onSubmit,
}: AdminStudioProps) {
  return (
    <section
      style={{
        background: 'linear-gradient(180deg, #121622 0%, #0b0d14 100%)',
        border: '1px solid rgba(245,158,11,0.32)',
        borderRadius: '22px',
        padding: '2rem',
        marginBottom: '2.5rem',
        boxShadow: '0 24px 60px rgba(0,0,0,0.55)',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '1.5rem',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <h2 style={{ fontSize: '1.35rem', fontWeight: 700 }}>
            {editingId ? 'Edit Release' : 'Publish New Release'}
          </h2>
          <p style={{ fontSize: '0.88rem', color: '#94a3b8' }}>
            Add a video URL, poster thumbnail, available languages, and description.
          </p>
        </div>
        {editingId && (
          <button onClick={onCancelEdit} className="pf-btn pf-btn-glass">
            Cancel Edit
          </button>
        )}
      </div>

      <form
        onSubmit={onSubmit}
        style={{ display: 'grid', gap: '1.1rem', maxWidth: '840px' }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '1rem',
          }}
        >
          <div>
            <label style={labelStyle}>Title *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              maxLength={120}
              placeholder="Movie or video title"
              required
              className="pf-input"
            />
          </div>

          <div>
            <label style={labelStyle}>Available Languages *</label>
            <input
              type="text"
              value={language}
              onChange={(e) => onLanguageChange(e.target.value)}
              maxLength={80}
              placeholder="e.g. Hindi, English, Dual Audio"
              required
              className="pf-input"
            />
          </div>

          <div>
            <label style={labelStyle}>Genre</label>
            <select
              value={category}
              onChange={(e) => onCategoryChange(e.target.value)}
              className="pf-input"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label style={labelStyle}>
            Video URL * (Stream link, embed URL, YouTube, Vimeo, or MP4)
          </label>
          <input
            type="url"
            value={videoUrl}
            onChange={(e) => onVideoUrlChange(e.target.value)}
            maxLength={1000}
            placeholder="https://..."
            required
            className="pf-input"
          />
        </div>

        <div>
          <label style={labelStyle}>
            Thumbnail / Poster URL (optional — auto-detected for YouTube)
          </label>
          <input
            type="url"
            value={thumbnailUrl}
            onChange={(e) => onThumbnailUrlChange(e.target.value)}
            maxLength={1000}
            placeholder="https://.../poster.jpg"
            className="pf-input"
          />
        </div>

        <div>
          <label style={labelStyle}>Description / Synopsis *</label>
          <textarea
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
            maxLength={2000}
            rows={3}
            placeholder="Write a compelling description for viewers..."
            required
            className="pf-input"
            style={{ resize: 'vertical' }}
          />
        </div>

        {formError && (
          <p role="alert" style={{ color: '#fde68a', fontSize: '0.88rem' }}>
            {formError}
          </p>
        )}

        <div>
          <button type="submit" disabled={saving} className="pf-btn pf-btn-cyan">
            <Plus size={16} />
            {saving
              ? 'Publishing...'
              : editingId
              ? 'Save Changes'
              : 'Publish to PRAD Films'}
          </button>
        </div>
      </form>
    </section>
  );
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '0.84rem',
  color: '#94a3b8',
  marginBottom: '0.35rem',
  fontWeight: 500,
};
