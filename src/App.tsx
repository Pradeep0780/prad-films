import React, { useEffect, useMemo, useState } from 'react';
import {
  GoogleAuthProvider,
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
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
import { Film, Globe, Play, Sparkles } from 'lucide-react';
import { OperationType, auth, db, handleFirestoreError } from './firebase';
import { VideoItem } from './types';
import { resolveThumbnail } from './utils/media';
import { Navbar } from './components/Navbar';
import { MovieCard } from './components/MovieCard';
import { MovieDetail } from './components/MovieDetail';
import { AdminStudio } from './components/AdminStudio';
import { SignInModal } from './components/SignInModal';

const ADMIN_EMAIL = 'pradeepkumarkumar0780@gmail.com';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [showBrowserLink, setShowBrowserLink] = useState(false);

  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [videosLoading, setVideosLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedVideo, setSelectedVideo] = useState<VideoItem | null>(null);
  const [pendingVideo, setPendingVideo] = useState<VideoItem | null>(null);
  const [showSignInModal, setShowSignInModal] = useState(false);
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

  useEffect(() => {
    if (user && pendingVideo) {
      setSelectedVideo(pendingVideo);
      setPendingVideo(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [user, pendingVideo]);

  const isAdmin =
    Boolean(user?.email) && user!.email!.toLowerCase() === ADMIN_EMAIL;

  const handleCardClick = (video: VideoItem) => {
    if (!user) {
      setPendingVideo(video);
      setAuthError(null);
      setAuthNotice(null);
      setShowSignInModal(true);
      return;
    }
    setSelectedVideo(video);
    setShowAdminPanel(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthNotice(null);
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

    setAuthSubmitting(true);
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
        err instanceof Error ? err.message : 'Unable to sign in with Google.'
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleEmailSignIn = async (emailInput: string, passwordInput: string) => {
    setAuthError(null);
    setAuthNotice(null);
    setAuthSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, emailInput, passwordInput);
    } catch (err: unknown) {
      setAuthError(
        err instanceof Error ? err.message : 'Invalid email or password.'
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleEmailSignUp = async (emailInput: string, passwordInput: string) => {
    setAuthError(null);
    setAuthNotice(null);
    setAuthSubmitting(true);
    try {
      await createUserWithEmailAndPassword(auth, emailInput, passwordInput);
    } catch (err: unknown) {
      setAuthError(
        err instanceof Error ? err.message : 'Unable to create account.'
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleForgotPassword = async (emailInput: string) => {
    setAuthError(null);
    setAuthNotice(null);
    if (!emailInput) {
      setAuthError('Enter your email address first to reset your password.');
      return;
    }
    setAuthSubmitting(true);
    try {
      await sendPasswordResetEmail(auth, emailInput);
      setAuthNotice('Password reset link sent to your email.');
    } catch (err: unknown) {
      setAuthError(
        err instanceof Error ? err.message : 'Unable to send reset email.'
      );
    } finally {
      setAuthSubmitting(false);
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

  const featuredVideo = videos[0] || null;
  const relatedVideos = useMemo(() => {
    if (!selectedVideo) return [];
    return videos.filter((v) => v.id !== selectedVideo.id).slice(0, 8);
  }, [videos, selectedVideo]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Navbar
        user={user}
        authLoading={authLoading}
        isAdmin={isAdmin}
        showAdminPanel={showAdminPanel}
        showSearch={!selectedVideo}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onGoHome={() => {
          setSelectedVideo(null);
          setShowAdminPanel(false);
        }}
        onToggleAdmin={() => {
          setSelectedVideo(null);
          setShowAdminPanel((prev) => !prev);
        }}
        onOpenSignIn={() => {
          setPendingVideo(null);
          setAuthError(null);
          setAuthNotice(null);
          setShowSignInModal(true);
        }}
        onSignOut={() => signOut(auth)}
      />

      <main style={{ flex: 1, maxWidth: '1420px', width: '100%', margin: '0 auto', padding: '2rem 1.75rem 4rem' }}>
        {isAdmin && showAdminPanel && (
          <AdminStudio
            editingId={editingId}
            title={title}
            language={language}
            category={category}
            videoUrl={videoUrl}
            thumbnailUrl={thumbnailUrl}
            description={description}
            saving={saving}
            formError={formError}
            onTitleChange={setTitle}
            onLanguageChange={setLanguage}
            onCategoryChange={setCategory}
            onVideoUrlChange={setVideoUrl}
            onThumbnailUrlChange={setThumbnailUrl}
            onDescriptionChange={setDescription}
            onCancelEdit={resetForm}
            onSubmit={handleSaveVideo}
          />
        )}

        {selectedVideo && user ? (
          <MovieDetail
            video={selectedVideo}
            relatedVideos={relatedVideos}
            isAdmin={isAdmin}
            onBack={() => setSelectedVideo(null)}
            onSelectVideo={handleCardClick}
            onEdit={startEdit}
            onDelete={handleDeleteVideo}
          />
        ) : (
          <>
            {/* Featured Spotlight Banner */}
            {featuredVideo && !searchQuery && (
              <section className="pf-spotlight">
                {(() => {
                  const thumb = resolveThumbnail(featuredVideo);
                  return (
                    <>
                      {thumb && (
                        <img
                          src={thumb}
                          alt={featuredVideo.title}
                          className="pf-spotlight-img"
                        />
                      )}
                      <div className="pf-spotlight-grad" />
                      <div className="pf-spotlight-body">
                        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '0.95rem' }}>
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
                            {featuredVideo.language || 'Hindi • Dual Audio'}
                          </span>
                        </div>

                        <h1
                          style={{
                            fontSize: 'clamp(2rem, 4.5vw, 3.35rem)',
                            fontWeight: 800,
                            letterSpacing: '-0.02em',
                            lineHeight: 1.08,
                            marginBottom: '0.9rem',
                          }}
                        >
                          {featuredVideo.title}
                        </h1>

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
                          {featuredVideo.description}
                        </p>

                        <button
                          onClick={() => handleCardClick(featuredVideo)}
                          className="pf-btn pf-btn-cyan"
                          style={{ padding: '0.85rem 1.65rem', fontSize: '0.96rem' }}
                        >
                          <Play size={16} fill="#fff" />
                          {user ? 'View Details & Watch' : 'Sign In to Watch'}
                        </button>
                      </div>
                    </>
                  );
                })()}
              </section>
            )}

            {/* Catalog Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                marginBottom: '1.4rem',
                flexWrap: 'wrap',
                gap: '0.75rem',
              }}
            >
              <div>
                <h2 style={{ fontSize: '1.45rem', fontWeight: 700, letterSpacing: '-0.01em' }}>
                  All Movies &amp; Videos
                </h2>
                <p style={{ fontSize: '0.88rem', color: '#94a3b8' }}>
                  {user
                    ? 'Click any poster to open details, stream online, or download.'
                    : 'Browse all titles & languages. Sign in when you click a video to watch or download.'}
                </p>
              </div>
              <span style={{ fontSize: '0.85rem', color: '#64748b' }}>
                {filteredVideos.length}{' '}
                {filteredVideos.length === 1 ? 'title' : 'titles'}
              </span>
            </div>

            {videosLoading ? (
              <p style={{ color: '#94a3b8' }}>Loading PRAD Films catalog...</p>
            ) : filteredVideos.length === 0 ? (
              <div
                style={{
                  background: '#0f1219',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: '18px',
                  padding: '4rem 1.5rem',
                  textAlign: 'center',
                  color: '#94a3b8',
                }}
              >
                <Film size={40} style={{ margin: '0 auto 0.9rem', opacity: 0.5 }} />
                <p style={{ fontSize: '1.1rem', color: '#f8fafc', fontWeight: 600, marginBottom: '0.35rem' }}>
                  No videos found
                </p>
                <p style={{ fontSize: '0.9rem' }}>
                  {isAdmin
                    ? 'Open Admin Studio above to publish your first release.'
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

      <footer
        style={{
          borderTop: '1px solid rgba(255,255,255,0.07)',
          padding: '1.75rem',
          textAlign: 'center',
          color: '#64748b',
          fontSize: '0.84rem',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '0.75rem',
        }}
      >
        <img
          src="/logo.png"
          alt="PRAD Films"
          style={{ height: '32px', width: 'auto', opacity: 0.85, mixBlendMode: 'lighten' }}
        />
        <span>&copy; 2026 PRAD Films. All rights reserved.</span>
      </footer>

      {showSignInModal && !user && (
        <SignInModal
          pendingVideo={pendingVideo}
          showBrowserLink={showBrowserLink}
          standaloneUrl={standaloneUrl}
          authError={authError}
          authNotice={authNotice}
          authSubmitting={authSubmitting}
          onClose={() => setShowSignInModal(false)}
          onGoogleSignIn={handleGoogleSignIn}
          onEmailSignIn={handleEmailSignIn}
          onEmailSignUp={handleEmailSignUp}
          onForgotPassword={handleForgotPassword}
        />
      )}
    </div>
  );
}
