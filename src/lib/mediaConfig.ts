export interface VideoFilterOption {
  id: string;
  name: string;
  labelBn: string;
  cssFilter: string;
  tint?: string;
}

export interface SoundTrackOption {
  id: string;
  name: string;
  artist: string;
  bpm: number;
  mood: 'lofi' | 'beat' | 'neon' | 'acoustic' | 'synth' | 'original';
  accent: string;
}

export interface DemoClipOption {
  id: string;
  title: string;
  subtitle: string;
  posterUrl: string;
  sceneMood: 'rain' | 'steam' | 'pulse' | 'waves' | 'studio';
  defaultSoundId: string;
  defaultCaption: string;
  defaultHashtags: string;
}

export const VIDEO_FILTERS: VideoFilterOption[] = [
  { id: 'original', name: 'Original', labelBn: 'নরমাল', cssFilter: 'none' },
  {
    id: 'vivid',
    name: 'Vivid',
    labelBn: 'প্রাণবন্ত',
    cssFilter: 'contrast(1.12) saturate(1.32) brightness(1.03)',
  },
  {
    id: 'cyber',
    name: 'Cyber Cyan',
    labelBn: 'সাইবার',
    cssFilter: 'contrast(1.18) saturate(1.25) hue-rotate(-14deg)',
    tint: 'rgba(0, 240, 255, 0.09)',
  },
  {
    id: 'coral',
    name: 'Coral Glow',
    labelBn: 'কোরাল',
    cssFilter: 'contrast(1.08) saturate(1.25) sepia(0.14) hue-rotate(-18deg)',
    tint: 'rgba(255, 45, 107, 0.11)',
  },
  {
    id: 'warm',
    name: 'Warm Sunset',
    labelBn: 'সোনালী',
    cssFilter: 'contrast(1.06) saturate(1.18) sepia(0.24) brightness(1.04)',
    tint: 'rgba(255, 145, 50, 0.08)',
  },
  {
    id: 'noir',
    name: 'Noir B&W',
    labelBn: 'ক্লাসিক',
    cssFilter: 'grayscale(1) contrast(1.28) brightness(0.96)',
  },
];

export const SOUND_TRACKS: SoundTrackOption[] = [
  {
    id: 'dhaka-lofi',
    name: 'Dhaka Rain Lo-Fi',
    artist: 'APY Sound',
    bpm: 82,
    mood: 'lofi',
    accent: '#00F0FF',
  },
  {
    id: 'neon-drop',
    name: 'Neon Bass Drop',
    artist: 'Rafi Crew Mix',
    bpm: 124,
    mood: 'neon',
    accent: '#FF2D6B',
  },
  {
    id: 'street-beat',
    name: 'Night Market Groove',
    artist: 'APY Beats',
    bpm: 106,
    mood: 'beat',
    accent: '#FF8A3D',
  },
  {
    id: 'sunset-acoustic',
    name: 'Coastal Sunset Acoustic',
    artist: 'Mehedi',
    bpm: 92,
    mood: 'acoustic',
    accent: '#F59E0B',
  },
  {
    id: 'midnight-synth',
    name: 'Midnight Synth Chill',
    artist: 'সাদিয়া সাউন্ডস',
    bpm: 96,
    mood: 'synth',
    accent: '#A855F7',
  },
  {
    id: 'original',
    name: 'Original Audio',
    artist: 'Creator Mic',
    bpm: 0,
    mood: 'original',
    accent: '#71717A',
  },
];

export const DEMO_CLIPS: DemoClipOption[] = [
  {
    id: 'clip-dhaka',
    title: 'Dhaka Rain Evening',
    subtitle: 'Neon reflections & rickshaw lights',
    posterUrl: '/src/assets/images/reel_dhaka_rain_1795715667846.jpg',
    sceneMood: 'rain',
    defaultSoundId: 'dhaka-lofi',
    defaultCaption: 'সন্ধ্যার বৃষ্টিতে শহরের আলো ✨',
    defaultHashtags: '#অ্যাপী #DhakaVibes #Monsoon',
  },
  {
    id: 'clip-food',
    title: 'Night Market Fuchka',
    subtitle: 'Steaming street food close-up',
    posterUrl: '/src/assets/images/reel_street_food_1795715670156.jpg',
    sceneMood: 'steam',
    defaultSoundId: 'street-beat',
    defaultCaption: 'রাতের ফুচকা ট্রিট — জমে ক্ষীর! 🌶️',
    defaultHashtags: '#StreetFood #Fuchka #অ্যাপী',
  },
  {
    id: 'clip-dance',
    title: 'Rooftop Freestyle',
    subtitle: 'Twilight city skyline dance',
    posterUrl: '/src/assets/images/reel_urban_dance_1795715670185.jpg',
    sceneMood: 'pulse',
    defaultSoundId: 'neon-drop',
    defaultCaption: 'New rooftop combo drop! Rate 1–10 ⚡',
    defaultHashtags: '#Dance #Freestyle #APYReels',
  },
  {
    id: 'clip-sunset',
    title: 'Golden Coastline',
    subtitle: 'Cox’s Bazar waves at sunset',
    posterUrl: '/src/assets/images/reel_cox_sunset_1795715668227.jpg',
    sceneMood: 'waves',
    defaultSoundId: 'sunset-acoustic',
    defaultCaption: 'সমুদ্রের ঢেউ আর গোধূলির রঙ 🌊',
    defaultHashtags: '#CoxsBazar #TravelBD #Sunset',
  },
  {
    id: 'clip-studio',
    title: '2AM Lo-Fi Desk',
    subtitle: 'Midnight beatmaking session',
    posterUrl: '/src/assets/images/reel_lofi_studio_1795715671322.jpg',
    sceneMood: 'studio',
    defaultSoundId: 'midnight-synth',
    defaultCaption: 'রাত জেগে নতুন বিট তৈরি করছি 🎧',
    defaultHashtags: '#LoFi #MusicStudio #অ্যাপী',
  },
];

export const TRENDING_HASHTAGS = [
  '#অ্যাপী',
  '#DhakaRain',
  '#StreetFood',
  '#DanceChallenge',
  '#CoxsBazar',
  '#LoFiStudio',
  '#FuchkaLovers',
  '#APYReels',
];

export function getFilterById(id: string): VideoFilterOption {
  return VIDEO_FILTERS.find((f) => f.id === id) || VIDEO_FILTERS[0];
}

export function formatCompactCount(count: number): string {
  if (count >= 1_000_000) {
    return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (count >= 1_000) {
    return `${(count / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return String(count);
}

export function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(1, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(timestamp).toLocaleDateString();
}
