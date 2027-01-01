import React, { useRef, useState } from 'react';
import { ImagePlus, Plus, X } from 'lucide-react';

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
  downloadUrl: string;
  thumbnailUrl: string;
  description: string;
  saving: boolean;
  formError: string | null;
  onTitleChange: (v: string) => void;
  onLanguageChange: (v: string) => void;
  onCategoryChange: (v: string) => void;
  onVideoUrlChange: (v: string) => void;
  onDownloadUrlChange: (v: string) => void;
  onThumbnailUrlChange: (v: string) => void;
  onDescriptionChange: (v: string) => void;
  onCancelEdit: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxWidth = 720;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas not supported.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        let quality = 0.78;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > 280000 && quality > 0.35) {
          quality -= 0.1;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        if (dataUrl.length > 280000) {
          reject(new Error('Image is too large even after compression. Try a smaller image.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function AdminStudio({
  editingId,
  title,
  language,
  category,
  videoUrl,
  downloadUrl,
  thumbnailUrl,
  description,
  saving,
  formError,
  onTitleChange,
  onLanguageChange,
  onCategoryChange,
  onVideoUrlChange,
  onDownloadUrlChange,
  onThumbnailUrlChange,
  onDescriptionChange,
  onCancelEdit,
  onSubmit,
}: AdminStudioProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploadingImage(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      onThumbnailUrlChange(dataUrl);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Unable to process image.'
      );
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const isDataUrl = thumbnailUrl.startsWith('data:image/');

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
            Add a video URL, upload or link a thumbnail photo, set languages, and write a synopsis.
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
            Download Link (optional — Download button redirects users here)
          </label>
          <input
            type="url"
            value={downloadUrl}
            onChange={(e) => onDownloadUrlChange(e.target.value)}
            maxLength={1000}
            placeholder="https://... (leave blank to auto-download from Video URL)"
            className="pf-input"
          />
        </div>

        {/* Thumbnail: Upload Photo OR Paste URL */}
        <div>
          <label style={labelStyle}>
            Movie Thumbnail / Poster (Upload photo or paste URL)
          </label>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFilePick}
              style={{ display: 'none' }}
            />
            <button
              type="button"
              disabled={uploadingImage}
              onClick={() => fileInputRef.current?.click()}
              className="pf-btn pf-btn-gold"
              style={{ whiteSpace: 'nowrap' }}
            >
              <ImagePlus size={16} />
              {uploadingImage ? 'Processing...' : 'Upload Photo'}
            </button>

            <input
              type="text"
              value={isDataUrl ? '' : thumbnailUrl}
              onChange={(e) => onThumbnailUrlChange(e.target.value)}
              maxLength={1000}
              placeholder={
                isDataUrl
                  ? 'Uploaded photo ready (or paste a URL to replace)'
                  : 'Or paste image URL (https://.../poster.jpg)'
              }
              className="pf-input"
              style={{ flex: '1 1 260px' }}
            />
          </div>

          {uploadError && (
            <p role="alert" style={{ color: '#fde68a', fontSize: '0.84rem', marginTop: '0.45rem' }}>
              {uploadError}
            </p>
          )}

          {thumbnailUrl && (
            <div
              style={{
                marginTop: '0.85rem',
                position: 'relative',
                width: '240px',
                aspectRatio: '16 / 10',
                borderRadius: '12px',
                overflow: 'hidden',
                border: '1px solid rgba(255,255,255,0.14)',
                background: '#090b10',
              }}
            >
              <img
                src={thumbnailUrl}
                alt="Thumbnail preview"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
              <button
                type="button"
                onClick={() => onThumbnailUrlChange('')}
                title="Remove thumbnail"
                style={{
                  position: 'absolute',
                  top: '0.4rem',
                  right: '0.4rem',
                  background: 'rgba(4,5,7,0.85)',
                  border: '1px solid rgba(255,255,255,0.2)',
                  color: '#f8fafc',
                  borderRadius: '999px',
                  width: '24px',
                  height: '24px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <X size={13} />
              </button>
            </div>
          )}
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
          <button type="submit" disabled={saving || uploadingImage} className="pf-btn pf-btn-cyan">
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
