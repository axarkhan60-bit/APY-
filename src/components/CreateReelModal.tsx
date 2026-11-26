import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Camera,
  Upload,
  Film,
  SwitchCamera,
  Square,
  Circle,
  Music2,
  Sliders,
  Type,
  Scissors,
  Gauge,
  Play,
  Volume2,
  VolumeX,
  Check,
  Send,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import type { Reel } from '../types';
import {
  DEMO_CLIPS,
  SOUND_TRACKS,
  TRENDING_HASHTAGS,
  VIDEO_FILTERS,
} from '../lib/mediaConfig';
import { appyAudio } from '../lib/audioEngine';
import { api } from '../lib/api';
import { KineticVideoCanvas } from './KineticVideoCanvas';

interface CreateReelModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPublished: (reel: Reel) => void;
}

type SourceTab = 'camera' | 'upload' | 'demo';

export const CreateReelModal: React.FC<CreateReelModalProps> = ({
  isOpen,
  onClose,
  onPublished,
}) => {
  const [sourceTab, setSourceTab] = useState<SourceTab>('demo');

  // Selected demo clip
  const [selectedClipId, setSelectedClipId] = useState(DEMO_CLIPS[0].id);

  // Camera / Upload video state
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedFilename, setRecordedFilename] = useState('appy-reel.webm');
  const [localVideoUrl, setLocalVideoUrl] = useState('');
  const [videoDuration, setVideoDuration] = useState(15);

  // Camera live stream
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [maxRecordDuration, setMaxRecordDuration] = useState(15);

  // Creation & Editing controls
  const [filterId, setFilterId] = useState('vivid');
  const [speed, setSpeed] = useState(1);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(15);
  const [overlayText, setOverlayText] = useState('');
  const [overlayStyle, setOverlayStyle] = useState<'coral' | 'cyan' | 'glass' | 'bold'>('coral');
  const [soundId, setSoundId] = useState(DEMO_CLIPS[0].defaultSoundId);
  const [previewSoundPlaying, setPreviewSoundPlaying] = useState(false);
  const [caption, setCaption] = useState(DEMO_CLIPS[0].defaultCaption);
  const [hashtags, setHashtags] = useState(DEMO_CLIPS[0].defaultHashtags);

  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState('');

  const selectedClip = DEMO_CLIPS.find((c) => c.id === selectedClipId) || DEMO_CLIPS[0];
  const selectedTrack = SOUND_TRACKS.find((s) => s.id === soundId) || SOUND_TRACKS[0];

  const stopCamera = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    setCameraActive(false);
    setIsRecording(false);
  };

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      appyAudio.stop();
      setPreviewSoundPlaying(false);
    }
    return () => {
      stopCamera();
      appyAudio.stop();
    };
  }, [isOpen]);

  // Recording timer
  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => {
      setRecordSeconds((s) => {
        if (s + 1 >= maxRecordDuration) {
          stopRecording();
          return maxRecordDuration;
        }
        return s + 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRecording, maxRecordDuration]);

  // Revoke object URL on change
  useEffect(() => {
    return () => {
      if (localVideoUrl) URL.revokeObjectURL(localVideoUrl);
    };
  }, [localVideoUrl]);

  const startCamera = async (nextFacing: 'user' | 'environment' = facingMode) => {
    setCameraError('');
    stopCamera();
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is not supported in this browser. Try Upload Video or Demo Clips.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: nextFacing, width: { ideal: 720 }, height: { ideal: 1280 } },
        audio: true,
      });
      mediaStreamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (liveVideoRef.current) {
          liveVideoRef.current.srcObject = stream;
          liveVideoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      setCameraError(
        'Camera permission was declined or unavailable. You can still upload a video file or pick a Demo Clip!'
      );
    }
  };

  const handleSwitchSource = (tab: SourceTab) => {
    setSourceTab(tab);
    setError('');
    if (tab === 'camera') {
      if (!localVideoUrl) {
        startCamera(facingMode);
      }
    } else {
      stopCamera();
    }
  };

  const handleFlipCamera = () => {
    const next = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(next);
    if (cameraActive) {
      startCamera(next);
    }
  };

  const startRecording = () => {
    if (!mediaStreamRef.current) return;
    chunksRef.current = [];
    setRecordSeconds(0);
    try {
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
        ? 'video/webm;codecs=vp8,opus'
        : 'video/webm';
      const recorder = new MediaRecorder(mediaStreamRef.current, { mimeType });
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        if (localVideoUrl) URL.revokeObjectURL(localVideoUrl);
        const url = URL.createObjectURL(blob);
        setRecordedBlob(blob);
        setRecordedFilename(`camera-${Date.now()}.webm`);
        setLocalVideoUrl(url);
        const dur = Math.max(3, recordSeconds || 5);
        setVideoDuration(dur);
        setTrimStart(0);
        setTrimEnd(dur);
        stopCamera();
      };
      recorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);
    } catch {
      setCameraError('Could not start video recording on this device.');
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      setError('Please select a valid video file (MP4, WebM, MOV, or OGG).');
      return;
    }
    if (file.size > 45 * 1024 * 1024) {
      setError('Video file must be under 45 MB.');
      return;
    }
    setError('');
    if (localVideoUrl) URL.revokeObjectURL(localVideoUrl);
    const url = URL.createObjectURL(file);
    setRecordedBlob(file);
    setRecordedFilename(file.name || 'upload.mp4');
    setLocalVideoUrl(url);

    // Probe real video duration
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.onloadedmetadata = () => {
      const dur = Math.min(60, Math.max(3, Math.round(probe.duration || 15)));
      setVideoDuration(dur);
      setTrimStart(0);
      setTrimEnd(dur);
    };
    probe.src = url;
  };

  const handleSelectDemoClip = (clipId: string) => {
    setSelectedClipId(clipId);
    const clip = DEMO_CLIPS.find((c) => c.id === clipId);
    if (clip) {
      setSoundId(clip.defaultSoundId);
      setCaption(clip.defaultCaption);
      setHashtags(clip.defaultHashtags);
      setVideoDuration(15);
      setTrimStart(0);
      setTrimEnd(15);
    }
  };

  const toggleSoundPreview = (trackId: string) => {
    if (previewSoundPlaying && soundId === trackId) {
      appyAudio.stop();
      setPreviewSoundPlaying(false);
    } else {
      setSoundId(trackId);
      if (trackId === 'original') {
        appyAudio.stop();
        setPreviewSoundPlaying(false);
      } else {
        appyAudio.start(trackId, speed);
        setPreviewSoundPlaying(true);
      }
    }
  };

  const appendHashtag = (tag: string) => {
    setHashtags((prev) => (prev.includes(tag) ? prev : `${prev.trim()} ${tag}`.trim()));
  };

  const handlePublish = async () => {
    setError('');
    if (!caption.trim()) {
      setError('Please enter a caption for your reel.');
      return;
    }

    const usingVideoFile = (sourceTab === 'camera' || sourceTab === 'upload') && Boolean(recordedBlob);
    if ((sourceTab === 'camera' || sourceTab === 'upload') && !recordedBlob) {
      setError('Record a video, upload a video file, or switch to Demo Clips to post.');
      return;
    }

    setPublishing(true);
    appyAudio.stop();
    setPreviewSoundPlaying(false);

    try {
      let uploadedVideoUrl = '';
      if (usingVideoFile && recordedBlob) {
        const up = await api.uploadVideo(recordedBlob, recordedFilename);
        uploadedVideoUrl = up.videoUrl;
      }

      const res = await api.createReel({
        mediaType: usingVideoFile ? 'video' : 'kinetic',
        videoUrl: uploadedVideoUrl,
        posterUrl: selectedClip.posterUrl,
        caption: caption.trim(),
        hashtags: hashtags.trim(),
        soundId,
        soundName: `${selectedTrack.name} · ${selectedTrack.artist}`,
        filterId,
        speed,
        trimStart,
        trimEnd: Math.max(trimStart + 2, trimEnd),
        duration: videoDuration,
        overlayText: overlayText.trim(),
        overlayStyle,
        sceneMood: selectedClip.sceneMood,
      });

      onPublished(res.reel);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to publish reel.');
    } finally {
      setPublishing(false);
    }
  };

  const hasCapturedVideo = (sourceTab === 'camera' || sourceTab === 'upload') && Boolean(localVideoUrl);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 16 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="w-full h-full sm:h-[92vh] sm:max-w-[980px] sm:rounded-3xl bg-[#101018] border border-white/10 flex flex-col overflow-hidden shadow-2xl"
          >
            {/* Top Bar */}
            <header className="flex items-center justify-between px-4 sm:px-6 h-14 border-b border-white/8 shrink-0 bg-[#12121A]">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close creator studio"
                  className="min-w-[40px] min-h-[40px] rounded-full hover:bg-white/10 text-zinc-300 flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
                <h2 className="text-base font-bold text-white whitespace-nowrap">
                  রিল তৈরি করুন · Create Reel
                </h2>
              </div>

              {/* Source Mode Segmented Switcher */}
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#09090D] border border-white/8">
                <button
                  type="button"
                  onClick={() => handleSwitchSource('camera')}
                  className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    sourceTab === 'camera' ? 'bg-[#FF2D6B] text-white' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Camera</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchSource('upload')}
                  className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    sourceTab === 'upload' ? 'bg-[#FF2D6B] text-white' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Upload</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchSource('demo')}
                  className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    sourceTab === 'demo' ? 'bg-[#FF2D6B] text-white' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Film className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Demo Clips</span>
                </button>
              </div>
            </header>

            {/* Studio Split Body */}
            <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">
              {/* Left: Live 9:16 Stage Preview */}
              <div className="lg:w-[44%] bg-[#09090D] p-4 sm:p-5 flex flex-col items-center justify-center border-b lg:border-b-0 lg:border-r border-white/8 shrink-0">
                <div className="relative w-full max-w-[270px] sm:max-w-[300px] aspect-[9/16] rounded-2xl overflow-hidden bg-[#141420] border border-white/10 shadow-xl">
                  {sourceTab === 'camera' && !localVideoUrl ? (
                    <div className="relative w-full h-full flex flex-col items-center justify-center bg-[#0D0D14]">
                      {cameraActive ? (
                        <video
                          ref={liveVideoRef}
                          playsInline
                          muted
                          className="w-full h-full object-cover"
                          style={{
                            transform: facingMode === 'user' ? 'scaleX(-1)' : 'none',
                            filter: VIDEO_FILTERS.find((f) => f.id === filterId)?.cssFilter,
                          }}
                        />
                      ) : (
                        <div className="p-6 text-center space-y-3">
                          <Camera className="w-10 h-10 text-zinc-500 mx-auto" />
                          <p className="text-xs text-zinc-400 leading-relaxed">
                            {cameraError || 'Enable your camera to record a vertical reel.'}
                          </p>
                          <button
                            type="button"
                            onClick={() => startCamera(facingMode)}
                            className="px-4 py-2 rounded-xl bg-[#FF2D6B] text-white text-xs font-semibold"
                          >
                            Enable Camera
                          </button>
                        </div>
                      )}

                      {/* Camera Controls Overlay */}
                      {cameraActive && (
                        <>
                          <div className="absolute top-3 inset-x-3 flex items-center justify-between">
                            <div className="flex items-center gap-1 bg-black/55 backdrop-blur-md rounded-lg p-1">
                              {[15, 30, 60].map((sec) => (
                                <button
                                  key={sec}
                                  type="button"
                                  onClick={() => setMaxRecordDuration(sec)}
                                  className={`px-2 py-0.5 text-[11px] font-semibold rounded ${
                                    maxRecordDuration === sec ? 'bg-white text-black' : 'text-zinc-300'
                                  }`}
                                >
                                  {sec}s
                                </button>
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={handleFlipCamera}
                              aria-label="Switch front or back camera"
                              className="w-9 h-9 rounded-full bg-black/55 backdrop-blur-md text-white flex items-center justify-center"
                            >
                              <SwitchCamera className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="absolute bottom-4 inset-x-0 flex flex-col items-center gap-2">
                            {isRecording && (
                              <span className="px-2.5 py-0.5 rounded-md bg-[#FF2D6B] text-white font-mono text-xs font-semibold tabular-nums">
                                00:{String(recordSeconds).padStart(2, '0')} / {maxRecordDuration}s
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={isRecording ? stopRecording : startRecording}
                              aria-label={isRecording ? 'Stop recording' : 'Start recording'}
                              className="w-16 h-16 rounded-full border-4 border-white flex items-center justify-center bg-black/30"
                            >
                              {isRecording ? (
                                <Square className="w-6 h-6 text-[#FF2D6B] fill-[#FF2D6B]" />
                              ) : (
                                <Circle className="w-11 h-11 text-[#FF2D6B] fill-[#FF2D6B]" />
                              )}
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ) : sourceTab === 'upload' && !localVideoUrl ? (
                    <label className="w-full h-full flex flex-col items-center justify-center p-6 text-center cursor-pointer hover:bg-white/[0.03] transition-colors">
                      <div className="w-14 h-14 rounded-2xl bg-[#1A1A28] border border-white/10 flex items-center justify-center mb-3">
                        <Upload className="w-6 h-6 text-[#00F0FF]" />
                      </div>
                      <p className="text-sm font-semibold text-white">Select Video File</p>
                      <p className="text-xs text-zinc-400 mt-1">MP4, WebM, or MOV up to 45 MB</p>
                      <span className="mt-4 px-4 py-2 rounded-xl bg-white/10 text-xs font-semibold text-white">
                        Browse Storage
                      </span>
                      <input
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime,video/ogg"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                    </label>
                  ) : (
                    <KineticVideoCanvas
                      mediaType={hasCapturedVideo ? 'video' : 'kinetic'}
                      videoUrl={hasCapturedVideo ? localVideoUrl : undefined}
                      posterUrl={selectedClip.posterUrl}
                      filterId={filterId}
                      speed={speed}
                      trimStart={trimStart}
                      trimEnd={trimEnd}
                      duration={videoDuration}
                      overlayText={overlayText}
                      overlayStyle={overlayStyle}
                      sceneMood={selectedClip.sceneMood}
                      soundId={soundId}
                      isActive={isOpen}
                      isPaused={false}
                      isMuted={!previewSoundPlaying}
                    />
                  )}

                  {/* Re-record / Replace Video button */}
                  {hasCapturedVideo && (
                    <button
                      type="button"
                      onClick={() => {
                        setRecordedBlob(null);
                        setLocalVideoUrl('');
                        if (sourceTab === 'camera') startCamera(facingMode);
                      }}
                      className="absolute top-3 right-3 z-20 px-3 py-1.5 rounded-lg bg-black/65 backdrop-blur-md text-xs font-semibold text-white border border-white/15"
                    >
                      Replace
                    </button>
                  )}

                  {/* Preview Sound Toggle */}
                  <button
                    type="button"
                    onClick={() => toggleSoundPreview(soundId)}
                    aria-label={previewSoundPlaying ? 'Mute preview sound' : 'Play preview sound'}
                    className="absolute bottom-3 right-3 z-20 w-9 h-9 rounded-full bg-black/60 backdrop-blur-md text-white flex items-center justify-center border border-white/10"
                  >
                    {previewSoundPlaying ? (
                      <Volume2 className="w-4 h-4 text-[#00F0FF]" />
                    ) : (
                      <VolumeX className="w-4 h-4 text-zinc-300" />
                    )}
                  </button>
                </div>

                {/* Demo Clip Selector Strip (shown when Demo Clips mode is active) */}
                {sourceTab === 'demo' && (
                  <div className="w-full mt-4">
                    <p className="text-xs font-medium text-zinc-400 mb-2 text-center">
                      Pick a Starter Clip for Instant Testing
                    </p>
                    <div className="grid grid-cols-5 gap-2">
                      {DEMO_CLIPS.map((clip) => (
                        <button
                          key={clip.id}
                          type="button"
                          onClick={() => handleSelectDemoClip(clip.id)}
                          className={`relative aspect-[9/16] rounded-xl overflow-hidden border-2 transition-all ${
                            selectedClipId === clip.id
                              ? 'border-[#00F0FF] scale-[1.03]'
                              : 'border-transparent opacity-70 hover:opacity-100'
                          }`}
                        >
                          <img
                            src={clip.posterUrl}
                            alt={clip.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          {selectedClipId === clip.id && (
                            <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#00F0FF] text-black flex items-center justify-center">
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Right: Editing Controls + Post Form */}
              <div className="flex-1 lg:overflow-y-auto p-5 sm:p-6 space-y-5">
                {error && (
                  <div
                    role="alert"
                    className="px-3.5 py-2.5 rounded-xl bg-[#FF2D6B]/15 border border-[#FF2D6B]/30 text-xs text-[#FF85A6]"
                  >
                    {error}
                  </div>
                )}

                {/* Caption & Hashtags */}
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                      ক্যাপশন · Caption
                    </label>
                    <textarea
                      rows={2}
                      maxLength={280}
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                      placeholder="আপনার রিল সম্পর্কে লিখুন... (Describe your video)"
                      className="w-full p-3 rounded-xl bg-[#181824] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00F0FF]/60 resize-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                      হ্যাশট্যাগ · Hashtags
                    </label>
                    <input
                      type="text"
                      maxLength={140}
                      value={hashtags}
                      onChange={(e) => setHashtags(e.target.value)}
                      placeholder="#অ্যাপী #Trending #DhakaVibes"
                      className="w-full h-10 px-3 rounded-xl bg-[#181824] border border-white/10 text-xs text-[#00F0FF] placeholder:text-zinc-500 focus:outline-none focus:border-[#00F0FF]/60"
                    />
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {TRENDING_HASHTAGS.slice(0, 6).map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => appendHashtag(tag)}
                          className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-medium text-zinc-300 transition-colors"
                        >
                          + {tag}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Text Overlay */}
                <div className="space-y-2 pt-2 border-t border-white/8">
                  <div className="flex items-center gap-2 text-xs font-semibold text-zinc-300">
                    <Type className="w-3.5 h-3.5 text-[#FF2D6B]" />
                    <span>টেক্সট ওভারলে · On-Video Text</span>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      maxLength={60}
                      value={overlayText}
                      onChange={(e) => setOverlayText(e.target.value)}
                      placeholder="Add bold title on video..."
                      className="flex-1 h-10 px-3 rounded-xl bg-[#181824] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00F0FF]/60"
                    />
                    <div className="flex items-center gap-1 p-1 rounded-xl bg-[#09090D] border border-white/8">
                      {(['coral', 'cyan', 'glass', 'bold'] as const).map((styleKey) => (
                        <button
                          key={styleKey}
                          type="button"
                          onClick={() => setOverlayStyle(styleKey)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize transition-colors ${
                            overlayStyle === styleKey
                              ? 'bg-[#1F1F2E] text-white'
                              : 'text-zinc-500 hover:text-zinc-300'
                          }`}
                        >
                          {styleKey}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Filters */}
                <div className="space-y-2 pt-2 border-t border-white/8">
                  <div className="flex items-center gap-2 text-xs font-semibold text-zinc-300">
                    <Sliders className="w-3.5 h-3.5 text-[#00F0FF]" />
                    <span>ফিল্টার · Visual Filter</span>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {VIDEO_FILTERS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFilterId(f.id)}
                        className={`p-2 rounded-xl border text-center transition-colors ${
                          filterId === f.id
                            ? 'bg-[#FF2D6B]/15 border-[#FF2D6B] text-white'
                            : 'bg-[#181824] border-white/8 text-zinc-400 hover:text-white'
                        }`}
                      >
                        <div className="text-xs font-semibold truncate">{f.name}</div>
                        <div className="text-[10px] opacity-70 truncate">{f.labelBn}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Trim & Speed */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/8">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold text-zinc-300">
                      <span className="inline-flex items-center gap-1.5">
                        <Scissors className="w-3.5 h-3.5 text-[#FF2D6B]" />
                        Trim Clip
                      </span>
                      <span className="font-mono text-[11px] text-[#00F0FF] tabular-nums">
                        {trimStart}s – {trimEnd}s
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={0}
                        max={Math.max(1, videoDuration - 3)}
                        value={trimStart}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setTrimStart(v);
                          if (trimEnd <= v + 2) setTrimEnd(Math.min(videoDuration, v + 3));
                        }}
                        aria-label="Trim start seconds"
                        className="w-full accent-[#00F0FF]"
                      />
                      <input
                        type="range"
                        min={Math.min(videoDuration, trimStart + 2)}
                        max={videoDuration}
                        value={trimEnd}
                        onChange={(e) => setTrimEnd(Number(e.target.value))}
                        aria-label="Trim end seconds"
                        className="w-full accent-[#FF2D6B]"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
                      <Gauge className="w-3.5 h-3.5 text-[#00F0FF]" />
                      <span>Playback Speed</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[0.5, 1, 1.5, 2].map((sp) => (
                        <button
                          key={sp}
                          type="button"
                          onClick={() => setSpeed(sp)}
                          className={`h-9 rounded-lg text-xs font-mono font-semibold transition-colors ${
                            speed === sp
                              ? 'bg-[#00F0FF] text-[#09090D]'
                              : 'bg-[#181824] text-zinc-300 hover:bg-white/10'
                          }`}
                        >
                          {sp}x
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Sound / Music Selection */}
                <div className="space-y-2 pt-2 border-t border-white/8">
                  <div className="flex items-center gap-2 text-xs font-semibold text-zinc-300">
                    <Music2 className="w-3.5 h-3.5 text-[#FF2D6B]" />
                    <span>সাউন্ড ও মিউজিক · Sound Track</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {SOUND_TRACKS.map((track) => {
                      const active = soundId === track.id;
                      const playingThis = active && previewSoundPlaying;
                      return (
                        <button
                          key={track.id}
                          type="button"
                          onClick={() => toggleSoundPreview(track.id)}
                          className={`flex items-center justify-between px-3 py-2.5 rounded-xl border text-left transition-colors ${
                            active
                              ? 'bg-[#1D1D2B] border-[#00F0FF]/60 text-white'
                              : 'bg-[#151520] border-white/8 text-zinc-300 hover:border-white/20'
                          }`}
                        >
                          <div className="min-w-0 pr-2">
                            <div className="text-xs font-semibold truncate">{track.name}</div>
                            <div className="text-[11px] text-zinc-500 truncate">{track.artist}</div>
                          </div>
                          <span
                            className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                              playingThis ? 'bg-[#00F0FF] text-black' : 'bg-white/10 text-zinc-300'
                            }`}
                          >
                            {playingThis ? <Square className="w-3 h-3 fill-current" /> : <Play className="w-3 h-3 fill-current ml-0.5" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Publish CTA */}
                <div className="pt-3">
                  <button
                    type="button"
                    disabled={publishing}
                    onClick={handlePublish}
                    className="w-full h-12 rounded-xl bg-gradient-to-r from-[#FF2D6B] to-[#FF4D82] hover:brightness-110 disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#FF2D6B]/30 transition-all active:scale-[0.99]"
                  >
                    <Send className="w-4 h-4" />
                    {publishing ? 'পোস্ট হচ্ছে... Publishing Reel...' : 'পোস্ট করুন · Post Reel'}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
