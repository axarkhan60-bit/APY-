import React, { useEffect, useRef, useState } from 'react';
import { getFilterById } from '../lib/mediaConfig';
import { appyAudio } from '../lib/audioEngine';

interface KineticVideoCanvasProps {
  mediaType: 'video' | 'kinetic';
  videoUrl?: string;
  posterUrl: string;
  filterId: string;
  speed: number;
  trimStart: number;
  trimEnd: number;
  duration: number;
  overlayText?: string;
  overlayStyle?: string;
  sceneMood?: string;
  soundId: string;
  isActive: boolean;
  isPaused: boolean;
  isMuted: boolean;
  onProgress?: (progress: number) => void;
  className?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  hue: string;
}

export const KineticVideoCanvas: React.FC<KineticVideoCanvasProps> = ({
  mediaType,
  videoUrl,
  posterUrl,
  filterId,
  speed,
  trimStart,
  trimEnd,
  duration,
  overlayText,
  overlayStyle = 'coral',
  sceneMood = 'rain',
  soundId,
  isActive,
  isPaused,
  isMuted,
  onProgress,
  className = '',
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const filter = getFilterById(filterId);
  const effectiveDuration = Math.max(2, (trimEnd > trimStart ? trimEnd - trimStart : duration) || 15);

  // Sync procedural Web Audio soundtrack when active & unmuted
  useEffect(() => {
    const shouldPlaySynth =
      isActive &&
      !isPaused &&
      !isMuted &&
      soundId !== 'original' &&
      (mediaType === 'kinetic' || Boolean(soundId));

    if (shouldPlaySynth) {
      appyAudio.start(soundId, speed);
    } else if (isActive) {
      appyAudio.stop();
    }

    return () => {
      if (isActive) {
        appyAudio.stop();
      }
    };
  }, [isActive, isPaused, isMuted, soundId, speed, mediaType]);

  // Real HTML5 Video playback control
  useEffect(() => {
    if (mediaType !== 'video' || !videoRef.current) return;
    const el = videoRef.current;
    el.playbackRate = Math.max(0.5, Math.min(2, speed || 1));
    el.muted = isMuted || soundId !== 'original';

    if (isActive && !isPaused) {
      if (el.currentTime < trimStart || (trimEnd > trimStart && el.currentTime >= trimEnd)) {
        el.currentTime = trimStart;
      }
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [mediaType, isActive, isPaused, isMuted, speed, trimStart, trimEnd, soundId]);

  const handleVideoTimeUpdate = () => {
    const el = videoRef.current;
    if (!el) return;
    const endBound = trimEnd > trimStart ? Math.min(trimEnd, el.duration || trimEnd) : el.duration || duration;
    if (el.currentTime >= endBound && endBound > 0) {
      el.currentTime = trimStart;
    }
    const span = Math.max(0.5, endBound - trimStart);
    const pct = Math.min(1, Math.max(0, (el.currentTime - trimStart) / span));
    onProgress?.(pct);
  };

  // Load poster image for kinetic canvas
  useEffect(() => {
    if (mediaType !== 'kinetic') return;
    setImgLoaded(false);
    setImgFailed(false);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      imgRef.current = img;
      setImgLoaded(true);
    };
    img.onerror = () => {
      setImgFailed(true);
    };
    img.src = posterUrl;
  }, [mediaType, posterUrl]);

  // 60fps Kinetic Cinematography Canvas loop
  useEffect(() => {
    if (mediaType !== 'kinetic') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = 540;
    const height = 960;
    canvas.width = width;
    canvas.height = height;

    // Seed mood-matched subtle motion particles
    const count = sceneMood === 'rain' ? 42 : sceneMood === 'pulse' ? 28 : 24;
    const particles: Particle[] = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: sceneMood === 'rain' ? -1.4 : (Math.random() - 0.5) * 0.7,
      vy:
        sceneMood === 'rain'
          ? 7 + Math.random() * 6
          : sceneMood === 'steam'
          ? -(0.6 + Math.random() * 1.1)
          : (Math.random() - 0.5) * 0.6,
      size:
        sceneMood === 'rain'
          ? 1.5
          : sceneMood === 'steam'
          ? 18 + Math.random() * 26
          : 2.5 + Math.random() * 5,
      alpha:
        sceneMood === 'rain'
          ? 0.16 + Math.random() * 0.22
          : sceneMood === 'steam'
          ? 0.04 + Math.random() * 0.06
          : 0.14 + Math.random() * 0.25,
      hue: Math.random() > 0.5 ? '#00F0FF' : '#FF2D6B',
    }));

    let rafId = 0;
    let elapsed = 0;
    let lastTs = performance.now();

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      if (isActive && !isPaused) {
        elapsed = (elapsed + dt * (speed || 1)) % effectiveDuration;
        onProgress?.(elapsed / effectiveDuration);
      }

      const progress = elapsed / effectiveDuration;
      ctx.clearRect(0, 0, width, height);

      // Draw poster with smooth Ken Burns camera drift & zoom
      const img = imgRef.current;
      if (img && imgLoaded) {
        const zoom = 1.04 + 0.07 * Math.sin(progress * Math.PI);
        const panX = Math.sin(progress * Math.PI * 2) * 14;
        const panY = Math.cos(progress * Math.PI * 2) * 10;

        const imgAspect = img.width / img.height;
        const canvasAspect = width / height;
        let drawW = width * zoom;
        let drawH = height * zoom;
        if (imgAspect > canvasAspect) {
          drawW = drawH * imgAspect;
        } else {
          drawH = drawW / imgAspect;
        }

        const dx = (width - drawW) / 2 + panX;
        const dy = (height - drawH) / 2 + panY;

        ctx.save();
        ctx.drawImage(img, dx, dy, drawW, drawH);
        ctx.restore();
      } else {
        // Resilient fallback gradient if image is still loading or failed
        const bgGrad = ctx.createLinearGradient(0, 0, width, height);
        bgGrad.addColorStop(0, '#161624');
        bgGrad.addColorStop(0.5, '#1F1124');
        bgGrad.addColorStop(1, '#09090D');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, width, height);
      }

      // Subtle atmospheric particles matched to scene
      ctx.save();
      for (const p of particles) {
        if (isActive && !isPaused) {
          p.x += p.vx * (speed || 1);
          p.y += p.vy * (speed || 1);
          if (p.y > height + 30) {
            p.y = -20;
            p.x = Math.random() * width;
          }
          if (p.y < -40) {
            p.y = height + 20;
            p.x = Math.random() * width;
          }
          if (p.x < -30) p.x = width + 20;
          if (p.x > width + 30) p.x = -20;
        }

        if (sceneMood === 'rain') {
          ctx.strokeStyle = `rgba(210, 245, 255, ${p.alpha})`;
          ctx.lineWidth = p.size;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - 4, p.y + 18);
          ctx.stroke();
        } else if (sceneMood === 'steam') {
          const grad = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.size);
          grad.addColorStop(0, `rgba(255, 238, 220, ${p.alpha})`);
          grad.addColorStop(1, 'rgba(255, 238, 220, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const pulse = 0.7 + 0.3 * Math.sin(elapsed * 4 + p.x);
          ctx.fillStyle = p.hue;
          ctx.globalAlpha = p.alpha * pulse;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // Beat-synced subtle rim shimmer for dance/studio reels
      if (sceneMood === 'pulse' || sceneMood === 'studio') {
        const beat = Math.pow(Math.max(0, Math.sin(elapsed * Math.PI * 3.4)), 4);
        const rimGrad = ctx.createRadialGradient(width / 2, height * 0.45, width * 0.25, width / 2, height * 0.5, width * 0.85);
        rimGrad.addColorStop(0, 'rgba(0,0,0,0)');
        rimGrad.addColorStop(1, `rgba(255, 45, 107, ${0.12 * beat})`);
        ctx.fillStyle = rimGrad;
        ctx.fillRect(0, 0, width, height);
      }

      if (isActive) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [mediaType, imgLoaded, isActive, isPaused, speed, effectiveDuration, sceneMood, onProgress]);

  const overlayBadgeClasses =
    overlayStyle === 'coral'
      ? 'bg-[#FF2D6B]/90 text-white shadow-lg shadow-[#FF2D6B]/30'
      : overlayStyle === 'cyan'
      ? 'bg-[#00F0FF]/90 text-[#09090D] shadow-lg shadow-[#00F0FF]/25'
      : overlayStyle === 'bold'
      ? 'bg-zinc-950/90 text-white border border-white/20'
      : 'bg-black/45 backdrop-blur-md text-white border border-white/15';

  return (
    <div className={`relative w-full h-full overflow-hidden bg-[#0E0E15] select-none ${className}`}>
      {mediaType === 'video' && videoUrl ? (
        <video
          ref={videoRef}
          src={videoUrl}
          poster={posterUrl}
          playsInline
          loop
          muted={isMuted || soundId !== 'original'}
          onTimeUpdate={handleVideoTimeUpdate}
          className="w-full h-full object-cover"
          style={{ filter: filter.cssFilter }}
        />
      ) : (
        <>
          <canvas
            ref={canvasRef}
            className="w-full h-full object-cover block"
            style={{ filter: filter.cssFilter }}
          />
          {imgFailed && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-[#161626] via-[#1B1020] to-[#09090D] text-zinc-400">
              <span className="text-sm font-medium">অ্যাপী Reel Preview</span>
            </div>
          )}
        </>
      )}

      {/* Optional subtle color filter tint */}
      {filter.tint && (
        <div
          className="pointer-events-none absolute inset-0 mix-blend-screen"
          style={{ backgroundColor: filter.tint }}
        />
      )}

      {/* Custom creator text overlay */}
      {overlayText && (
        <div className="pointer-events-none absolute top-[18%] left-1/2 -translate-x-1/2 max-w-[82%] z-10 text-center">
          <span
            className={`inline-block px-4 py-1.5 rounded-xl text-base sm:text-lg font-bold tracking-tight ${overlayBadgeClasses}`}
          >
            {overlayText}
          </span>
        </div>
      )}
    </div>
  );
};
