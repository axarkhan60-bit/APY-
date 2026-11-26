import React, { useRef, useState } from 'react';
import {
  Heart,
  MessageCircle,
  Share2,
  Music2,
  Play,
  Volume2,
  VolumeX,
  Check,
  Plus,
  BadgeCheck,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import type { Reel } from '../types';
import { formatCompactCount } from '../lib/mediaConfig';
import { KineticVideoCanvas } from './KineticVideoCanvas';

interface ReelCardProps {
  reel: Reel;
  isActive: boolean;
  isMuted: boolean;
  currentUserId: string | null;
  onToggleMute: () => void;
  onLike: (reelId: string) => void;
  onOpenComments: (reel: Reel) => void;
  onShare: (reel: Reel) => void;
  onFollow: (authorId: string) => void;
  onHashtagClick: (tag: string) => void;
}

interface FloatingHeart {
  id: number;
  x: number;
  y: number;
  rotate: number;
}

export const ReelCard: React.FC<ReelCardProps> = ({
  reel,
  isActive,
  isMuted,
  currentUserId,
  onToggleMute,
  onLike,
  onOpenComments,
  onShare,
  onFollow,
  onHashtagClick,
}) => {
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [hearts, setHearts] = useState<FloatingHeart[]>([]);
  const lastTapRef = useRef<number>(0);
  const tapTimerRef = useRef<number | null>(null);

  const isOwnReel = currentUserId === reel.userId;

  const spawnHeart = (clientX: number, clientY: number, container: HTMLElement) => {
    const rect = container.getBoundingClientRect();
    const id = Date.now() + Math.random();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const rotate = (Math.random() - 0.5) * 32;
    setHearts((prev) => [...prev, { id, x, y, rotate }]);
    window.setTimeout(() => {
      setHearts((prev) => prev.filter((h) => h.id !== id));
    }, 850);
  };

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const now = Date.now();
    const target = e.currentTarget;
    if (now - lastTapRef.current < 270) {
      // Double tap -> Like!
      if (tapTimerRef.current) {
        window.clearTimeout(tapTimerRef.current);
        tapTimerRef.current = null;
      }
      spawnHeart(e.clientX, e.clientY, target);
      if (!reel.isLiked) {
        onLike(reel.id);
      }
    } else {
      tapTimerRef.current = window.setTimeout(() => {
        setIsPaused((prev) => !prev);
      }, 240);
    }
    lastTapRef.current = now;
  };

  const hashtagsList = reel.hashtags
    .split(/\s+/)
    .map((h) => h.trim())
    .filter((h) => h.startsWith('#'));

  return (
    <article className="relative w-full h-full snap-start snap-always flex items-center justify-center bg-[#09090D] overflow-hidden">
      {/* Main Interactive Video Surface */}
      <div
        onClick={handleStageClick}
        className="relative w-full h-full lg:max-w-[440px] lg:h-[calc(100%-24px)] lg:rounded-3xl overflow-hidden bg-[#101018] lg:border lg:border-white/10 lg:shadow-[0_24px_80px_rgba(0,0,0,0.65)] cursor-pointer"
      >
        <KineticVideoCanvas
          mediaType={reel.mediaType}
          videoUrl={reel.videoUrl}
          posterUrl={reel.posterUrl}
          filterId={reel.filterId}
          speed={reel.speed}
          trimStart={reel.trimStart}
          trimEnd={reel.trimEnd}
          duration={reel.duration}
          overlayText={reel.overlayText}
          overlayStyle={reel.overlayStyle}
          sceneMood={reel.sceneMood}
          soundId={reel.soundId}
          isActive={isActive}
          isPaused={isPaused}
          isMuted={isMuted}
          onProgress={setProgress}
        />

        {/* Top subtle gradient for top bar legibility */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/70 via-black/25 to-transparent" />

        {/* Bottom measured contrast scrim for caption & metadata */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />

        {/* Pause indicator center icon */}
        <AnimatePresence>
          {isPaused && (
            <motion.div
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 1.15, opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="pointer-events-none absolute inset-0 flex items-center justify-center z-20"
            >
              <div className="w-16 h-16 rounded-full bg-black/55 backdrop-blur-md flex items-center justify-center border border-white/15">
                <Play className="w-8 h-8 text-white fill-white ml-1" />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Double-tap floating coral hearts */}
        <AnimatePresence>
          {hearts.map((h) => (
            <motion.div
              key={h.id}
              initial={{ scale: 0.4, opacity: 0.95, y: 0, rotate: h.rotate }}
              animate={{ scale: 1.45, opacity: 0, y: -90 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
              style={{ left: h.x - 36, top: h.y - 36 }}
              className="pointer-events-none absolute z-30"
            >
              <Heart className="w-[72px] h-[72px] text-[#FF2D6B] fill-[#FF2D6B] drop-shadow-[0_6px_20px_rgba(255,45,107,0.65)]" />
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Mute / Unmute floating control (top-right inside video frame) */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleMute();
          }}
          aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
          className="absolute top-16 lg:top-4 right-3.5 z-20 min-w-[44px] min-h-[44px] rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/10 flex items-center justify-center text-white transition-colors"
        >
          {isMuted ? <VolumeX className="w-5 h-5 text-zinc-200" /> : <Volume2 className="w-5 h-5 text-[#00F0FF]" />}
        </button>

        {/* Right-Side Vertical Action Column */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute right-2.5 bottom-20 lg:bottom-6 z-20 flex flex-col items-center gap-4"
        >
          {/* Creator Avatar + Quick Follow Badge */}
          <div className="relative flex flex-col items-center mb-1">
            <div
              className="w-12 h-12 rounded-full border-2 border-white flex items-center justify-center text-sm font-bold text-white shadow-lg"
              style={{ backgroundColor: reel.author.avatarColor }}
            >
              {reel.author.avatarInitials}
            </div>
            {!isOwnReel && (
              <button
                type="button"
                onClick={() => onFollow(reel.author.id)}
                aria-label={reel.author.isFollowing ? 'Following creator' : 'Follow creator'}
                className={`-mt-3 w-6 h-6 rounded-full flex items-center justify-center border-2 border-[#09090D] transition-transform active:scale-90 ${
                  reel.author.isFollowing
                    ? 'bg-[#00F0FF] text-[#09090D]'
                    : 'bg-[#FF2D6B] text-white'
                }`}
              >
                {reel.author.isFollowing ? (
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                ) : (
                  <Plus className="w-3.5 h-3.5 stroke-[3]" />
                )}
              </button>
            )}
          </div>

          {/* Like Button */}
          <button
            type="button"
            onClick={() => onLike(reel.id)}
            aria-label={reel.isLiked ? 'Unlike reel' : 'Like reel'}
            className="group flex flex-col items-center min-w-[46px] min-h-[46px] justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF2D6B] rounded-xl"
          >
            <motion.div
              whileTap={{ scale: 0.78 }}
              animate={reel.isLiked ? { scale: [1, 1.28, 1] } : { scale: 1 }}
              transition={{ duration: 0.25 }}
              className="w-11 h-11 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center group-hover:bg-black/60 transition-colors"
            >
              <Heart
                className={`w-6 h-6 transition-colors ${
                  reel.isLiked
                    ? 'text-[#FF2D6B] fill-[#FF2D6B] drop-shadow-[0_0_12px_rgba(255,45,107,0.7)]'
                    : 'text-white'
                }`}
              />
            </motion.div>
            <span className="mt-1 text-xs font-semibold text-white tabular-nums drop-shadow">
              {formatCompactCount(reel.likesCount)}
            </span>
          </button>

          {/* Comment Button */}
          <button
            type="button"
            onClick={() => onOpenComments(reel)}
            aria-label="Open comments"
            className="group flex flex-col items-center min-w-[46px] min-h-[46px] justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF] rounded-xl"
          >
            <motion.div
              whileTap={{ scale: 0.85 }}
              className="w-11 h-11 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center group-hover:bg-black/60 transition-colors"
            >
              <MessageCircle className="w-6 h-6 text-white" />
            </motion.div>
            <span className="mt-1 text-xs font-semibold text-white tabular-nums drop-shadow">
              {formatCompactCount(reel.commentsCount)}
            </span>
          </button>

          {/* Share Button */}
          <button
            type="button"
            onClick={() => onShare(reel)}
            aria-label="Share reel"
            className="group flex flex-col items-center min-w-[46px] min-h-[46px] justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-xl"
          >
            <motion.div
              whileTap={{ scale: 0.85 }}
              className="w-11 h-11 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center group-hover:bg-black/60 transition-colors"
            >
              <Share2 className="w-6 h-6 text-white" />
            </motion.div>
            <span className="mt-1 text-xs font-semibold text-white tabular-nums drop-shadow">
              {formatCompactCount(reel.sharesCount)}
            </span>
          </button>

          {/* Spinning Audio Vinyl Disc */}
          <div
            className={`mt-1 w-11 h-11 rounded-full bg-gradient-to-tr from-zinc-900 via-zinc-700 to-zinc-900 border-[3px] border-zinc-800 flex items-center justify-center shadow-lg ${
              isActive && !isPaused ? 'animate-vinyl' : 'animate-vinyl-paused'
            }`}
          >
            <div
              className="w-5 h-5 rounded-full flex items-center justify-center border border-white/25"
              style={{ backgroundColor: reel.author.avatarColor }}
            >
              <div className="w-1.5 h-1.5 rounded-full bg-[#09090D]" />
            </div>
          </div>
        </div>

        {/* Bottom-Left Creator Info, Caption, Hashtags & Sound Ticker */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute left-4 right-20 bottom-20 lg:bottom-5 z-20 flex flex-col gap-2 text-left"
        >
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-[15px] text-white tracking-tight drop-shadow">
              @{reel.author.username}
            </span>
            {reel.author.isVerified && (
              <BadgeCheck className="w-4 h-4 text-[#00F0FF] shrink-0" />
            )}
            {!isOwnReel && (
              <button
                type="button"
                onClick={() => onFollow(reel.author.id)}
                className={`ml-1 px-3 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  reel.author.isFollowing
                    ? 'bg-white/15 text-zinc-100 hover:bg-white/25'
                    : 'bg-[#FF2D6B] text-white hover:bg-[#ff185e]'
                }`}
              >
                {reel.author.isFollowing ? 'Following' : 'Follow'}
              </button>
            )}
          </div>

          <p className="text-[14px] leading-snug text-zinc-100 drop-shadow line-clamp-3">
            {reel.caption}
          </p>

          {hashtagsList.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] font-semibold text-[#00F0FF]/95">
              {hashtagsList.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onHashtagClick(tag)}
                  className="hover:underline focus-visible:outline-none focus-visible:underline"
                >
                  {tag}
                </button>
              ))}
            </div>
          )}

          {/* Audio Track Marquee */}
          <div className="flex items-center gap-2 text-xs text-zinc-200/95 pt-0.5">
            <Music2 className="w-3.5 h-3.5 text-[#FF2D6B] shrink-0" />
            <div className="overflow-hidden max-w-[210px] whitespace-nowrap">
              <div className={`inline-flex gap-6 ${isActive && !isPaused ? 'animate-marquee' : ''}`}>
                <span>{reel.soundName}</span>
                <span aria-hidden="true">{reel.soundName}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom thin video playback progress bar */}
        <div className="pointer-events-none absolute inset-x-0 bottom-[62px] lg:bottom-0 h-[3px] bg-white/15 z-20">
          <div
            className="h-full bg-gradient-to-r from-[#00F0FF] to-[#FF2D6B] transition-[width] duration-100 ease-linear"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
      </div>
    </article>
  );
};
