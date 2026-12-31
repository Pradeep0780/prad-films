import React, { useEffect, useMemo, useState } from 'react';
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
  Download,
  ExternalLink,
  Film,
  LogOut,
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
const CATEGORIES = ['All', 'Action', 'Drama', 'Sci-Fi', 'Comedy', 'Thriller', 'Short Film', 'Other'];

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

function resolveThumbnail(video: Pick<VideoItem, 'thumbnailUrl' | 'videoUrl'>): string | null {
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

  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);
  const [playerMode, setPlayerMode] = useState<'auto' | 'iframe' | 'video'>('auto');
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
    setShowAdminPanel(true);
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
      if (activeVideo?.id === id) setActiveVideo(null);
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

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#070709] text-zinc-400">
        Loading PradFlix...
      </div>
    );
  }

  // Required login wall for all viewers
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
          background:
            'radial-gradient(circle at top, rgba(229,9,20,0.16), #070709 60%)',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '420px',
            background: '#111116',
            border: '1px solid #252530',
            borderRadius: '16px',
            padding: '2.25rem',
            textAlign: 'center',
            boxShadow: '0 24px 64px rgba(0,0,0,0.6)',
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontSize: '1.75rem',
              fontWeight: 800,
              letterSpacing: '0.04em',
              marginBottom: '0.75rem',
            }}
          >
            <Film size={28} color="#e50914" />
            <span>
              PRAD<span style={{ color: '#e50914' }}>FLIX</span>
            </span>
          </div>
          <p style={{ color: '#9a9aa8', fontSize: '0.95rem', marginBottom: '1.75rem' }}>
            Sign in to watch movies and streams on PradFlix.
          </p>

          <button
            onClick={handleSignIn}
            style={{
              width: '100%',
              padding: '0.85rem 1.25rem',
              borderRadius: '10px',
              border: 'none',
              background: '#e50914',
              color: '#ffffff',
              fontWeight: 600,
              fontSize: '1rem',
              cursor: 'pointer',
            }}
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
                  display: 'inline-block',
                  color: '#facc15',
                  fontSize: '0.9rem',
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
                color: '#fca5a5',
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
    <div style={{ minHeight: '100vh', background: '#070709', color: '#f4f4f7' }}>
      {/* Header */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 30,
          background: 'rgba(7,7,9,0.9)',
          backdropFilter: 'blur(12px)',
          borderBottom: '1px solid #252530',
          padding: '0.9rem 1.5rem',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <Film size={24} color="#e50914" />
          <span style={{ fontWeight: 800, fontSize: '1.25rem', letterSpacing: '0.04em' }}>
            PRAD<span style={{ color: '#e50914' }}>FLIX</span>
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          {isAdmin && (
            <button
              onClick={() => setShowAdminPanel((prev) => !prev)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.5rem 0.9rem',
                borderRadius: '8px',
                border: '1px solid #eab308',
                background: showAdminPanel ? '#eab308' : 'rgba(234,179,8,0.12)',
                color: showAdminPanel ? '#000' : '#facc15',
                fontWeight: 600,
                fontSize: '0.85rem',
                cursor: 'pointer',
              }}
            >
              <ShieldCheck size={16} />
              {showAdminPanel ? 'Back to Catalog' : 'Admin Panel'}
            </button>
          )}

          <span style={{ fontSize: '0.85rem', color: '#9a9aa8' }}>
            {user.email}
          </span>

          <button
            onClick={() => signOut(auth)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.5rem 0.85rem',
              borderRadius: '8px',
              border: '1px solid #252530',
              background: '#111116',
              color: '#f4f4f7',
              fontSize: '0.85rem',
              cursor: 'pointer',
            }}
          >
            <LogOut size={15} />
            Sign Out
          </button>
        </div>
      </header>

      <main style={{ maxWidth: '1200px', margin: '0 auto', padding: '1.5rem' }}>
        {/* Admin Panel */}
        {isAdmin && showAdminPanel && (
          <section
            style={{
              background: '#111116',
              border: '1px solid #252530',
              borderRadius: '14px',
              padding: '1.5rem',
              marginBottom: '2rem',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '1.25rem',
              }}
            >
              <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                {editingId ? 'Edit Movie / Video' : 'Add Movie / Video'}
              </h2>
              {editingId && (
                <button
                  onClick={resetForm}
                  style={{
                    background: 'transparent',
                    border: '1px solid #252530',
                    color: '#9a9aa8',
                    padding: '0.35rem 0.75rem',
                    borderRadius: '6px',
                    cursor: 'pointer',
                  }}
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <form
              onSubmit={handleSaveVideo}
              style={{ display: 'grid', gap: '1rem', maxWidth: '720px' }}
            >
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', color: '#9a9aa8', marginBottom: '0.35rem' }}>
                  Title *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={120}
                  placeholder="Enter movie or video title"
                  required
                  style={inputStyle}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 180px', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', color: '#9a9aa8', marginBottom: '0.35rem' }}>
                    Video URL * (MP4, WebM, YouTube, or Vimeo)
                  </label>
                  <input
                    type="url"
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    maxLength={1000}
                    placeholder="https://..."
                    required
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', color: '#9a9aa8', marginBottom: '0.35rem' }}>
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    style={inputStyle}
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
                <label style={{ display: 'block', fontSize: '0.85rem', color: '#9a9aa8', marginBottom: '0.35rem' }}>
                  Thumbnail URL (optional — auto-detected for YouTube)
                </label>
                <input
                  type="url"
                  value={thumbnailUrl}
                  onChange={(e) => setThumbnailUrl(e.target.value)}
                  maxLength={1000}
                  placeholder="https://.../poster.jpg"
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', color: '#9a9aa8', marginBottom: '0.35rem' }}>
                  Description *
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={2000}
                  rows={3}
                  placeholder="Enter movie synopsis or video details..."
                  required
                  style={{ ...inputStyle, resize: 'vertical' }}
                />
              </div>

              {formError && (
                <p role="alert" style={{ color: '#fca5a5', fontSize: '0.85rem' }}>
                  {formError}
                </p>
              )}

              <div>
                <button
                  type="submit"
                  disabled={saving}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    padding: '0.7rem 1.25rem',
                    borderRadius: '8px',
                    border: 'none',
                    background: '#e50914',
                    color: '#fff',
                    fontWeight: 600,
                    cursor: saving ? 'not-allowed' : 'pointer',
                  }}
                >
                  <Plus size={16} />
                  {saving
                    ? 'Saving...'
                    : editingId
                    ? 'Update Video'
                    : 'Publish Video'}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Search & Category Filter */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
            marginBottom: '1.5rem',
          }}
        >
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  style={{
                    padding: '0.4rem 0.9rem',
                    borderRadius: '999px',
                    border: active ? '1px solid #e50914' : '1px solid #252530',
                    background: active ? '#e50914' : '#111116',
                    color: active ? '#fff' : '#9a9aa8',
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                  }}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div style={{ position: 'relative', minWidth: '240px' }}>
            <Search
              size={16}
              color="#9a9aa8"
              style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search titles..."
              style={{
                ...inputStyle,
                paddingLeft: '2.25rem',
              }}
            />
          </div>
        </div>

        {/* Video Grid */}
        {videosLoading ? (
          <p style={{ color: '#9a9aa8' }}>Loading catalog...</p>
        ) : filteredVideos.length === 0 ? (
          <div
            style={{
              background: '#111116',
              border: '1px solid #252530',
              borderRadius: '14px',
              padding: '3rem 1.5rem',
              textAlign: 'center',
              color: '#9a9aa8',
            }}
          >
            <Film size={36} style={{ margin: '0 auto 0.75rem', opacity: 0.6 }} />
            <p style={{ fontSize: '1rem', color: '#f4f4f7', marginBottom: '0.35rem' }}>
              No videos available yet
            </p>
            <p style={{ fontSize: '0.9rem' }}>
              {isAdmin
                ? 'Open the Admin Panel above to add your first video URL, thumbnail, and description.'
                : 'Check back soon for new releases on PradFlix.'}
            </p>
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
              gap: '1.25rem',
            }}
          >
            {filteredVideos.map((video) => {
              const thumb = resolveThumbnail(video);
              return (
                <article
                  key={video.id}
                  style={{
                    background: '#111116',
                    border: '1px solid #252530',
                    borderRadius: '12px',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  <div
                    onClick={() => setActiveVideo(video)}
                    style={{
                      position: 'relative',
                      aspectRatio: '16 / 9',
                      background: '#181820',
                      cursor: 'pointer',
                      overflow: 'hidden',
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
                          background: 'linear-gradient(135deg, #1a1a24, #0d0d12)',
                        }}
                      >
                        <Film size={36} color="#525260" />
                      </div>
                    )}
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        background: 'rgba(0,0,0,0.35)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <div
                        style={{
                          width: '48px',
                          height: '48px',
                          borderRadius: '999px',
                          background: 'rgba(229,9,20,0.92)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Play size={22} fill="#fff" color="#fff" />
                      </div>
                    </div>
                  </div>

                  <div style={{ padding: '1rem', flex: 1, display: 'flex', flexDirection: 'column' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
                      <span
                        style={{
                          fontSize: '0.72rem',
                          textTransform: 'uppercase',
                          letterSpacing: '0.06em',
                          color: '#e50914',
                          fontWeight: 700,
                        }}
                      >
                        {video.category}
                      </span>
                    </div>

                    <h3
                      onClick={() => setActiveVideo(video)}
                      style={{
                        fontSize: '1.05rem',
                        fontWeight: 700,
                        marginBottom: '0.4rem',
                        cursor: 'pointer',
                      }}
                    >
                      {video.title}
                    </h3>

                    <p
                      style={{
                        fontSize: '0.86rem',
                        color: '#9a9aa8',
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

                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                      <button
                        onClick={() => setActiveVideo(video)}
                        style={{
                          flex: 1,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.4rem',
                          padding: '0.55rem 0.85rem',
                          borderRadius: '8px',
                          border: 'none',
                          background: '#e50914',
                          color: '#fff',
                          fontWeight: 600,
                          fontSize: '0.85rem',
                          cursor: 'pointer',
                        }}
                      >
                        <Play size={14} fill="#fff" />
                        Watch Online
                      </button>

                      {isAdmin && (
                        <>
                          <button
                            onClick={() => startEdit(video)}
                            title="Edit"
                            style={iconBtnStyle}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            onClick={() => handleDeleteVideo(video.id)}
                            title="Delete"
                            style={iconBtnStyle}
                          >
                            <Trash2 size={15} color="#f87171" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Watch Online Modal */}
      {activeVideo && (
        <div
          onClick={() => setActiveVideo(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 50,
            background: 'rgba(0,0,0,0.85)',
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
              maxWidth: '900px',
              background: '#111116',
              border: '1px solid #252530',
              borderRadius: '14px',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '0.9rem 1.25rem',
                borderBottom: '1px solid #252530',
              }}
            >
              <div>
                <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                  {activeVideo.title}
                </h2>
                <span style={{ fontSize: '0.8rem', color: '#9a9aa8' }}>
                  {activeVideo.category}
                </span>
              </div>
              <button
                onClick={() => setActiveVideo(null)}
                style={iconBtnStyle}
                aria-label="Close player"
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ background: '#000', aspectRatio: '16 / 9' }}>
              {(() => {
                const ytId = getYouTubeId(activeVideo.videoUrl);
                if (ytId && playerMode !== 'video') {
                  return (
                    <iframe
                      src={`https://www.youtube.com/embed/${ytId}?autoplay=1`}
                      title={activeVideo.title}
                      allow="autoplay; encrypted-media; picture-in-picture"
                      allowFullScreen
                      style={{ width: '100%', height: '100%', border: 'none' }}
                    />
                  );
                }
                const vimeoId = getVimeoId(activeVideo.videoUrl);
                if (vimeoId && playerMode !== 'video') {
                  return (
                    <iframe
                      src={`https://player.vimeo.com/video/${vimeoId}?autoplay=1`}
                      title={activeVideo.title}
                      allow="autoplay; fullscreen; picture-in-picture"
                      allowFullScreen
                      style={{ width: '100%', height: '100%', border: 'none' }}
                    />
                  );
                }
                const useVideoTag =
                  playerMode === 'video' ||
                  (playerMode === 'auto' && isDirectVideoUrl(activeVideo.videoUrl));

                if (useVideoTag) {
                  return (
                    <video
                      key={activeVideo.videoUrl}
                      src={activeVideo.videoUrl}
                      controls
                      autoPlay
                      playsInline
                      style={{ width: '100%', height: '100%' }}
                    />
                  );
                }

                return (
                  <iframe
                    key={activeVideo.videoUrl}
                    src={activeVideo.videoUrl}
                    title={activeVideo.title}
                    allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                    allowFullScreen
                    referrerPolicy="no-referrer"
                    style={{ width: '100%', height: '100%', border: 'none' }}
                  />
                );
              })()}
            </div>

            <div style={{ padding: '1.25rem' }}>
              <p style={{ color: '#d4d4dc', fontSize: '0.95rem', marginBottom: '1rem' }}>
                {activeVideo.description}
              </p>
              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <button
                  onClick={() =>
                    setPlayerMode((prev) => {
                      const currentlyVideo =
                        prev === 'video' ||
                        (prev === 'auto' &&
                          !getYouTubeId(activeVideo.videoUrl) &&
                          !getVimeoId(activeVideo.videoUrl) &&
                          isDirectVideoUrl(activeVideo.videoUrl));
                      return currentlyVideo ? 'iframe' : 'video';
                    })
                  }
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.55rem 1rem',
                    borderRadius: '8px',
                    border: '1px solid #252530',
                    background: '#181820',
                    color: '#f4f4f7',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {playerMode === 'video' ||
                  (playerMode === 'auto' &&
                    !getYouTubeId(activeVideo.videoUrl) &&
                    !getVimeoId(activeVideo.videoUrl) &&
                    isDirectVideoUrl(activeVideo.videoUrl))
                    ? 'Switch to Embed Player'
                    : 'Switch to Direct Video'}
                </button>

                <a
                  href={activeVideo.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.55rem 1rem',
                    borderRadius: '8px',
                    border: '1px solid #252530',
                    background: '#181820',
                    color: '#f4f4f7',
                    textDecoration: 'none',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                  }}
                >
                  <Download size={15} />
                  Open / Download Link
                  <ExternalLink size={13} />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '0.6rem 0.85rem',
  borderRadius: '8px',
  border: '1px solid #252530',
  background: '#181820',
  color: '#f4f4f7',
  fontSize: '0.9rem',
  outline: 'none',
};

const iconBtnStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '0.5rem',
  borderRadius: '8px',
  border: '1px solid #252530',
  background: '#181820',
  color: '#f4f4f7',
  cursor: 'pointer',
};
