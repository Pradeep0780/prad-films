import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  Download,
  ExternalLink,
  Film,
  Globe,
  MonitorPlay,
  Pencil,
  Play,
  Trash2,
} from 'lucide-react';
import { VideoItem } from '../types';
import {
  getVimeoId,
  getYouTubeId,
  isDirectVideoUrl,
  resolveThumbnail,
} from '../utils/media';
import { MovieCard } from './MovieCard';

interface MovieDetailProps {
  video: VideoItem;
  relatedVideos: VideoItem[];
  isAdmin: boolean;
  onBack: () => void;
  onSelectVideo: (video: VideoItem) => void;
  onEdit: (video: VideoItem) => void;
  onDelete: (id: string) => void;
}

export function MovieDetail({
  video,
  relatedVideos,
  isAdmin,
  onBack,
  onSelectVideo,
  onEdit,
  onDelete,
}: MovieDetailProps) {
  const [playerReady, setPlayerReady] = useState(false);
  const [playerMode, setPlayerMode] = useState<'auto' | 'iframe' | 'video'>('auto');
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const playerRef = useRef<HTMLDivElement | null>(null);

  const thumb = resolveThumbnail(video);
  const ytId = getYouTubeId(video.videoUrl);
  const vimeoId = getVimeoId(video.videoUrl);
  const currentlyVideo =
    playerMode === 'video' ||
    (playerMode === 'auto' && !ytId && !vimeoId && isDirectVideoUrl(video.videoUrl));

  const scrollToPlayer = () => {
    playerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleDownload = async () => {
    setDownloadError(null);
    setDownloading(true);
    try {
      const params = new URLSearchParams({
        url: video.videoUrl,
        title: video.title,
      });
      const probeRes = await fetch(`/api/download?probe=1&${params.toString()}`);
      if (!probeRes.ok) {
        const data = await probeRes.json().catch(() => ({}));
        throw new Error(
          data.error || 'This video link cannot be downloaded directly.'
        );
      }

      const link = document.createElement('a');
      link.href = `/api/download?${params.toString()}`;
      link.download = `${video.title}.mp4`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      setDownloadError(
        err instanceof Error ? err.message : 'Unable to download this video.'
      );
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '1.35rem',
          flexWrap: 'wrap',
          gap: '0.75rem',
        }}
      >
        <button onClick={onBack} className="pf-btn pf-btn-glass">
          <ArrowLeft size={16} />
          Back to PRAD Films
        </button>

        {isAdmin && (
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button onClick={() => onEdit(video)} className="pf-btn pf-btn-glass">
              <Pencil size={15} />
              Edit
            </button>
            <button
              onClick={() => onDelete(video.id)}
              className="pf-btn pf-btn-glass"
              style={{ color: '#fde68a' }}
            >
              <Trash2 size={15} />
              Delete
            </button>
          </div>
        )}
      </div>

      {/* Top Hero Banner */}
      <section className="pf-detail-banner">
        {thumb && (
          <img
            src={thumb}
            alt=""
            className="pf-spotlight-img"
            style={{ filter: 'blur(2px) brightness(0.65) saturate(1.1)' }}
          />
        )}
        <div className="pf-detail-grad" />

        <div className="pf-detail-grid" style={{ textShadow: '0 2px 16px rgba(0, 0, 0, 0.85)' }}>
          <div
            style={{
              aspectRatio: '16 / 10',
              borderRadius: '16px',
              overflow: 'hidden',
              border: '1px solid rgba(255,255,255,0.16)',
              background: '#0c0f17',
              boxShadow: '0 24px 60px rgba(0,0,0,0.65)',
            }}
          >
            {thumb ? (
              <img
                src={thumb}
                alt={video.title}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              <div
                style={{
                  width: '100%',
                  height: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Film size={44} color="#64748b" />
              </div>
            )}
          </div>

          <div>
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '0.95rem' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.32rem 0.8rem',
                  borderRadius: '999px',
                  background: 'rgba(56,189,248,0.14)',
                  border: '1px solid rgba(56,189,248,0.38)',
                  color: '#7dd3fc',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                }}
              >
                <Globe size={12} />
                {video.language || 'Hindi • Dual Audio'}
              </span>

              {video.category && (
                <span
                  style={{
                    padding: '0.32rem 0.8rem',
                    borderRadius: '999px',
                    background: 'rgba(245,158,11,0.14)',
                    border: '1px solid rgba(245,158,11,0.36)',
                    color: '#fde68a',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                  }}
                >
                  {video.category}
                </span>
              )}
            </div>

            <h1
              style={{
                fontSize: 'clamp(1.9rem, 4vw, 3.1rem)',
                fontWeight: 800,
                letterSpacing: '-0.02em',
                lineHeight: 1.12,
                marginBottom: '1rem',
              }}
            >
              {video.title}
            </h1>

            <p
              style={{
                color: '#cbd5e1',
                fontSize: '1.02rem',
                lineHeight: 1.7,
                maxWidth: '700px',
                marginBottom: '1.85rem',
              }}
            >
              {video.description}
            </p>

            <div style={{ display: 'flex', gap: '0.9rem', flexWrap: 'wrap' }}>
              <button
                onClick={scrollToPlayer}
                className="pf-btn pf-btn-cyan"
                style={{ padding: '0.85rem 1.55rem', fontSize: '0.95rem' }}
              >
                <ArrowDown size={17} />
                Watch &amp; Stream Below
              </button>

              {video.downloadUrl?.trim() ? (
                <a
                  href={video.downloadUrl.trim()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pf-btn pf-btn-gold"
                  style={{ padding: '0.85rem 1.45rem', fontSize: '0.95rem' }}
                >
                  <Download size={17} />
                  Download Video
                </a>
              ) : (
                <button
                  type="button"
                  disabled={downloading}
                  onClick={handleDownload}
                  className="pf-btn pf-btn-gold"
                  style={{ padding: '0.85rem 1.45rem', fontSize: '0.95rem' }}
                >
                  <Download size={17} />
                  {downloading ? 'Preparing...' : 'Download Video'}
                </button>
              )}
            </div>

            {downloadError && (
              <p
                role="alert"
                style={{
                  marginTop: '0.85rem',
                  color: '#fde68a',
                  fontSize: '0.86rem',
                }}
              >
                {downloadError}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Scroll-Down Cinema Theater */}
      <section
        ref={playerRef}
        id="player-section"
        style={{ marginBottom: '3.25rem', scrollMarginTop: '92px' }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '1rem',
            flexWrap: 'wrap',
            gap: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <MonitorPlay size={20} color="#38bdf8" />
            <h2 style={{ fontSize: '1.3rem', fontWeight: 700 }}>Watch Online</h2>
          </div>

          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            {playerReady && (
              <button
                onClick={() => setPlayerMode(currentlyVideo ? 'iframe' : 'video')}
                className="pf-btn pf-btn-glass"
                style={{ fontSize: '0.82rem', padding: '0.45rem 0.9rem' }}
              >
                {currentlyVideo ? 'Switch to Embed Player' : 'Switch to Direct Video'}
              </button>
            )}

            {video.downloadUrl?.trim() ? (
              <a
                href={video.downloadUrl.trim()}
                target="_blank"
                rel="noopener noreferrer"
                className="pf-btn pf-btn-gold"
                style={{ fontSize: '0.82rem', padding: '0.45rem 0.9rem' }}
              >
                <Download size={14} />
                Download
              </a>
            ) : (
              <button
                type="button"
                disabled={downloading}
                onClick={handleDownload}
                className="pf-btn pf-btn-gold"
                style={{ fontSize: '0.82rem', padding: '0.45rem 0.9rem' }}
              >
                <Download size={14} />
                {downloading ? 'Preparing...' : 'Download'}
              </button>
            )}

            <a
              href={video.videoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="pf-btn pf-btn-glass"
              style={{ fontSize: '0.82rem', padding: '0.45rem 0.9rem' }}
            >
              Open Link
              <ExternalLink size={13} />
            </a>
          </div>
        </div>

        <div className="pf-theater-shell">
          <div style={{ aspectRatio: '16 / 9', position: 'relative' }}>
            {!playerReady ? (
              <div
                onClick={() => setPlayerReady(true)}
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  background:
                    'radial-gradient(circle at center, rgba(56,189,248,0.16), rgba(2,3,5,0.96) 65%)',
                  padding: '1.5rem',
                  textAlign: 'center',
                }}
              >
                <div
                  style={{
                    width: '78px',
                    height: '78px',
                    borderRadius: '999px',
                    background: 'linear-gradient(135deg, #0ea5e9, #0284c7)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 14px 40px rgba(56,189,248,0.45)',
                    marginBottom: '1.1rem',
                  }}
                >
                  <Play size={32} fill="#fff" color="#fff" style={{ marginLeft: '3px' }} />
                </div>
                <p style={{ fontSize: '1.18rem', fontWeight: 700, marginBottom: '0.3rem' }}>
                  Start Watching {video.title}
                </p>
                <p style={{ fontSize: '0.88rem', color: '#94a3b8' }}>
                  Click to load the stream or use the Download button above
                </p>
              </div>
            ) : ytId && playerMode !== 'video' ? (
              <iframe
                src={`https://www.youtube.com/embed/${ytId}?autoplay=1`}
                title={video.title}
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
                style={{ width: '100%', height: '100%', border: 'none' }}
              />
            ) : vimeoId && playerMode !== 'video' ? (
              <iframe
                src={`https://player.vimeo.com/video/${vimeoId}?autoplay=1`}
                title={video.title}
                allow="autoplay; fullscreen; picture-in-picture"
                allowFullScreen
                style={{ width: '100%', height: '100%', border: 'none' }}
              />
            ) : currentlyVideo ? (
              <video
                key={video.videoUrl}
                src={video.videoUrl}
                controls
                autoPlay
                playsInline
                style={{ width: '100%', height: '100%' }}
              />
            ) : (
              <iframe
                key={video.videoUrl}
                src={video.videoUrl}
                title={video.title}
                allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                allowFullScreen
                referrerPolicy="no-referrer"
                style={{ width: '100%', height: '100%', border: 'none' }}
              />
            )}
          </div>
        </div>
      </section>

      {/* More on PRAD Films */}
      {relatedVideos.length > 0 && (
        <section>
          <h2 style={{ fontSize: '1.3rem', fontWeight: 700, marginBottom: '1.2rem' }}>
            More on PRAD Films
          </h2>
          <div style={{ display: 'grid', gap: '1.5rem' }}>
            {relatedVideos.map((item) => (
              <MovieCard
                key={item.id}
                video={item}
                isSignedIn={true}
                isAdmin={isAdmin}
                onOpen={() => {
                  setPlayerReady(false);
                  setPlayerMode('auto');
                  onSelectVideo(item);
                }}
                onEdit={() => onEdit(item)}
                onDelete={() => onDelete(item.id)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
