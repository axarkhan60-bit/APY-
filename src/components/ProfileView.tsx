import React, { useEffect, useState } from 'react';
import {
  LogOut,
  Plus,
  Heart,
  Film,
  Trash2,
  Edit3,
  Check,
  X,
  BadgeCheck,
  Phone,
} from 'lucide-react';
import type { Reel, UserProfile } from '../types';
import { api } from '../lib/api';
import { formatCompactCount } from '../lib/mediaConfig';
import { AppyLogo } from './AppyLogo';

interface ProfileViewProps {
  user: UserProfile | null;
  onOpenAuth: (mode: 'login' | 'signup') => void;
  onOpenCreate: () => void;
  onLogout: () => void;
  onUserUpdated: (user: UserProfile) => void;
  onSelectReel: (reel: Reel) => void;
  onReelDeleted: (reelId: string) => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  onOpenAuth,
  onOpenCreate,
  onLogout,
  onUserUpdated,
  onSelectReel,
  onReelDeleted,
}) => {
  const [subTab, setSubTab] = useState<'my' | 'liked'>('my');
  const [reels, setReels] = useState<Reel[]>([]);
  const [loading, setLoading] = useState(false);

  // Inline profile editing
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(user?.displayName || '');
  const [editBio, setEditBio] = useState(user?.bio || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    setEditName(user.displayName);
    setEditBio(user.bio);
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setLoading(true);
    const req =
      subTab === 'my'
        ? api.getReels({ userId: user.id })
        : api.getReels({ liked: true });

    req
      .then((res) => {
        if (!cancelled) setReels(res.reels);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.id, subTab, user?.reelsCount, user?.totalLikes]);

  const handleSaveProfile = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const res = await api.updateProfile({ displayName: editName, bio: editBio });
      onUserUpdated(res.user);
      setEditing(false);
    } catch {
      // keep form open
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteReel = async (e: React.MouseEvent, reelId: string) => {
    e.stopPropagation();
    try {
      await api.deleteReel(reelId);
      setReels((prev) => prev.filter((r) => r.id !== reelId));
      onReelDeleted(reelId);
    } catch {
      // ignore
    }
  };

  if (!user) {
    return (
      <div className="w-full h-full flex items-center justify-center p-6 pb-24 lg:pb-10">
        <div className="w-full max-w-md rounded-3xl bg-[#12121A] border border-white/10 p-8 text-center space-y-5">
          <div className="flex justify-center">
            <AppyLogo variant="header" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-white">আপনার প্রোফাইল · Sign in to অ্যাপী</h1>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Sign in with your mobile number to publish reels, follow creators, save likes, and join comments.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="flex-1 h-12 rounded-xl bg-[#FF2D6B] hover:bg-[#ff185e] text-white font-semibold text-sm transition-colors"
            >
              লগইন · Log In
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('signup')}
              className="flex-1 h-12 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-sm transition-colors"
            >
              সাইন আপ · Sign Up
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full overflow-y-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 lg:pb-10">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Profile Header Card */}
        <section className="rounded-3xl bg-[#12121A] border border-white/8 p-6 sm:p-7">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
            <div
              className="w-20 h-20 rounded-full flex items-center justify-center text-2xl font-bold text-white border-2 border-white/20 shrink-0 shadow-lg"
              style={{ backgroundColor: user.avatarColor }}
            >
              {user.avatarInitials}
            </div>

            <div className="flex-1 text-center sm:text-left min-w-0 space-y-2">
              {editing ? (
                <div className="space-y-2.5 max-w-md">
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    maxLength={40}
                    className="w-full h-10 px-3 rounded-xl bg-[#1A1A25] border border-white/15 text-sm text-white focus:outline-none focus:border-[#00F0FF]"
                  />
                  <textarea
                    rows={2}
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    maxLength={160}
                    placeholder="Write a short bio..."
                    className="w-full p-3 rounded-xl bg-[#1A1A25] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00F0FF] resize-none"
                  />
                  <div className="flex items-center gap-2 justify-center sm:justify-start">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSaveProfile}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00F0FF] text-[#09090D] text-xs font-bold"
                    >
                      <Check className="w-3.5 h-3.5" /> Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 text-zinc-300 text-xs font-semibold"
                    >
                      <X className="w-3.5 h-3.5" /> Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-center sm:justify-start gap-2">
                    <h1 className="text-xl font-bold text-white truncate">{user.displayName}</h1>
                    {user.isVerified && <BadgeCheck className="w-5 h-5 text-[#00F0FF]" />}
                  </div>
                  <div className="flex items-center justify-center sm:justify-start gap-2 text-xs text-zinc-400">
                    <span>@{user.username}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Phone className="w-3 h-3" />
                      {user.mobileMasked}
                    </span>
                  </div>
                  {user.bio && <p className="text-sm text-zinc-300 max-w-lg">{user.bio}</p>}
                </>
              )}

              {/* Numeric Stats Row */}
              <div className="flex items-center justify-center sm:justify-start gap-6 pt-2">
                <div>
                  <div className="text-lg font-bold text-white tabular-nums">
                    {formatCompactCount(user.followingCount)}
                  </div>
                  <div className="text-xs text-zinc-500">Following</div>
                </div>
                <div>
                  <div className="text-lg font-bold text-white tabular-nums">
                    {formatCompactCount(user.followersCount)}
                  </div>
                  <div className="text-xs text-zinc-500">Followers</div>
                </div>
                <div>
                  <div className="text-lg font-bold text-white tabular-nums">
                    {formatCompactCount(user.totalLikes)}
                  </div>
                  <div className="text-xs text-zinc-500">Likes</div>
                </div>
              </div>
            </div>

            {/* Profile Actions */}
            <div className="flex items-center gap-2 shrink-0">
              {!editing && (
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="h-10 px-3.5 rounded-xl bg-white/8 hover:bg-white/14 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5 transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit
                </button>
              )}
              <button
                type="button"
                onClick={onLogout}
                className="h-10 px-3.5 rounded-xl bg-[#FF2D6B]/12 hover:bg-[#FF2D6B]/20 text-xs font-semibold text-[#FF7B9E] inline-flex items-center gap-1.5 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </div>
        </section>

        {/* Tabs */}
        <div className="flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setSubTab('my')}
              className={`pb-3 text-sm font-semibold border-b-2 transition-colors inline-flex items-center gap-2 ${
                subTab === 'my'
                  ? 'border-[#FF2D6B] text-white'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Film className="w-4 h-4" />
              My Reels
            </button>
            <button
              type="button"
              onClick={() => setSubTab('liked')}
              className={`pb-3 text-sm font-semibold border-b-2 transition-colors inline-flex items-center gap-2 ${
                subTab === 'liked'
                  ? 'border-[#00F0FF] text-white'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Heart className="w-4 h-4" />
              Liked
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenCreate}
            className="mb-2 px-3.5 py-2 rounded-xl bg-[#FF2D6B] hover:bg-[#ff185e] text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            New Reel
          </button>
        </div>

        {/* Reels Grid */}
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
            {[1, 2, 3].map((n) => (
              <div key={n} className="aspect-[9/16] rounded-2xl bg-[#141420] animate-pulse" />
            ))}
          </div>
        ) : reels.length === 0 ? (
          <div className="py-16 text-center rounded-2xl bg-[#12121A] border border-white/8 space-y-3">
            <p className="text-sm font-semibold text-zinc-200">
              {subTab === 'my' ? 'আপনি এখনও কোনো রিল পোস্ট করেননি' : 'No liked reels yet'}
            </p>
            <p className="text-xs text-zinc-500">
              {subTab === 'my'
                ? 'Tap New Reel to record, upload, or customize a clip.'
                : 'Double-tap any reel in the feed to save it here.'}
            </p>
            {subTab === 'my' && (
              <button
                type="button"
                onClick={onOpenCreate}
                className="mt-2 px-4 py-2.5 rounded-xl bg-[#FF2D6B] text-white text-xs font-semibold"
              >
                Create Your First Reel
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
            {reels.map((reel) => (
              <div
                key={reel.id}
                onClick={() => onSelectReel(reel)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') onSelectReel(reel);
                }}
                className="group relative aspect-[9/16] rounded-2xl overflow-hidden bg-[#141420] border border-white/8 cursor-pointer"
              >
                <img
                  src={reel.posterUrl}
                  alt={reel.caption}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/25" />

                {subTab === 'my' && (
                  <button
                    type="button"
                    onClick={(e) => handleDeleteReel(e, reel.id)}
                    aria-label="Delete reel"
                    className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/60 hover:bg-[#FF2D6B] text-white flex items-center justify-center transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}

                <div className="absolute inset-x-3 bottom-3 space-y-1">
                  <p className="text-xs font-medium text-white line-clamp-2">{reel.caption}</p>
                  <div className="flex items-center gap-1 text-[11px] text-zinc-300 font-semibold tabular-nums">
                    <Heart className="w-3 h-3 text-[#FF2D6B] fill-[#FF2D6B]" />
                    {formatCompactCount(reel.likesCount)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
