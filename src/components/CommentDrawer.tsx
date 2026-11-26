import React, { useEffect, useState } from 'react';
import { X, Send, Trash2, BadgeCheck, MessageCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import type { Reel, ReelComment, UserProfile } from '../types';
import { api } from '../lib/api';
import { formatCompactCount, formatRelativeTime } from '../lib/mediaConfig';

interface CommentDrawerProps {
  reel: Reel | null;
  currentUser: UserProfile | null;
  onClose: () => void;
  onRequireAuth: () => void;
  onCommentCountChange: (reelId: string, count: number) => void;
}

const QUICK_EMOJIS = ['🔥', '❤️', '😍', '👏', '😂', '🎵'];

export const CommentDrawer: React.FC<CommentDrawerProps> = ({
  reel,
  currentUser,
  onClose,
  onRequireAuth,
  onCommentCountChange,
}) => {
  const [comments, setComments] = useState<ReelComment[]>([]);
  const [loading, setLoading] = useState(false);
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!reel) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    api
      .getComments(reel.id)
      .then((res) => {
        if (!cancelled) setComments(res.comments);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load comments.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reel?.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reel) return;
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    const trimmed = text.trim();
    if (!trimmed || submitting) return;

    setSubmitting(true);
    setError('');
    try {
      const res = await api.postComment(reel.id, trimmed);
      setComments((prev) => [res.comment, ...prev]);
      setText('');
      onCommentCountChange(reel.id, res.commentsCount);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not post comment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (commentId: string) => {
    if (!reel) return;
    try {
      const res = await api.deleteComment(commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      onCommentCountChange(reel.id, res.commentsCount);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not delete comment.');
    }
  };

  return (
    <AnimatePresence>
      {reel && (
        <div className="fixed inset-0 z-40 flex items-end lg:items-center lg:justify-end">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-xs"
          />

          {/* Sheet / Side Drawer */}
          <motion.section
            initial={{ y: '100%', opacity: 0.9 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.9 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            aria-label="Reel comments"
            className="relative z-10 w-full h-[72vh] lg:h-full lg:w-[400px] bg-[#12121A] border-t lg:border-t-0 lg:border-l border-white/10 rounded-t-3xl lg:rounded-none flex flex-col overflow-hidden shadow-2xl"
          >
            {/* Mobile grab handle */}
            <div className="lg:hidden flex justify-center pt-3 pb-1">
              <div className="w-10 h-1.5 rounded-full bg-zinc-700" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/8">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white">মন্তব্য · Comments</h2>
                <span className="text-xs font-medium text-zinc-400 tabular-nums">
                  {formatCompactCount(reel.commentsCount)}
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close comments"
                className="min-w-[40px] min-h-[40px] rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-300 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Comments List */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {loading ? (
                <div className="space-y-4">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="flex items-start gap-3 animate-pulse">
                      <div className="w-9 h-9 rounded-full bg-zinc-800 shrink-0" />
                      <div className="flex-1 space-y-2">
                        <div className="w-28 h-3 bg-zinc-800 rounded" />
                        <div className="w-4/5 h-3.5 bg-zinc-800 rounded" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : comments.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12 text-zinc-400">
                  <MessageCircle className="w-10 h-10 text-zinc-600 mb-3" />
                  <p className="text-sm font-medium text-zinc-300">এখনও কোনো মন্তব্য নেই</p>
                  <p className="text-xs text-zinc-500 mt-1">Be the first to drop a comment on this reel.</p>
                </div>
              ) : (
                comments.map((c) => (
                  <div key={c.id} className="flex items-start gap-3 group">
                    <div
                      className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 mt-0.5"
                      style={{ backgroundColor: c.author.avatarColor }}
                    >
                      {c.author.avatarInitials}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                        <span className="font-semibold text-zinc-200 truncate">
                          @{c.author.username}
                        </span>
                        {c.author.isVerified && (
                          <BadgeCheck className="w-3.5 h-3.5 text-[#00F0FF] shrink-0" />
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="shrink-0">{formatRelativeTime(c.createdAt)}</span>
                      </div>
                      <p className="text-sm text-zinc-100 leading-relaxed mt-1 break-words">
                        {c.content}
                      </p>
                    </div>
                    {currentUser && currentUser.id === c.userId && (
                      <button
                        type="button"
                        onClick={() => handleDelete(c.id)}
                        aria-label="Delete comment"
                        className="min-w-[36px] min-h-[36px] rounded-lg text-zinc-500 hover:text-[#FF2D6B] hover:bg-white/5 flex items-center justify-center transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Error Banner */}
            {error && (
              <div className="px-5 py-2 text-xs text-[#FF6B8B] bg-[#FF2D6B]/10 border-t border-[#FF2D6B]/20">
                {error}
              </div>
            )}

            {/* Quick Emoji Row + Input Composer */}
            <div className="border-t border-white/8 bg-[#0E0E15] px-4 py-3 pb-safe">
              <div className="flex items-center gap-2 mb-2.5 overflow-x-auto no-scrollbar">
                {QUICK_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setText((prev) => `${prev}${emoji}`)}
                    className="min-w-[36px] min-h-[32px] rounded-lg bg-white/5 hover:bg-white/10 text-base flex items-center justify-center transition-colors"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
              <form onSubmit={handleSubmit} className="flex items-center gap-2">
                <input
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onFocus={() => {
                    if (!currentUser) onRequireAuth();
                  }}
                  maxLength={300}
                  placeholder={
                    currentUser
                      ? 'মন্তব্য লিখুন... (Add a comment)'
                      : 'Sign in to post a comment...'
                  }
                  className="flex-1 h-11 px-4 rounded-xl bg-[#1A1A25] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00F0FF]/60"
                />
                <button
                  type="submit"
                  disabled={submitting || !text.trim()}
                  aria-label="Send comment"
                  className="min-w-[44px] h-11 px-3.5 rounded-xl bg-[#FF2D6B] hover:bg-[#ff185e] disabled:opacity-40 disabled:pointer-events-none text-white flex items-center justify-center transition-colors"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </motion.section>
        </div>
      )}
    </AnimatePresence>
  );
};
