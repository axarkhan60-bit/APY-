import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Home,
  Compass,
  Plus,
  Users,
  User as UserIcon,
  ChevronUp,
  ChevronDown,
  LogIn,
  Music2,
  MessageCircle,
  Heart,
  BadgeCheck,
  Send,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { AppTab, AuthModalMode, FeedFilter, Reel, ReelComment, UserProfile } from './types';
import { api } from './lib/api';
import { appyAudio } from './lib/audioEngine';
import { formatCompactCount, formatRelativeTime } from './lib/mediaConfig';
import { AppyLogo } from './components/AppyLogo';
import { SplashScreen } from './components/SplashScreen';
import { ReelCard } from './components/ReelCard';
import { CommentDrawer } from './components/CommentDrawer';
import { AuthModal } from './components/AuthModal';
import { CreateReelModal } from './components/CreateReelModal';
import { DiscoverView } from './components/DiscoverView';
import { ProfileView } from './components/ProfileView';

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [feedFilter, setFeedFilter] = useState<FeedFilter>('foryou');
  const [discoverQuery, setDiscoverQuery] = useState('');

  const [reels, setReels] = useState<Reel[]>([]);
  const [feedLoading, setFeedLoading] = useState(true);
  const [activeReelIndex, setActiveReelIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(true);

  // Modals & Drawers
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('login');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [commentDrawerReel, setCommentDrawerReel] = useState<Reel | null>(null);

  // Desktop inline right-rail comments for the active reel
  const [railComments, setRailComments] = useState<ReelComment[]>([]);
  const [railCommentInput, setRailCommentInput] = useState('');
  const [railPosting, setRailPosting] = useState(false);

  // Toast feedback
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const feedContainerRef = useRef<HTMLDivElement | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const openAuth = useCallback((mode: AuthModalMode = 'login') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  // Load persisted session on startup
  useEffect(() => {
    api
      .getMe()
      .then((res) => setUser(res.user))
      .catch(() => {})
      .finally(() => setAuthReady(true));
  }, []);

  // Fetch reels feed
  const fetchFeed = useCallback(async (tab: FeedFilter) => {
    setFeedLoading(true);
    try {
      const res = await api.getReels({ tab });
      setReels(res.reels);
      setActiveReelIndex(0);
      if (feedContainerRef.current) {
        feedContainerRef.current.scrollTo({ top: 0 });
      }
    } catch {
      setReels([]);
    } finally {
      setFeedLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    fetchFeed(feedFilter);
  }, [authReady, feedFilter, user?.id, fetchFeed]);

  // Stop Web Audio when leaving home feed or opening create modal
  useEffect(() => {
    if (activeTab !== 'home' || createModalOpen) {
      appyAudio.stop();
    }
  }, [activeTab, createModalOpen]);

  const activeReel = reels[activeReelIndex] || null;

  // Load comments for desktop right rail when active reel changes
  useEffect(() => {
    if (!activeReel || activeTab !== 'home') {
      setRailComments([]);
      return;
    }
    let cancelled = false;
    api
      .getComments(activeReel.id)
      .then((res) => {
        if (!cancelled) setRailComments(res.comments);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeReel?.id, activeTab]);

  // Track active reel on vertical snap scroll
  const handleFeedScroll = () => {
    const el = feedContainerRef.current;
    if (!el || el.clientHeight === 0) return;
    const idx = Math.round(el.scrollTop / el.clientHeight);
    if (idx !== activeReelIndex && idx >= 0 && idx < reels.length) {
      setActiveReelIndex(idx);
    }
  };

  const scrollToReel = useCallback(
    (index: number) => {
      const el = feedContainerRef.current;
      if (!el || index < 0 || index >= reels.length) return;
      el.scrollTo({ top: index * el.clientHeight, behavior: 'smooth' });
      setActiveReelIndex(index);
    },
    [reels.length]
  );

  // Keyboard navigation on desktop (ArrowUp / ArrowDown / M)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeTab !== 'home' || authModalOpen || createModalOpen || commentDrawerReel) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        scrollToReel(Math.min(reels.length - 1, activeReelIndex + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        scrollToReel(Math.max(0, activeReelIndex - 1));
      } else if (e.key.toLowerCase() === 'm') {
        setIsMuted((m) => !m);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, authModalOpen, createModalOpen, commentDrawerReel, activeReelIndex, reels.length, scrollToReel]);

  // Actions
  const handleLike = async (reelId: string) => {
    if (!user) {
      openAuth('login');
      return;
    }
    // Optimistic update
    setReels((prev) =>
      prev.map((r) =>
        r.id === reelId
          ? {
              ...r,
              isLiked: !r.isLiked,
              likesCount: r.likesCount + (r.isLiked ? -1 : 1),
            }
          : r
      )
    );
    try {
      const res = await api.toggleLike(reelId);
      setReels((prev) =>
        prev.map((r) =>
          r.id === reelId ? { ...r, isLiked: res.isLiked, likesCount: res.likesCount } : r
        )
      );
    } catch {
      fetchFeed(feedFilter);
    }
  };

  const handleFollow = async (authorId: string) => {
    if (!user) {
      openAuth('login');
      return;
    }
    if (authorId === user.id) return;

    try {
      const res = await api.toggleFollow(authorId);
      setReels((prev) =>
        prev.map((r) =>
          r.author.id === authorId
            ? { ...r, author: { ...r.author, isFollowing: res.isFollowing } }
            : r
        )
      );
      setUser((prev) =>
        prev
          ? {
              ...prev,
              followingCount: Math.max(0, prev.followingCount + (res.isFollowing ? 1 : -1)),
            }
          : prev
      );
      showToast(res.isFollowing ? 'Creator followed!' : 'Unfollowed creator');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Could not update follow.');
    }
  };

  const handleShare = async (reel: Reel) => {
    const shareUrl = `${window.location.origin}/?reel=${encodeURIComponent(reel.id)}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        showToast('Reel link copied to clipboard!');
      } else {
        showToast('Ready to share this অ্যাপী reel!');
      }
      const res = await api.incrementShare(reel.id);
      setReels((prev) =>
        prev.map((r) => (r.id === reel.id ? { ...r, sharesCount: res.sharesCount } : r))
      );
    } catch {
      showToast('Reel link ready to share!');
    }
  };

  const handleCommentCountChange = (reelId: string, count: number) => {
    setReels((prev) => prev.map((r) => (r.id === reelId ? { ...r, commentsCount: count } : r)));
    if (commentDrawerReel?.id === reelId) {
      setCommentDrawerReel((prev) => (prev ? { ...prev, commentsCount: count } : null));
    }
    if (activeReel?.id === reelId) {
      api
        .getComments(reelId)
        .then((res) => setRailComments(res.comments))
        .catch(() => {});
    }
  };

  const handleRailCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeReel) return;
    if (!user) {
      openAuth('login');
      return;
    }
    const content = railCommentInput.trim();
    if (!content || railPosting) return;
    setRailPosting(true);
    try {
      const res = await api.postComment(activeReel.id, content);
      setRailComments((prev) => [res.comment, ...prev]);
      setRailCommentInput('');
      handleCommentCountChange(activeReel.id, res.commentsCount);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Could not post comment.');
    } finally {
      setRailPosting(false);
    }
  };

  const handleOpenCreate = () => {
    if (!user) {
      showToast('Sign in to record or publish reels on অ্যাপী');
      openAuth('signup');
      return;
    }
    setCreateModalOpen(true);
  };

  const handleReelPublished = (newReel: Reel) => {
    setActiveTab('home');
    setFeedFilter('foryou');
    setReels((prev) => [newReel, ...prev.filter((r) => r.id !== newReel.id)]);
    setActiveReelIndex(0);
    setUser((prev) => (prev ? { ...prev, reelsCount: prev.reelsCount + 1 } : prev));
    window.setTimeout(() => {
      feedContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    }, 60);
    showToast('আপনার রিল প্রকাশিত হয়েছে! Reel published live.');
  };

  const handleSelectReelFromGrid = (reel: Reel) => {
    setActiveTab('home');
    setFeedFilter('foryou');
    setReels((prev) => {
      const existsIdx = prev.findIndex((r) => r.id === reel.id);
      if (existsIdx >= 0) {
        window.setTimeout(() => scrollToReel(existsIdx), 60);
        return prev;
      }
      window.setTimeout(() => scrollToReel(0), 60);
      return [reel, ...prev];
    });
  };

  const handleLogout = async () => {
    await api.logout().catch(() => {});
    setUser(null);
    showToast('Signed out successfully');
  };

  const handleHashtagClick = (tag: string) => {
    setDiscoverQuery(tag);
    setActiveTab('discover');
  };

  return (
    <div className="relative w-full h-dvh bg-[#09090D] text-zinc-50 flex overflow-hidden">
      {/* Branded Splash Screen */}
      <AnimatePresence>
        {showSplash && <SplashScreen onFinish={() => setShowSplash(false)} />}
      </AnimatePresence>

      {/* DESKTOP LEFT NAVIGATION RAIL */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 border-r border-white/8 bg-[#0C0C12] p-5 justify-between z-20">
        <div className="space-y-7">
          <button
            type="button"
            onClick={() => {
              setActiveTab('home');
              setFeedFilter('foryou');
            }}
            className="text-left focus-visible:outline-none"
          >
            <AppyLogo variant="nav" />
          </button>

          <nav className="space-y-1.5" aria-label="Primary navigation">
            <button
              type="button"
              onClick={() => {
                setActiveTab('home');
                setFeedFilter('foryou');
              }}
              className={`w-full h-11 px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'home' && feedFilter === 'foryou'
                  ? 'bg-[#FF2D6B]/14 text-[#FF578A]'
                  : 'text-zinc-300 hover:bg-white/6 hover:text-white'
              }`}
            >
              <Home className="w-5 h-5" />
              <span>For You · হোম</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('home');
                setFeedFilter('following');
              }}
              className={`w-full h-11 px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'home' && feedFilter === 'following'
                  ? 'bg-[#00F0FF]/12 text-[#00F0FF]'
                  : 'text-zinc-300 hover:bg-white/6 hover:text-white'
              }`}
            >
              <Users className="w-5 h-5" />
              <span>Following</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('discover')}
              className={`w-full h-11 px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'discover'
                  ? 'bg-white/10 text-white'
                  : 'text-zinc-300 hover:bg-white/6 hover:text-white'
              }`}
            >
              <Compass className="w-5 h-5" />
              <span>Discover · এক্সপ্লোর</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`w-full h-11 px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'profile'
                  ? 'bg-white/10 text-white'
                  : 'text-zinc-300 hover:bg-white/6 hover:text-white'
              }`}
            >
              <UserIcon className="w-5 h-5" />
              <span>Profile · প্রোফাইল</span>
            </button>
          </nav>

          {/* Prominent Desktop Create CTA */}
          <button
            type="button"
            onClick={handleOpenCreate}
            className="w-full h-12 rounded-xl bg-gradient-to-r from-[#FF2D6B] to-[#FF4A80] hover:brightness-110 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#FF2D6B]/25 transition-all active:scale-[0.98]"
          >
            <Plus className="w-5 h-5 stroke-[2.5]" />
            <span>রিল পোস্ট করুন · Create</span>
          </button>
        </div>

        {/* Bottom Account Panel */}
        <div className="pt-4 border-t border-white/8">
          {user ? (
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className="w-full p-2.5 rounded-xl hover:bg-white/6 flex items-center gap-3 transition-colors text-left"
            >
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                style={{ backgroundColor: user.avatarColor }}
              >
                {user.avatarInitials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-white truncate">{user.displayName}</div>
                <div className="text-xs text-zinc-400 truncate">@{user.username}</div>
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openAuth('login')}
              className="w-full h-11 rounded-xl bg-white/8 hover:bg-white/14 text-sm font-semibold text-white flex items-center justify-center gap-2 transition-colors"
            >
              <LogIn className="w-4 h-4 text-[#00F0FF]" />
              <span>লগইন · Sign In</span>
            </button>
          )}
        </div>
      </aside>

      {/* CENTER MAIN CONTENT AREA */}
      <main className="relative flex-1 min-w-0 h-full overflow-hidden">
        {activeTab === 'home' && (
          <div className="relative w-full h-full">
            {/* Mobile Transparent Floating Top Bar (compact height <= 52px) */}
            <header className="lg:hidden fixed top-0 inset-x-0 z-30 h-14 px-4 flex items-center justify-between pointer-events-none">
              <div className="pointer-events-auto">
                <AppyLogo variant="mark" />
              </div>

              <div className="pointer-events-auto flex items-center gap-5">
                <button
                  type="button"
                  onClick={() => setFeedFilter('following')}
                  className={`relative py-1 text-sm font-bold transition-colors whitespace-nowrap ${
                    feedFilter === 'following'
                      ? 'text-white'
                      : 'text-zinc-300/75 hover:text-white'
                  }`}
                >
                  Following
                  {feedFilter === 'following' && (
                    <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-6 h-[2.5px] rounded-full bg-[#00F0FF]" />
                  )}
                </button>
                <span className="text-white/25 text-xs" aria-hidden="true">|</span>
                <button
                  type="button"
                  onClick={() => setFeedFilter('foryou')}
                  className={`relative py-1 text-sm font-bold transition-colors whitespace-nowrap ${
                    feedFilter === 'foryou'
                      ? 'text-white'
                      : 'text-zinc-300/75 hover:text-white'
                  }`}
                >
                  For You
                  {feedFilter === 'foryou' && (
                    <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-6 h-[2.5px] rounded-full bg-[#FF2D6B]" />
                  )}
                </button>
              </div>

              <div className="pointer-events-auto">
                {user ? (
                  <button
                    type="button"
                    onClick={() => setActiveTab('profile')}
                    aria-label="Open profile"
                    className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white border border-white/30"
                    style={{ backgroundColor: user.avatarColor }}
                  >
                    {user.avatarInitials}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => openAuth('login')}
                    className="px-3 py-1.5 rounded-lg bg-[#FF2D6B] text-xs font-bold text-white shadow-md whitespace-nowrap"
                  >
                    Login
                  </button>
                )}
              </div>
            </header>

            {/* Desktop Up/Down Feed Navigation Arrows */}
            {reels.length > 1 && (
              <div className="hidden lg:flex flex-col gap-2.5 absolute right-5 top-1/2 -translate-y-1/2 z-20">
                <button
                  type="button"
                  disabled={activeReelIndex <= 0}
                  onClick={() => scrollToReel(activeReelIndex - 1)}
                  aria-label="Previous reel"
                  className="w-11 h-11 rounded-full bg-[#151520] hover:bg-[#1E1E2E] disabled:opacity-30 border border-white/10 text-white flex items-center justify-center transition-colors"
                >
                  <ChevronUp className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  disabled={activeReelIndex >= reels.length - 1}
                  onClick={() => scrollToReel(activeReelIndex + 1)}
                  aria-label="Next reel"
                  className="w-11 h-11 rounded-full bg-[#151520] hover:bg-[#1E1E2E] disabled:opacity-30 border border-white/10 text-white flex items-center justify-center transition-colors"
                >
                  <ChevronDown className="w-5 h-5" />
                </button>
              </div>
            )}

            {/* Vertical Snap-Scroll Reels Container */}
            {feedLoading ? (
              <div className="w-full h-full flex items-center justify-center">
                <div className="flex flex-col items-center gap-3 text-zinc-400">
                  <div className="w-10 h-10 rounded-full border-2 border-[#FF2D6B] border-t-transparent animate-spin" />
                  <span className="text-xs font-medium">Loading অ্যাপী Reels...</span>
                </div>
              </div>
            ) : reels.length === 0 ? (
              <div className="w-full h-full flex items-center justify-center p-6">
                <div className="max-w-sm text-center space-y-4 rounded-3xl bg-[#12121A] border border-white/10 p-7">
                  <Users className="w-10 h-10 text-[#00F0FF] mx-auto" />
                  <h2 className="text-lg font-bold text-white">
                    {feedFilter === 'following'
                      ? user
                        ? 'আপনি এখনও কাউকে ফলো করেননি'
                        : 'Sign in to view Following'
                      : 'No reels yet'}
                  </h2>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    {feedFilter === 'following'
                      ? user
                        ? 'Follow creators in the For You feed to see their latest reels right here.'
                        : 'Log in with your mobile number to follow creators and customize your feed.'
                      : 'Be the first to publish a short reel on অ্যাপী!'}
                  </p>
                  <div className="flex items-center justify-center gap-2 pt-1">
                    {feedFilter === 'following' && !user ? (
                      <button
                        type="button"
                        onClick={() => openAuth('login')}
                        className="px-4 py-2.5 rounded-xl bg-[#FF2D6B] text-xs font-bold text-white"
                      >
                        লগইন করুন · Log In
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setFeedFilter('foryou')}
                        className="px-4 py-2.5 rounded-xl bg-[#FF2D6B] text-xs font-bold text-white"
                      >
                        Explore For You
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div
                ref={feedContainerRef}
                onScroll={handleFeedScroll}
                className="w-full h-full overflow-y-scroll snap-y snap-mandatory no-scrollbar"
              >
                {reels.map((reel, idx) => (
                  <ReelCard
                    key={reel.id}
                    reel={reel}
                    isActive={activeTab === 'home' && idx === activeReelIndex && !createModalOpen}
                    isMuted={isMuted}
                    currentUserId={user?.id ?? null}
                    onToggleMute={() => setIsMuted((m) => !m)}
                    onLike={handleLike}
                    onOpenComments={(r) => setCommentDrawerReel(r)}
                    onShare={handleShare}
                    onFollow={handleFollow}
                    onHashtagClick={handleHashtagClick}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'discover' && (
          <DiscoverView initialQuery={discoverQuery} onSelectReel={handleSelectReelFromGrid} />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            user={user}
            onOpenAuth={(mode) => openAuth(mode)}
            onOpenCreate={handleOpenCreate}
            onLogout={handleLogout}
            onUserUpdated={(updated) => {
              setUser(updated);
              showToast('Profile updated');
            }}
            onSelectReel={handleSelectReelFromGrid}
            onReelDeleted={(reelId) => {
              setReels((prev) => prev.filter((r) => r.id !== reelId));
              setUser((prev) => (prev ? { ...prev, reelsCount: Math.max(0, prev.reelsCount - 1) } : prev));
              showToast('Reel deleted');
            }}
          />
        )}
      </main>

      {/* DESKTOP WIDE RIGHT CONTEXT PANEL (Creator Spotlight & Live Comments) */}
      {activeTab === 'home' && activeReel && (
        <aside className="hidden xl:flex flex-col w-[340px] shrink-0 border-l border-white/8 bg-[#0C0C12] h-full overflow-hidden z-20">
          {/* Creator Card */}
          <div className="p-5 border-b border-white/8 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-11 h-11 rounded-full flex items-center justify-center text-sm font-bold text-white shrink-0"
                  style={{ backgroundColor: activeReel.author.avatarColor }}
                >
                  {activeReel.author.avatarInitials}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold text-white truncate">
                      {activeReel.author.displayName}
                    </span>
                    {activeReel.author.isVerified && (
                      <BadgeCheck className="w-4 h-4 text-[#00F0FF] shrink-0" />
                    )}
                  </div>
                  <div className="text-xs text-zinc-400 truncate">@{activeReel.author.username}</div>
                </div>
              </div>
              {user?.id !== activeReel.author.id && (
                <button
                  type="button"
                  onClick={() => handleFollow(activeReel.author.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    activeReel.author.isFollowing
                      ? 'bg-white/10 text-zinc-200 hover:bg-white/15'
                      : 'bg-[#FF2D6B] text-white hover:bg-[#ff185e]'
                  }`}
                >
                  {activeReel.author.isFollowing ? 'Following' : 'Follow'}
                </button>
              )}
            </div>

            <p className="text-sm text-zinc-200 leading-relaxed">{activeReel.caption}</p>

            <div className="flex items-center gap-2 text-xs text-zinc-400 pt-1">
              <Music2 className="w-3.5 h-3.5 text-[#00F0FF] shrink-0" />
              <span className="truncate">{activeReel.soundName}</span>
            </div>

            <div className="flex items-center gap-4 text-xs text-zinc-400 pt-1">
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Heart className="w-3.5 h-3.5 text-[#FF2D6B]" />
                {formatCompactCount(activeReel.likesCount)} likes
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <MessageCircle className="w-3.5 h-3.5 text-[#00F0FF]" />
                {formatCompactCount(activeReel.commentsCount)} comments
              </span>
            </div>
          </div>

          {/* Inline Live Comments Stream */}
          <div className="flex items-center justify-between px-5 py-3 border-b border-white/6">
            <h3 className="text-xs font-bold text-zinc-300">Live Comments · মন্তব্য</h3>
            <button
              type="button"
              onClick={() => setCommentDrawerReel(activeReel)}
              className="text-xs font-semibold text-[#00F0FF] hover:underline"
            >
              Expand
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            {railComments.length === 0 ? (
              <p className="text-xs text-zinc-500 text-center py-8">
                No comments yet. Start the conversation below!
              </p>
            ) : (
              railComments.map((c) => (
                <div key={c.id} className="flex items-start gap-2.5">
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0"
                    style={{ backgroundColor: c.author.avatarColor }}
                  >
                    {c.author.avatarInitials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                      <span className="font-semibold text-zinc-200 truncate">@{c.author.username}</span>
                      <span aria-hidden="true">·</span>
                      <span className="shrink-0">{formatRelativeTime(c.createdAt)}</span>
                    </div>
                    <p className="text-xs text-zinc-200 leading-relaxed mt-0.5 break-words">
                      {c.content}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Inline Comment Composer */}
          <form
            onSubmit={handleRailCommentSubmit}
            className="p-3.5 border-t border-white/8 bg-[#09090D] flex items-center gap-2"
          >
            <input
              type="text"
              value={railCommentInput}
              onChange={(e) => setRailCommentInput(e.target.value)}
              onFocus={() => {
                if (!user) openAuth('login');
              }}
              maxLength={300}
              placeholder={user ? 'মন্তব্য লিখুন...' : 'Sign in to comment...'}
              className="flex-1 h-10 px-3.5 rounded-xl bg-[#151520] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00F0FF]/60"
            />
            <button
              type="submit"
              disabled={railPosting || !railCommentInput.trim()}
              aria-label="Post comment"
              className="w-10 h-10 rounded-xl bg-[#FF2D6B] hover:bg-[#ff185e] disabled:opacity-40 text-white flex items-center justify-center shrink-0 transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </aside>
      )}

      {/* MOBILE FIXED BOTTOM NAVIGATION BAR */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-[62px] bg-[#09090D]/92 backdrop-blur-md border-t border-white/10 grid grid-cols-5 items-center px-1"
      >
        <button
          type="button"
          onClick={() => {
            setActiveTab('home');
            setFeedFilter('foryou');
          }}
          className={`flex flex-col items-center justify-center min-h-[48px] transition-colors ${
            activeTab === 'home' && feedFilter === 'foryou' ? 'text-white' : 'text-zinc-500'
          }`}
        >
          <Home className="w-5 h-5" />
          <span className="text-[10px] font-semibold mt-0.5">Home</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('discover')}
          className={`flex flex-col items-center justify-center min-h-[48px] transition-colors ${
            activeTab === 'discover' ? 'text-white' : 'text-zinc-500'
          }`}
        >
          <Compass className="w-5 h-5" />
          <span className="text-[10px] font-semibold mt-0.5">Discover</span>
        </button>

        {/* Signature TikTok-Style Prominent "+" Create Button */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={handleOpenCreate}
            aria-label="Create new reel"
            className="relative w-12 h-9 flex items-center justify-center active:scale-92 transition-transform"
          >
            <span className="absolute left-0 inset-y-0 w-10 rounded-xl bg-[#00F0FF]" />
            <span className="absolute right-0 inset-y-0 w-10 rounded-xl bg-[#FF2D6B]" />
            <span className="relative z-10 w-10 h-9 rounded-xl bg-white text-[#09090D] flex items-center justify-center shadow-md">
              <Plus className="w-5 h-5 stroke-[3]" />
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setActiveTab('home');
            setFeedFilter('following');
          }}
          className={`flex flex-col items-center justify-center min-h-[48px] transition-colors ${
            activeTab === 'home' && feedFilter === 'following' ? 'text-[#00F0FF]' : 'text-zinc-500'
          }`}
        >
          <Users className="w-5 h-5" />
          <span className="text-[10px] font-semibold mt-0.5">Following</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className={`flex flex-col items-center justify-center min-h-[48px] transition-colors ${
            activeTab === 'profile' ? 'text-[#FF2D6B]' : 'text-zinc-500'
          }`}
        >
          <UserIcon className="w-5 h-5" />
          <span className="text-[10px] font-semibold mt-0.5">Profile</span>
        </button>
      </nav>

      {/* MODALS & DRAWERS */}
      <CommentDrawer
        reel={commentDrawerReel}
        currentUser={user}
        onClose={() => setCommentDrawerReel(null)}
        onRequireAuth={() => openAuth('login')}
        onCommentCountChange={handleCommentCountChange}
      />

      <AuthModal
        isOpen={authModalOpen}
        initialMode={authModalMode}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(authedUser) => {
          setUser(authedUser);
          showToast(`স্বাগতম, ${authedUser.displayName}!`);
        }}
      />

      <CreateReelModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onPublished={handleReelPublished}
      />

      {/* FLOATING TOAST NOTIFICATION */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#1A1A28] border border-white/15 text-xs font-semibold text-white shadow-2xl whitespace-nowrap"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
