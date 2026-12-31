import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  GoogleAuthProvider,
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  Unsubscribe,
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
} from 'firebase/firestore';
import {
  ArrowDown,
  ArrowLeft,
  Download,
  ExternalLink,
  Film,
  Globe,
  Lock,
  LogIn,
  LogOut,
  MonitorPlay,
  Pencil,
  Play,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { OperationType, auth, db, handleFirestoreError } from './firebase';

const ADMIN_EMAIL = 'pradeepkumarkumar0780@gmail.com';
const CATEGORIES = [
  'Action',
  'Drama',
  'Sci-Fi',
  'Comedy',
  'Thriller',
  'Short Film',
  'Other',
];

interface VideoItem {
  id: string;
  title: string;
  description: string;
  thumbnailUrl?: string;
  videoUrl: string;
  language?: string;
  category?: string;
  createdBy: string;
  createdAt: number;
}

function getYouTubeId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('youtu.be')) {
      return parsed.pathname.slice(1).split('/')[0] || null;
    }
    if (parsed.hostname.includes('youtube.com')) {
      if (parsed.pathname.startsWith('/embed/')) {
        return parsed.pathname.split('/embed/')[1]?.split('/')[0] || null;
      }
      if (parsed.pathname.startsWith('/shorts/')) {
        return parsed.pathname.split('/shorts/')[1]?.split('/')[0] || null;
      }
      return parsed.searchParams.get('v');
    }
  } catch {
    return null;
  }
  return null;
}

function getVimeoId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('vimeo.com')) {
      const parts = parsed.pathname.split('/').filter(Boolean);
      const last = parts[parts.length - 1];
      return last && /^\d+$/.test(last) ? last : null;
    }
  } catch {
    return null;
  }
  return null;
}

function isDirectVideoUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return /\.(mp4|webm|ogg|mov|m4v)$/i.test(parsed.pathname);
  } catch {
    return false;
  }
}

function resolveThumbnail(
  video: Pick<VideoItem, 'thumbnailUrl' | 'videoUrl'>
): string | null {
  if (video.thumbnailUrl && video.thumbnailUrl.trim()) {
    return video.thumbnailUrl.trim();
  }
  const ytId = getYouTubeId(video.videoUrl);
  if (ytId) {
    return `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
  }
  return null;
}

function PradFilmsLogo() {
  return (
    <div className="pf-logo-badge">
      <svg
        width="32"
        height="32"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="pfGrad" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="32" height="32" rx="9" fill="#0B0C10" stroke="url(#pfGrad)" strokeWidth="2" />
        <path d="M14 11.5L25 18L14 24.5V11.5Z" fill="url(#pfGrad)" />
        <circle cx="8" cy="10" r="1.3" fill="#F59E0B" />
        <circle cx="8" cy="18" r="1.3" fill="#38BDF8" />
        <circle cx="8" cy="26" r="1.3" fill="#F59E0B" />
      </svg>
      <div className="pf-logo-wordmark">
        <span className="pf-logo-title">PRAD Films</span>
        <span className="pf-logo-sub">Cinema &amp; Streams</span>
      </div>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [showBrowserLink, setShowBrowserLink] = useState(false);

  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [videosLoading, setVideosLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Detail page state (requires sign-in to open)
  const [selectedVideo, setSelectedVideo] = useState<VideoItem | null>(null);
  const [pendingVideo, setPendingVideo] = useState<VideoItem | null>(null);
  const [showSignInModal, setShowSignInModal] = useState(false);
  const [playerReady, setPlayerReady] = useState(false);
  const [playerMode, setPlayerMode] = useState<'auto' | 'iframe' | 'video'>('auto');
  const playerSectionRef = useRef<HTMLDivElement | null>(null);

  const [showAdminPanel, setShowAdminPanel] = useState(false);

  // Admin form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [description, setDescription] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [language, setLanguage] = useState('Hindi • Dual Audio');
  const [category, setCategory] = useState('Action');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const standaloneUrl = useMemo(() => {
    const url = new URL(window.location.href);
    if (url.hostname === '127.0.0.1') {
      url.hostname = 'localhost';
    }
    return url.toString();
  }, []);

  useEffect(() => {
    const current = new URL(window.location.href);
    if (current.hostname === '127.0.0.1') {
      current.hostname = 'localhost';
      window.location.replace(current.toString());
      return;
    }

    const unsubAuth = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthLoading(false);
      if (!u) {
        setShowAdminPanel(false);
        setSelectedVideo(null);
      } else {
        setShowSignInModal(false);
      }
    });

    // Publicly browsable catalog so visitors can see available titles & languages
    const q = query(collection(db, 'videos'), orderBy('createdAt', 'desc'));
    const unsubVideos: Unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: VideoItem[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<VideoItem, 'id'>),
        }));
        setVideos(list);
        setVideosLoading(false);
      },
      (err) => {
        setVideosLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'videos');
      }
    );

    return () => {
      unsubAuth();
      unsubVideos();
    };
  }, []);

  // If user just signed in after clicking a movie, open it automatically
  useEffect(() => {
    if (user && pendingVideo) {
      setSelectedVideo(pendingVideo);
      setPendingVideo(null);
      setPlayerReady(false);
      setPlayerMode('auto');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [user, pendingVideo]);

  const isAdmin =
    Boolean(user?.email) && user!.email!.toLowerCase() === ADMIN_EMAIL;

  const handleCardClick = (video: VideoItem) => {
    if (!user) {
      setPendingVideo(video);
      setAuthError(null);
      setShowSignInModal(true);
      return;
    }
    setSelectedVideo(video);
    setPlayerReady(false);
    setPlayerMode('auto');
    setShowAdminPanel(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToPlayer = () => {
    playerSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSignIn = async () => {
    setAuthError(null);
    setShowBrowserLink(false);

    const current = new URL(window.location.href);
    if (current.hostname === '127.0.0.1') {
      current.hostname = 'localhost';
      window.location.replace(current.toString());
      return;
    }

    if (window.self !== window.top) {
      setShowBrowserLink(true);
    }

    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain'
      ) {
        setShowBrowserLink(true);
      }
      setAuthError(
        err instanceof Error ? err.message : 'Unable to sign in right now.'
      );
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setThumbnailUrl('');
    setDescription('');
    setVideoUrl('');
    setLanguage('Hindi • Dual Audio');
    setCategory('Action');
    setFormError(null);
  };

  const startEdit = (video: VideoItem) => {
    setEditingId(video.id);
    setTitle(video.title);
    setThumbnailUrl(video.thumbnailUrl || '');
    setDescription(video.description);
    setVideoUrl(video.videoUrl);
    setLanguage(video.language || 'Hindi • Dual Audio');
    setCategory(video.category || 'Action');
    setFormError(null);
    setSelectedVideo(null);
    setShowAdminPanel(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;
    setFormError(null);

    const cleanTitle = title.trim();
    const cleanDesc = description.trim();
    const cleanVideoUrl = videoUrl.trim();
    const cleanThumb = thumbnailUrl.trim();
    const cleanLang = language.trim() || 'Hindi';

    if (!cleanTitle || !cleanDesc || !cleanVideoUrl) {
      setFormError('Title, description, and video URL are required.');
      return;
    }
    if (!/^https?:\/\/.+/i.test(cleanVideoUrl)) {
      setFormError('Video URL must start with http:// or https://');
      return;
    }
    if (cleanThumb && !/^https?:\/\/.+/i.test(cleanThumb)) {
      setFormError('Thumbnail URL must start with http:// or https://');
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        await updateDoc(doc(db, 'videos', editingId), {
          title: cleanTitle,
          description: cleanDesc,
          thumbnailUrl: cleanThumb,
          videoUrl: cleanVideoUrl,
          language: cleanLang,
          category,
        });
      } else {
        await addDoc(collection(db, 'videos'), {
          title: cleanTitle,
          description: cleanDesc,
          thumbnailUrl: cleanThumb,
          videoUrl: cleanVideoUrl,
          language: cleanLang,
          category,
          createdBy: user.uid,
          createdAt: Date.now(),
        });
      }
      resetForm();
      setShowAdminPanel(false);
    } catch (err) {
      handleFirestoreError(
        err,
        editingId ? OperationType.UPDATE : OperationType.CREATE,
        editingId ? `videos/${editingId}` : 'videos'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteVideo = async (id: string) => {
    if (!user || !isAdmin) return;
    try {
      await deleteDoc(doc(db, 'videos', id));
      if (selectedVideo?.id === id) setSelectedVideo(null);
      if (editingId === id) resetForm();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `videos/${id}`);
    }
  };

  // Search across title, description, and language (no category filter pills)
  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return videos;
    return videos.filter(
      (v) =>
        v.title.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q) ||
        (v.language || '').toLowerCase().includes(q)
    );
  }, [videos, searchQuery]);

  const relatedVideos = useMemo(() => {
    if (!selectedVideo) return [];
    return videos.filter((v) => v.id !== selectedVideo.id).slice(0, 8);
  }, [videos, selectedVideo]);

  return (
    <div style={{ minHeight: '100vh', background: '#050507', color: '#f5f7fa' }}>
      {/* Top Navbar */}
      <header className="pf-navbar">
        <div className="pf-navbar-inner">
          <button
            className="pf-logo-btn"
            onClick={() => {
              setSelectedVideo(null);
              setShowAdminPanel(false);
            }}
          >
            <PradFilmsLogo />
          </button>

          {/* Search Bar */}
          {!selectedVideo && (
            <div style={{ position: 'relative', flex: '1 1 280px', maxWidth: '460px' }}>
              <Search
                size={16}
                color="#687082"
                style={{
                  position: 'absolute',
                  left: '0.95rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                }}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search movies, languages, or titles..."
                className="pf-input"
                style={{ paddingLeft: '2.55rem', background: 'rgba(255,255,255,0.04)' }}
              />
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            {isAdmin && (
              <button
                onClick={() => {
                  setSelectedVideo(null);
                  setShowAdminPanel((prev) => !prev);
                }}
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
                    padding: '0.42rem 0.85rem',
                    borderRadius: '999px',
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(255,255,255,0.08)',
                    fontSize: '0.82rem',
                    color: '#a0a7b8',
                  }}
                >
                  {user.email}
                </div>
                <button onClick={() => signOut(auth)} className="pf-btn pf-btn-ghost">
                  <LogOut size={15} />
                  Sign Out
                </button>
              </>
            ) : (
              <button
                onClick={() => {
                  setPendingVideo(null);
                  setAuthError(null);
                  setShowSignInModal(true);
                }}
                className="pf-btn pf-btn-primary"
              >
                <LogIn size={15} />
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      <main style={{ maxWidth: '1380px', margin: '0 auto', padding: '1.75rem 1.5rem 4rem' }}>
        {/* Admin Studio Panel */}
        {isAdmin && showAdminPanel && (
          <section
            style={{
              background: 'linear-gradient(180deg, #12151f 0%, #0b0d14 100%)',
              border: '1px solid rgba(245,158,11,0.32)',
              borderRadius: '20px',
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
                <p style={{ fontSize: '0.88rem', color: '#a0a7b8' }}>
                  Add a video URL, poster thumbnail, available languages, and description.
                </p>
              </div>
              {editingId && (
                <button onClick={resetForm} className="pf-btn pf-btn-ghost">
                  Cancel Edit
                </button>
              )}
            </div>

            <form
              onSubmit={handleSaveVideo}
              style={{ display: 'grid', gap: '1.1rem', maxWidth: '820px' }}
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
                    onChange={(e) => setTitle(e.target.value)}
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
                    onChange={(e) => setLanguage(e.target.value)}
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
                    onChange={(e) => setCategory(e.target.value)}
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
                  onChange={(e) => setVideoUrl(e.target.value)}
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
                  onChange={(e) => setThumbnailUrl(e.target.value)}
                  maxLength={1000}
                  placeholder="https://.../poster.jpg"
                  className="pf-input"
                />
              </div>

              <div>
                <label style={labelStyle}>Description / Synopsis *</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={2000}
                  rows={3}
                  placeholder="Write a compelling description for viewers..."
                  required
                  className="pf-input"
                  style={{ resize: 'vertical' }}
                />
              </div>

              {formError && (
                <p role="alert" style={{ color: '#fcd34d', fontSize: '0.88rem' }}>
                  {formError}
                </p>
              )}

              <div>
                <button
                  type="submit"
                  disabled={saving}
                  className="pf-btn pf-btn-primary"
                >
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
        )}

        {/* MOVIE DETAIL VIEW (Signed-in users only, scroll down to watch & download) */}
        {selectedVideo && user ? (
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '1.25rem',
                flexWrap: 'wrap',
                gap: '0.75rem',
              }}
            >
              <button
                onClick={() => setSelectedVideo(null)}
                className="pf-btn pf-btn-ghost"
              >
                <ArrowLeft size={16} />
                Back to All Videos
              </button>

              {isAdmin && (
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button
                    onClick={() => startEdit(selectedVideo)}
                    className="pf-btn pf-btn-ghost"
                  >
                    <Pencil size={15} />
                    Edit
                  </button>
                  <button
                    onClick={() => handleDeleteVideo(selectedVideo.id)}
                    className="pf-btn pf-btn-ghost"
                    style={{ color: '#fcd34d' }}
                  >
                    <Trash2 size={15} />
                    Delete
                  </button>
                </div>
              )}
            </div>

            <section className="pf-detail-hero">
              {(() => {
                const thumb = resolveThumbnail(selectedVideo);
                return (
                  <>
                    {thumb && (
                      <img
                        src={thumb}
                        alt=""
                        className="pf-hero-bg"
                        style={{ filter: 'blur(16px) brightness(0.32)' }}
                      />
                    )}
                    <div className="pf-hero-overlay" />
                    <div className="pf-detail-layout">
                      <div
                        style={{
                          aspectRatio: '16 / 10',
                          borderRadius: '14px',
                          overflow: 'hidden',
                          border: '1px solid rgba(255,255,255,0.14)',
                          background: '#0c0e14',
                          boxShadow: '0 20px 50px rgba(0,0,0,0.6)',
                        }}
                      >
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={selectedVideo.title}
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
                            <Film size={44} color="#687082" />
                          </div>
                        )}
                      </div>

                      <div>
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.9rem' }}>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              padding: '0.3rem 0.75rem',
                              borderRadius: '999px',
                              background: 'rgba(56,189,248,0.15)',
                              border: '1px solid rgba(56,189,248,0.38)',
                              color: '#7dd3fc',
                              fontSize: '0.76rem',
                              fontWeight: 700,
                            }}
                          >
                            <Globe size={12} />
                            {selectedVideo.language || 'Hindi • Dual Audio'}
                          </span>
                        </div>

                        <h1
                          style={{
                            fontSize: 'clamp(1.85rem, 4vw, 3rem)',
                            fontWeight: 800,
                            letterSpacing: '-0.02em',
                            lineHeight: 1.12,
                            marginBottom: '1rem',
                          }}
                        >
                          {selectedVideo.title}
                        </h1>

                        <p
                          style={{
                            color: '#d4d8e2',
                            fontSize: '1.02rem',
                            lineHeight: 1.7,
                            maxWidth: '680px',
                            marginBottom: '1.75rem',
                          }}
                        >
                          {selectedVideo.description}
                        </p>

                        <div style={{ display: 'flex', gap: '0.85rem', flexWrap: 'wrap' }}>
                          <button
                            onClick={scrollToPlayer}
                            className="pf-btn pf-btn-primary"
                            style={{ padding: '0.8rem 1.5rem', fontSize: '0.95rem' }}
                          >
                            <ArrowDown size={17} />
                            Watch &amp; Stream Below
                          </button>

                          <a
                            href={selectedVideo.videoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            download
                            className="pf-btn pf-btn-gold"
                            style={{ padding: '0.8rem 1.4rem', fontSize: '0.95rem' }}
                          >
                            <Download size={17} />
                            Download Video
                          </a>
                        </div>
                      </div>
                    </div>
                  </>
                );
              })()}
            </section>

            {/* Scroll-Down Theater Player Section */}
            <section
              ref={playerSectionRef}
              id="player-section"
              style={{ marginBottom: '3rem', scrollMarginTop: '90px' }}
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
                  <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                    Watch Online
                  </h2>
                </div>

                <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                  {playerReady && (
                    <button
                      onClick={() =>
                        setPlayerMode((prev) => {
                          const currentlyVideo =
                            prev === 'video' ||
                            (prev === 'auto' &&
                              !getYouTubeId(selectedVideo.videoUrl) &&
                              !getVimeoId(selectedVideo.videoUrl) &&
                              isDirectVideoUrl(selectedVideo.videoUrl));
                          return currentlyVideo ? 'iframe' : 'video';
                        })
                      }
                      className="pf-btn pf-btn-ghost"
                      style={{ fontSize: '0.82rem', padding: '0.45rem 0.9rem' }}
                    >
                      {playerMode === 'video' ||
                      (playerMode === 'auto' &&
                        !getYouTubeId(selectedVideo.videoUrl) &&
                        !getVimeoId(selectedVideo.videoUrl) &&
                        isDirectVideoUrl(selectedVideo.videoUrl))
                        ? 'Switch to Embed Player'
                        : 'Switch to Direct Video'}
                    </button>
                  )}

                  <a
                    href={selectedVideo.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    download
                    className="pf-btn pf-btn-gold"
                    style={{ fontSize: '0.82rem', padding: '0.45rem 0.9rem' }}
                  >
                    <Download size={14} />
                    Download
                  </a>

                  <a
                    href={selectedVideo.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="pf-btn pf-btn-ghost"
                    style={{ fontSize: '0.82rem', padding: '0.45rem 0.9rem' }}
                  >
                    Open Link
                    <ExternalLink size={13} />
                  </a>
                </div>
              </div>

              <div className="pf-theater">
                <div style={{ aspectRatio: '16 / 9', position: 'relative', background: '#030305' }}>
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
                          'radial-gradient(circle at center, rgba(56,189,248,0.16), rgba(3,3,5,0.96) 65%)',
                        padding: '1.5rem',
                        textAlign: 'center',
                      }}
                    >
                      <div
                        style={{
                          width: '76px',
                          height: '76px',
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
                      <p style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '0.3rem' }}>
                        Start Watching {selectedVideo.title}
                      </p>
                      <p style={{ fontSize: '0.88rem', color: '#a0a7b8' }}>
                        Click to load the player or use the Download button above
                      </p>
                    </div>
                  ) : (
                    (() => {
                      const ytId = getYouTubeId(selectedVideo.videoUrl);
                      if (ytId && playerMode !== 'video') {
                        return (
                          <iframe
                            src={`https://www.youtube.com/embed/${ytId}?autoplay=1`}
                            title={selectedVideo.title}
                            allow="autoplay; encrypted-media; picture-in-picture"
                            allowFullScreen
                            style={{ width: '100%', height: '100%', border: 'none' }}
                          />
                        );
                      }
                      const vimeoId = getVimeoId(selectedVideo.videoUrl);
                      if (vimeoId && playerMode !== 'video') {
                        return (
                          <iframe
                            src={`https://player.vimeo.com/video/${vimeoId}?autoplay=1`}
                            title={selectedVideo.title}
                            allow="autoplay; fullscreen; picture-in-picture"
                            allowFullScreen
                            style={{ width: '100%', height: '100%', border: 'none' }}
                          />
                        );
                      }
                      const useVideoTag =
                        playerMode === 'video' ||
                        (playerMode === 'auto' && isDirectVideoUrl(selectedVideo.videoUrl));

                      if (useVideoTag) {
                        return (
                          <video
                            key={selectedVideo.videoUrl}
                            src={selectedVideo.videoUrl}
                            controls
                            autoPlay
                            playsInline
                            style={{ width: '100%', height: '100%' }}
                          />
                        );
                      }

                      return (
                        <iframe
                          key={selectedVideo.videoUrl}
                          src={selectedVideo.videoUrl}
                          title={selectedVideo.title}
                          allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                          allowFullScreen
                          referrerPolicy="no-referrer"
                          style={{ width: '100%', height: '100%', border: 'none' }}
                        />
                      );
                    })()
                  )}
                </div>
              </div>
            </section>

            {/* More on PRAD Films */}
            {relatedVideos.length > 0 && (
              <section>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '1.1rem' }}>
                  More on PRAD Films
                </h2>
                <div className="pf-grid">
                  {relatedVideos.map((video) => (
                    <MovieCard
                      key={video.id}
                      video={video}
                      isAdmin={isAdmin}
                      onOpen={() => handleCardClick(video)}
                      onEdit={() => startEdit(video)}
                      onDelete={() => handleDeleteVideo(video.id)}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>
        ) : (
          /* PUBLICLY BROWSABLE ALL-VIDEOS CATALOG (No category filter pills) */
          <>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '1.5rem',
                flexWrap: 'wrap',
                gap: '0.75rem',
              }}
            >
              <div>
                <h1 style={{ fontSize: '1.5rem', fontWeight: 800, letterSpacing: '-0.01em' }}>
                  All Movies &amp; Videos
                </h1>
                <p style={{ fontSize: '0.88rem', color: '#a0a7b8' }}>
                  {user
                    ? 'Select any title to view details, stream online, or download.'
                    : 'Browse available titles and languages. Sign in when you click a video to watch or download.'}
                </p>
              </div>
              <span style={{ fontSize: '0.85rem', color: '#687082' }}>
                {filteredVideos.length}{' '}
                {filteredVideos.length === 1 ? 'video' : 'videos'}
              </span>
            </div>

            {videosLoading ? (
              <p style={{ color: '#a0a7b8' }}>Loading PRAD Films catalog...</p>
            ) : filteredVideos.length === 0 ? (
              <div
                style={{
                  background: '#11131a',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: '18px',
                  padding: '4rem 1.5rem',
                  textAlign: 'center',
                  color: '#a0a7b8',
                }}
              >
                <Film size={40} style={{ margin: '0 auto 0.9rem', opacity: 0.55 }} />
                <p style={{ fontSize: '1.1rem', color: '#f5f7fa', fontWeight: 600, marginBottom: '0.35rem' }}>
                  No videos found
                </p>
                <p style={{ fontSize: '0.9rem' }}>
                  {isAdmin
                    ? 'Open Admin Studio above to publish your first video.'
                    : 'Check back soon for new releases on PRAD Films.'}
                </p>
              </div>
            ) : (
              <div className="pf-grid">
                {filteredVideos.map((video) => (
                  <MovieCard
                    key={video.id}
                    video={video}
                    isAdmin={isAdmin}
                    onOpen={() => handleCardClick(video)}
                    onEdit={() => startEdit(video)}
                    onDelete={() => handleDeleteVideo(video.id)}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {/* Sign-In Required Modal (triggered when clicking a video while logged out) */}
      {showSignInModal && !user && (
        <div
          onClick={() => setShowSignInModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 60,
            background: 'rgba(0,0,0,0.82)',
            backdropFilter: 'blur(8px)',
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
              maxWidth: '420px',
              background: '#11131a',
              border: '1px solid rgba(56,189,248,0.28)',
              borderRadius: '20px',
              padding: '2rem',
              textAlign: 'center',
              position: 'relative',
              boxShadow: '0 28px 80px rgba(0,0,0,0.75)',
            }}
          >
            <button
              onClick={() => setShowSignInModal(false)}
              aria-label="Close"
              style={{
                position: 'absolute',
                top: '1rem',
                right: '1rem',
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.1)',
                color: '#a0a7b8',
                borderRadius: '8px',
                padding: '0.35rem',
                cursor: 'pointer',
              }}
            >
              <X size={16} />
            </button>

            <div
              style={{
                width: '50px',
                height: '50px',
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

            <h2 style={{ fontSize: '1.3rem', fontWeight: 700, marginBottom: '0.5rem' }}>
              Sign In to Watch
            </h2>
            <p style={{ color: '#a0a7b8', fontSize: '0.92rem', marginBottom: '1.5rem' }}>
              {pendingVideo
                ? `Please sign in first to watch or download "${pendingVideo.title}".`
                : 'Please sign in with Google to access videos on PRAD Films.'}
            </p>

            <button
              onClick={handleSignIn}
              className="pf-btn pf-btn-primary"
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
                    color: '#fcd34d',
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
                  color: '#fcd34d',
                  fontSize: '0.84rem',
                  wordBreak: 'break-word',
                }}
              >
                {authError}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function MovieCard({
  video,
  isAdmin,
  onOpen,
  onEdit,
  onDelete,
}: {
  video: VideoItem;
  isAdmin: boolean;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const thumb = resolveThumbnail(video);
  return (
    <article className="pf-card" onClick={onOpen}>
      <div className="pf-card-thumb">
        {thumb ? (
          <img src={thumb} alt={video.title} />
        ) : (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'linear-gradient(135deg, #161925, #0b0d13)',
            }}
          >
            <Film size={36} color="#687082" />
          </div>
        )}
        <div className="pf-card-vignette" />
        <span
          style={{
            position: 'absolute',
            bottom: '0.65rem',
            left: '0.65rem',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.3rem',
            padding: '0.24rem 0.6rem',
            borderRadius: '6px',
            background: 'rgba(5,5,7,0.82)',
            backdropFilter: 'blur(8px)',
            border: '1px solid rgba(56,189,248,0.35)',
            fontSize: '0.7rem',
            fontWeight: 600,
            color: '#7dd3fc',
          }}
        >
          <Globe size={11} />
          {video.language || 'Hindi • Dual Audio'}
        </span>
      </div>

      <div style={{ padding: '1rem', flex: 1, display: 'flex', flexDirection: 'column' }}>
        <h3
          style={{
            fontSize: '1.04rem',
            fontWeight: 700,
            marginBottom: '0.38rem',
            color: '#f5f7fa',
          }}
        >
          {video.title}
        </h3>

        <p
          style={{
            fontSize: '0.85rem',
            color: '#a0a7b8',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            marginBottom: '0.9rem',
            flex: 1,
          }}
        >
          {video.description}
        </p>

        <div
          style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={onOpen}
            className="pf-btn pf-btn-primary"
            style={{ flex: 1, padding: '0.5rem 0.8rem', fontSize: '0.82rem' }}
          >
            Watch / Download
          </button>

          {isAdmin && (
            <>
              <button
                onClick={onEdit}
                title="Edit"
                className="pf-btn pf-btn-ghost"
                style={{ padding: '0.5rem 0.6rem' }}
              >
                <Pencil size={14} />
              </button>
              <button
                onClick={onDelete}
                title="Delete"
                className="pf-btn pf-btn-ghost"
                style={{ padding: '0.5rem 0.6rem', color: '#fcd34d' }}
              >
                <Trash2 size={14} />
              </button>
            </>
          )}
        </div>
      </div>
    </article>
  );
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '0.84rem',
  color: '#a0a7b8',
  marginBottom: '0.35rem',
  fontWeight: 500,
};
