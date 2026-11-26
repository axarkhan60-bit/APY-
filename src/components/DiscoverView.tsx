import React, { useEffect, useState } from 'react';
import { Search, Heart, Play, X } from 'lucide-react';
import type { Reel } from '../types';
import { api } from '../lib/api';
import { TRENDING_HASHTAGS, formatCompactCount } from '../lib/mediaConfig';

interface DiscoverViewProps {
  initialQuery?: string;
  onSelectReel: (reel: Reel) => void;
}

export const DiscoverView: React.FC<DiscoverViewProps> = ({ initialQuery = '', onSelectReel }) => {
  const [query, setQuery] = useState(initialQuery);
  const [reels, setReels] = useState<Reel[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const timer = window.setTimeout(() => {
      api
        .getReels({ q: query.trim() || undefined })
        .then((res) => {
          if (!cancelled) setReels(res.reels);
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  return (
    <div className="w-full h-full overflow-y-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 lg:pb-10">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight">
              এক্সপ্লোর · Discover Reels
            </h1>
            <p className="text-sm text-zinc-400 mt-1">
              Search creators, sounds, or trending hashtags across অ্যাপী.
            </p>
          </div>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-500 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search #DhakaRain, @tanvir.frames, street food..."
            className="w-full h-12 pl-11 pr-11 rounded-2xl bg-[#141420] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00F0FF]/60"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-zinc-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Interactive Hashtag Filter Row */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setQuery('')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              query === ''
                ? 'bg-white text-[#09090D]'
                : 'bg-[#141420] text-zinc-300 hover:bg-[#1C1C2B]'
            }`}
          >
            All Trending
          </button>
          {TRENDING_HASHTAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setQuery(tag)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                query.toLowerCase() === tag.toLowerCase()
                  ? 'bg-[#FF2D6B] text-white'
                  : 'bg-[#141420] text-zinc-300 hover:bg-[#1C1C2B]'
              }`}
            >
              {tag}
            </button>
          ))}
        </div>

        {/* Reels Grid */}
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="aspect-[9/16] rounded-2xl bg-[#151520] animate-pulse" />
            ))}
          </div>
        ) : reels.length === 0 ? (
          <div className="py-16 text-center rounded-2xl bg-[#12121A] border border-white/8">
            <p className="text-base font-semibold text-white">No reels matched "{query}"</p>
            <p className="text-xs text-zinc-400 mt-1">Try another hashtag or clear your search filter.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
            {reels.map((reel) => (
              <button
                key={reel.id}
                type="button"
                onClick={() => onSelectReel(reel)}
                className="group relative aspect-[9/16] rounded-2xl overflow-hidden bg-[#141420] border border-white/8 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF]"
              >
                <img
                  src={reel.posterUrl}
                  alt={reel.caption}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
                <div className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center text-white opacity-90 group-hover:bg-[#FF2D6B] transition-colors">
                  <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                </div>
                <div className="absolute inset-x-3 bottom-3 space-y-1">
                  <p className="text-xs font-medium text-white line-clamp-2 leading-snug">
                    {reel.caption}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-zinc-300">
                    <span className="truncate pr-2">@{reel.author.username}</span>
                    <span className="inline-flex items-center gap-1 font-semibold tabular-nums shrink-0">
                      <Heart className="w-3 h-3 text-[#FF2D6B] fill-[#FF2D6B]" />
                      {formatCompactCount(reel.likesCount)}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
