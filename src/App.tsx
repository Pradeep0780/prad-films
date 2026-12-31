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
  Clapperboard,
  Download,
  ExternalLink,
  Film,
  LogOut,
  MonitorPlay,
  Pencil,
  Play,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { OperationType, auth, db, handleFirestoreError } from './firebase';

const ADMIN_EMAIL = 'pradeepkumarkumar0780@gmail.com';
const CATEGORIES = [
  'All',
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
  category: string;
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

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [showBrowserLink, setShowBrowserLink] = useState(false);

  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [videosLoading, setVideosLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  // Detail page state (does NOT autoplay on card click)
  const [selectedVideo, setSelectedVideo] = useState<VideoItem | null>(null);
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

    let unsubVideos: Unsubscribe | null = null;
    const unsubAuth = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthLoading(false);
      unsubVideos?.();
      unsubVideos = null;

      if (!u) {
        setVideos([]);
        setShowAdminPanel(false);
        setSelectedVideo(null);
        return;
      }

      setVideosLoading(true);
      const q = query(collection(db, 'videos'), orderBy('createdAt', 'desc'));
      unsubVideos = onSnapshot(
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
    });

    return () => {
      unsubAuth();
      unsubVideos?.();
    };
  }, []);

  const isAdmin =
    Boolean(user?.email) && user!.email!.toLowerCase() === ADMIN_EMAIL;

  const openMovieDetail = (video: VideoItem) => {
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
    setCategory('Action');
    setFormError(null);
  };

  const startEdit = (video: VideoItem) => {
    setEditingId(video.id);
    setTitle(video.title);
    setThumbnailUrl(video.thumbnailUrl || '');
    setDescription(video.description);
    setVideoUrl(video.videoUrl);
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
          category,
        });
      } else {
        await addDoc(collection(db, 'videos'), {
          title: cleanTitle,
          description: cleanDesc,
          thumbnailUrl: cleanThumb,
          videoUrl: cleanVideoUrl,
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

  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return videos.filter((v) => {
      const matchesCat =
        selectedCategory === 'All' || v.category === selectedCategory;
      const matchesQuery =
        !q ||
        v.title.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [videos, searchQuery, selectedCategory]);

  const featuredVideo = videos[0] || null;
  const relatedVideos = useMemo(() => {
    if (!selectedVideo) return [];
    return videos.filter((v) => v.id !== selectedVideo.id).slice(0, 6);
  }, [videos, selectedVideo]);

  if (authLoading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#060609',
          color: '#a1a1b5',
          fontSize: '0.95rem',
          letterSpacing: '0.06em',
        }}
      >
        Loading PRAD Films...
      </div>
    );
  }

  // Required Login Gate
  if (!user) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2rem',
          position: 'relative',
          overflow: 'hidden',
          background:
            'radial-gradient(ellipse at 50% 0%, rgba(225,29,72,0.22), transparent 55%), radial-gradient(circle at 85% 80%, rgba(245,158,11,0.12), transparent 45%), #060609',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '450px',
            background: 'rgba(19, 19, 28, 0.86)',
            backdropFilter: 'blur(24px)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '24px',
            padding: '2.75rem 2.25rem',
            textAlign: 'center',
            boxShadow: '0 32px 90px rgba(0,0,0,0.75)',
          }}
        >
          <div
            style={{
              width: '58px',
              height: '58px',
              margin: '0 auto 1.25rem',
              borderRadius: '16px',
              background: 'linear-gradient(135deg, #e11d48 0%, #be123c 55%, #f59e0b 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 12px 32px rgba(225,29,72,0.4)',
            }}
          >
            <Clapperboard size={28} color="#fff" />
          </div>

          <h1
            style={{
              fontSize: '1.9rem',
              fontWeight: 800,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              marginBottom: '0.45rem',
            }}
          >
            PRAD <span style={{ color: '#f59e0b' }}>Films</span>
          </h1>

          <p
            style={{
              color: '#a1a1b5',
              fontSize: '0.95rem',
              marginBottom: '2rem',
              lineHeight: 1.6,
            }}
          >
            Sign in to explore the catalog, stream movies, and download releases on PRAD Films.
          </p>

          <button
            onClick={handleSignIn}
            className="pf-btn pf-btn-primary"
            style={{ width: '100%', padding: '0.9rem 1.4rem', fontSize: '1rem' }}
          >
            Sign in with Google
          </button>

          {showBrowserLink && (
            <div style={{ marginTop: '1.1rem' }}>
              <a
                href={standaloneUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  color: '#fcd34d',
                  fontSize: '0.88rem',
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
                color: '#fda4af',
                fontSize: '0.85rem',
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

  return (
    <div style={{ minHeight: '100vh', background: '#060609', color: '#f7f7fa' }}>
      {/* Top Navbar */}
      <header className="pf-navbar">
        <div className="pf-navbar-inner">
          <button
            className="pf-brand"
            onClick={() => {
              setSelectedVideo(null);
              setShowAdminPanel(false);
            }}
          >
            <div className="pf-brand-mark">
              <Clapperboard size={18} color="#fff" />
            </div>
            <span className="pf-brand-text">
              PRAD <span>Films</span>
            </span>
          </button>

          {/* Search inside navbar when browsing */}
          {!selectedVideo && (
            <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: '380px' }}>
              <Search
                size={16}
                color="#6c6c80"
                style={{
                  position: 'absolute',
                  left: '0.9rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                }}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search movies, genres, stories..."
                className="pf-input"
                style={{ paddingLeft: '2.45rem', background: 'rgba(255,255,255,0.04)' }}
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

            <div
              style={{
                padding: '0.4rem 0.8rem',
                borderRadius: '999px',
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.08)',
                fontSize: '0.82rem',
                color: '#a1a1b5',
              }}
            >
              {user.email}
            </div>

            <button onClick={() => signOut(auth)} className="pf-btn pf-btn-ghost">
              <LogOut size={15} />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: '1360px', margin: '0 auto', padding: '1.75rem 1.5rem 4rem' }}>
        {/* Admin Studio Panel */}
        {isAdmin && showAdminPanel && (
          <section
            style={{
              background: 'linear-gradient(180deg, #161622 0%, #101018 100%)',
              border: '1px solid rgba(245,158,11,0.3)',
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
                <p style={{ fontSize: '0.88rem', color: '#a1a1b5' }}>
                  Add a video link, poster thumbnail, and synopsis to PRAD Films.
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
              style={{ display: 'grid', gap: '1.1rem', maxWidth: '780px' }}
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
                  <label style={labelStyle}>Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="pf-input"
                  >
                    {CATEGORIES.filter((c) => c !== 'All').map((c) => (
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
                <p role="alert" style={{ color: '#fda4af', fontSize: '0.88rem' }}>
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

        {/* MOVIE DETAIL VIEW (Scroll down to Watch + Download) */}
        {selectedVideo ? (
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
                Back to Browse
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
                    style={{ color: '#fda4af' }}
                  >
                    <Trash2 size={15} />
                    Delete
                  </button>
                </div>
              )}
            </div>

            {/* Detail Hero Banner */}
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
                        style={{ filter: 'blur(14px) brightness(0.35)' }}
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
                          background: '#101018',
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
                            <Film size={44} color="#6c6c80" />
                          </div>
                        )}
                      </div>

                      <div>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            padding: '0.3rem 0.75rem',
                            borderRadius: '999px',
                            background: 'rgba(245,158,11,0.16)',
                            border: '1px solid rgba(245,158,11,0.4)',
                            color: '#fcd34d',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            letterSpacing: '0.08em',
                            textTransform: 'uppercase',
                            marginBottom: '0.85rem',
                          }}
                        >
                          <Sparkles size={12} />
                          {selectedVideo.category}
                        </span>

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
                            color: '#d4d4e0',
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
                  <MonitorPlay size={20} color="#f59e0b" />
                  <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                    Cinema Player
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
                <div style={{ aspectRatio: '16 / 9', position: 'relative', background: '#040406' }}>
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
                          'radial-gradient(circle at center, rgba(225,29,72,0.18), rgba(4,4,6,0.95) 65%)',
                        padding: '1.5rem',
                        textAlign: 'center',
                      }}
                    >
                      <div
                        style={{
                          width: '76px',
                          height: '76px',
                          borderRadius: '999px',
                          background: 'linear-gradient(135deg, #e11d48, #be123c)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          boxShadow: '0 14px 40px rgba(225,29,72,0.5)',
                          marginBottom: '1.1rem',
                        }}
                      >
                        <Play size={32} fill="#fff" color="#fff" style={{ marginLeft: '3px' }} />
                      </div>
                      <p style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '0.3rem' }}>
                        Start Watching {selectedVideo.title}
                      </p>
                      <p style={{ fontSize: '0.88rem', color: '#a1a1b5' }}>
                        Click to load the stream or use the Download button above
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
                      onOpen={() => openMovieDetail(video)}
                      onEdit={() => startEdit(video)}
                      onDelete={() => handleDeleteVideo(video.id)}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>
        ) : (
          /* BROWSE HOME */
          <>
            {/* Featured Spotlight Hero */}
            {featuredVideo && !searchQuery && selectedCategory === 'All' && (
              <section className="pf-hero">
                {(() => {
                  const thumb = resolveThumbnail(featuredVideo);
                  return (
                    <>
                      {thumb && (
                        <img
                          src={thumb}
                          alt={featuredVideo.title}
                          className="pf-hero-bg"
                        />
                      )}
                      <div className="pf-hero-overlay" />
                      <div className="pf-hero-content">
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            padding: '0.3rem 0.8rem',
                            borderRadius: '999px',
                            background: 'rgba(225,29,72,0.2)',
                            border: '1px solid rgba(225,29,72,0.45)',
                            color: '#fda4af',
                            fontSize: '0.74rem',
                            fontWeight: 700,
                            letterSpacing: '0.08em',
                            textTransform: 'uppercase',
                            marginBottom: '0.9rem',
                          }}
                        >
                          <Sparkles size={12} />
                          Featured • {featuredVideo.category}
                        </span>

                        <h1
                          style={{
                            fontSize: 'clamp(2rem, 4.5vw, 3.25rem)',
                            fontWeight: 800,
                            letterSpacing: '-0.02em',
                            lineHeight: 1.1,
                            marginBottom: '0.85rem',
                          }}
                        >
                          {featuredVideo.title}
                        </h1>

                        <p
                          style={{
                            color: '#d4d4e0',
                            fontSize: '1rem',
                            marginBottom: '1.6rem',
                            display: '-webkit-box',
                            WebkitLineClamp: 3,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          }}
                        >
                          {featuredVideo.description}
                        </p>

                        <div style={{ display: 'flex', gap: '0.85rem', flexWrap: 'wrap' }}>
                          <button
                            onClick={() => openMovieDetail(featuredVideo)}
                            className="pf-btn pf-btn-primary"
                            style={{ padding: '0.8rem 1.5rem', fontSize: '0.95rem' }}
                          >
                            <Play size={16} fill="#fff" />
                            View &amp; Watch
                          </button>

                          <a
                            href={featuredVideo.videoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            download
                            className="pf-btn pf-btn-ghost"
                            style={{ padding: '0.8rem 1.35rem', fontSize: '0.95rem' }}
                          >
                            <Download size={16} />
                            Download
                          </a>
                        </div>
                      </div>
                    </>
                  );
                })()}
              </section>
            )}

            {/* Category Pills */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1rem',
                flexWrap: 'wrap',
                marginBottom: '1.5rem',
              }}
            >
              <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
                {CATEGORIES.map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      style={{
                        padding: '0.45rem 1rem',
                        borderRadius: '999px',
                        border: active
                          ? '1px solid #f59e0b'
                          : '1px solid rgba(255,255,255,0.08)',
                        background: active
                          ? 'linear-gradient(135deg, #f59e0b, #d97706)'
                          : 'rgba(255,255,255,0.04)',
                        color: active ? '#09090b' : '#a1a1b5',
                        fontSize: '0.84rem',
                        fontWeight: active ? 700 : 500,
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                      }}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              <span style={{ fontSize: '0.85rem', color: '#6c6c80' }}>
                {filteredVideos.length}{' '}
                {filteredVideos.length === 1 ? 'title' : 'titles'}
              </span>
            </div>

            {/* Catalog Grid */}
            {videosLoading ? (
              <p style={{ color: '#a1a1b5' }}>Loading PRAD Films catalog...</p>
            ) : filteredVideos.length === 0 ? (
              <div
                style={{
                  background: '#13131c',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: '18px',
                  padding: '4rem 1.5rem',
                  textAlign: 'center',
                  color: '#a1a1b5',
                }}
              >
                <Film size={40} style={{ margin: '0 auto 0.9rem', opacity: 0.55 }} />
                <p style={{ fontSize: '1.1rem', color: '#f7f7fa', fontWeight: 600, marginBottom: '0.35rem' }}>
                  No titles found
                </p>
                <p style={{ fontSize: '0.9rem' }}>
                  {isAdmin
                    ? 'Open Admin Studio above to publish your first movie.'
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
                    onOpen={() => openMovieDetail(video)}
                    onEdit={() => startEdit(video)}
                    onDelete={() => handleDeleteVideo(video.id)}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </main>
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
              background: 'linear-gradient(135deg, #1b1b29, #0d0d14)',
            }}
          >
            <Film size={36} color="#6c6c80" />
          </div>
        )}
        <div className="pf-card-vignette" />
        <span
          style={{
            position: 'absolute',
            top: '0.75rem',
            left: '0.75rem',
            padding: '0.24rem 0.6rem',
            borderRadius: '6px',
            background: 'rgba(6,6,9,0.78)',
            backdropFilter: 'blur(8px)',
            border: '1px solid rgba(255,255,255,0.12)',
            fontSize: '0.7rem',
            fontWeight: 700,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: '#fcd34d',
          }}
        >
          {video.category}
        </span>
      </div>

      <div style={{ padding: '1.1rem', flex: 1, display: 'flex', flexDirection: 'column' }}>
        <h3
          style={{
            fontSize: '1.06rem',
            fontWeight: 700,
            marginBottom: '0.4rem',
            color: '#f7f7fa',
          }}
        >
          {video.title}
        </h3>

        <p
          style={{
            fontSize: '0.86rem',
            color: '#a1a1b5',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            marginBottom: '1rem',
            flex: 1,
          }}
        >
          {video.description}
        </p>

        <div
          style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={onOpen}
            className="pf-btn pf-btn-primary"
            style={{ flex: 1, padding: '0.52rem 0.85rem', fontSize: '0.83rem' }}
          >
            View Details
          </button>

          <a
            href={video.videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            download
            title="Download Video"
            className="pf-btn pf-btn-ghost"
            style={{ padding: '0.52rem 0.65rem' }}
          >
            <Download size={15} />
          </a>

          {isAdmin && (
            <>
              <button
                onClick={onEdit}
                title="Edit"
                className="pf-btn pf-btn-ghost"
                style={{ padding: '0.52rem 0.65rem' }}
              >
                <Pencil size={15} />
              </button>
              <button
                onClick={onDelete}
                title="Delete"
                className="pf-btn pf-btn-ghost"
                style={{ padding: '0.52rem 0.65rem', color: '#fda4af' }}
              >
                <Trash2 size={15} />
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
  color: '#a1a1b5',
  marginBottom: '0.35rem',
  fontWeight: 500,
};
