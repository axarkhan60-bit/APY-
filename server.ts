import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import cookieParser from 'cookie-parser';
import multer from 'multer';
import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOAD_DIR = path.resolve(DATA_DIR, 'uploads');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const db = new Database(path.resolve(DATA_DIR, 'appy.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// --- Schema initialization ---
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    mobile TEXT UNIQUE NOT NULL,
    username TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    avatar_color TEXT NOT NULL,
    avatar_initials TEXT NOT NULL,
    bio TEXT DEFAULT '',
    is_verified INTEGER DEFAULT 0,
    base_followers INTEGER DEFAULT 0,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS otp_resets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    mobile TEXT NOT NULL,
    otp_hash TEXT NOT NULL,
    reset_token_hash TEXT,
    attempts INTEGER DEFAULT 0,
    verified INTEGER DEFAULT 0,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS reels (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    media_type TEXT NOT NULL DEFAULT 'kinetic',
    video_url TEXT DEFAULT '',
    poster_url TEXT NOT NULL,
    caption TEXT NOT NULL,
    hashtags TEXT DEFAULT '',
    sound_id TEXT NOT NULL DEFAULT 'dhaka-lofi',
    sound_name TEXT NOT NULL DEFAULT 'Dhaka Rain Lo-Fi · APY Sound',
    filter_id TEXT NOT NULL DEFAULT 'original',
    speed REAL NOT NULL DEFAULT 1,
    trim_start REAL NOT NULL DEFAULT 0,
    trim_end REAL NOT NULL DEFAULT 15,
    duration REAL NOT NULL DEFAULT 15,
    overlay_text TEXT DEFAULT '',
    overlay_style TEXT DEFAULT 'coral',
    scene_mood TEXT DEFAULT 'rain',
    base_likes INTEGER DEFAULT 0,
    base_shares INTEGER DEFAULT 0,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS likes (
    user_id TEXT NOT NULL,
    reel_id TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, reel_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (reel_id) REFERENCES reels(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS comments (
    id TEXT PRIMARY KEY,
    reel_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (reel_id) REFERENCES reels(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS follows (
    follower_id TEXT NOT NULL,
    following_id TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (follower_id, following_id),
    FOREIGN KEY (follower_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (following_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

// --- Crypto Helpers ---
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function normalizeMobile(input: string): string {
  return input.replace(/[^\d]/g, '');
}

function maskMobile(mobile: string): string {
  if (mobile.length < 6) return mobile;
  return `${mobile.slice(0, 3)}****${mobile.slice(-3)}`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

const AVATAR_COLORS = [
  '#FF2D6B',
  '#00B8D4',
  '#FF6B35',
  '#7C4DFF',
  '#00C853',
  '#F50057',
];

function pickAvatarColor(seed: string): string {
  let sum = 0;
  for (let i = 0; i < seed.length; i++) sum += seed.charCodeAt(i);
  return AVATAR_COLORS[sum % AVATAR_COLORS.length];
}

// --- Seed Starter Creators, Reels & Comments ---
function seedDatabase(): void {
  const countRow = db.prepare('SELECT COUNT(*) as count FROM reels').get() as { count: number };
  if (countRow.count > 0) return;

  const now = Date.now();
  const insertUser = db.prepare(`
    INSERT OR IGNORE INTO users (id, mobile, username, display_name, password_hash, avatar_color, avatar_initials, bio, is_verified, base_followers, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // Starter showcase creators (locked non-loginable showcase hashes)
  const lockedHash = 'seed_locked_creator_account';
  const creators = [
    {
      id: 'creator_tanvir',
      mobile: '01700100001',
      username: 'tanvir.frames',
      display_name: 'তানভীর আহমেদ',
      color: '#FF2D6B',
      initials: 'TA',
      bio: 'Dhaka street cinematographer & monsoon storyteller 🌧️',
      verified: 1,
      followers: 42800,
    },
    {
      id: 'creator_nabila',
      mobile: '01700100002',
      username: 'nabila.bites',
      display_name: 'নাবিলা কিচেন',
      color: '#FF6B35',
      initials: 'NB',
      bio: 'Old Dhaka street food explorer · Spicy & crispy finds 🌶️',
      verified: 1,
      followers: 68400,
    },
    {
      id: 'creator_rafi',
      mobile: '01700100003',
      username: 'rafi.moves',
      display_name: 'রাফি ড্যান্স ক্রু',
      color: '#00B8D4',
      initials: 'RM',
      bio: 'Rooftop freestyle & urban choreography from Chattogram ⚡',
      verified: 1,
      followers: 95100,
    },
    {
      id: 'creator_mehedi',
      mobile: '01700100004',
      username: 'mehedi.trails',
      display_name: 'মেহেদী ট্রাভেলস',
      color: '#F50057',
      initials: 'MT',
      bio: 'Chasing golden hour across Bengal coastlines 🌊',
      verified: 0,
      followers: 29300,
    },
    {
      id: 'creator_sadia',
      mobile: '01700100005',
      username: 'sadia.beats',
      display_name: 'সাদিয়া সাউন্ডস',
      color: '#7C4DFF',
      initials: 'SB',
      bio: 'Late-night lo-fi beats & acoustic sessions from my desk 🎧',
      verified: 1,
      followers: 54700,
    },
  ];

  for (const c of creators) {
    insertUser.run(
      c.id,
      c.mobile,
      c.username,
      c.display_name,
      lockedHash,
      c.color,
      c.initials,
      c.bio,
      c.verified,
      c.followers,
      now - 86400000 * 10
    );
  }

  const insertReel = db.prepare(`
    INSERT INTO reels (
      id, user_id, media_type, video_url, poster_url, caption, hashtags,
      sound_id, sound_name, filter_id, speed, trim_start, trim_end, duration,
      overlay_text, overlay_style, scene_mood, base_likes, base_shares, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const starterReels = [
    {
      id: 'reel_starter_1',
      user_id: 'creator_tanvir',
      poster_url: '/src/assets/images/reel_dhaka_rain_1795715667846.jpg',
      caption: 'বৃষ্টির পর সন্ধ্যার ঢাকা — রিকশার আলো আর ভেজা রাস্তার জাদু ✨',
      hashtags: '#অ্যাপী #DhakaRain #MonsoonVibes #StreetCinema',
      sound_id: 'dhaka-lofi',
      sound_name: 'Dhaka Rain Lo-Fi · তানভীর অরিজিনাল',
      filter_id: 'vivid',
      duration: 15,
      overlay_text: 'ঢাকার বর্ষা সন্ধ্যা',
      overlay_style: 'glass',
      scene_mood: 'rain',
      base_likes: 18420,
      base_shares: 1240,
      created_at: now - 3600000 * 2,
    },
    {
      id: 'reel_starter_2',
      user_id: 'creator_nabila',
      poster_url: '/src/assets/images/reel_street_food_1795715670156.jpg',
      caption: 'পুরান ঢাকার গরম ঝাল ফুচকা আর তেঁতুলের টক — একবার খেলে ভুলবেন না!',
      hashtags: '#StreetFood #FuchkaLovers #DhakaFoodie #অ্যাপী',
      sound_id: 'street-beat',
      sound_name: 'Night Market Groove · APY Beats',
      filter_id: 'warm',
      duration: 15,
      overlay_text: 'স্পাইসি ফুচকা স্পট',
      overlay_style: 'coral',
      scene_mood: 'steam',
      base_likes: 24910,
      base_shares: 3180,
      created_at: now - 3600000 * 5,
    },
    {
      id: 'reel_starter_3',
      user_id: 'creator_rafi',
      poster_url: '/src/assets/images/reel_urban_dance_1795715670185.jpg',
      caption: 'Rooftop freestyle drop at twilight — wait for the beat switch at 0:08!',
      hashtags: '#DanceChallenge #RooftopVibes #Freestyle #APYReels',
      sound_id: 'neon-drop',
      sound_name: 'Neon Bass Drop · Rafi Crew Mix',
      filter_id: 'cyber',
      duration: 15,
      overlay_text: 'ROOFTOP DROP',
      overlay_style: 'cyan',
      scene_mood: 'pulse',
      base_likes: 41280,
      base_shares: 5420,
      created_at: now - 3600000 * 9,
    },
    {
      id: 'reel_starter_4',
      user_id: 'creator_mehedi',
      poster_url: '/src/assets/images/reel_cox_sunset_1795715668227.jpg',
      caption: 'কক্সবাজারের শেষ বিকেলের সূর্যাস্ত আর সমুদ্রের গর্জন — মন শান্ত হয়ে যায়।',
      hashtags: '#CoxsBazar #GoldenHour #TravelBD #SunsetReels',
      sound_id: 'sunset-acoustic',
      sound_name: 'Coastal Sunset Acoustic · Mehedi',
      filter_id: 'original',
      duration: 15,
      overlay_text: 'সোনালী সন্ধ্যা',
      overlay_style: 'glass',
      scene_mood: 'waves',
      base_likes: 15640,
      base_shares: 2150,
      created_at: now - 3600000 * 14,
    },
    {
      id: 'reel_starter_5',
      user_id: 'creator_sadia',
      poster_url: '/src/assets/images/reel_lofi_studio_1795715671322.jpg',
      caption: 'রাত ২টায় জানালার বাইরে বৃষ্টি আর নতুন লো-ফাই বিট বানাচ্ছি 🎧',
      hashtags: '#LoFiStudio #LateNightBeats #IndieMusic #অ্যাপী',
      sound_id: 'midnight-synth',
      sound_name: 'Midnight Synth Chill · সাদিয়া সাউন্ডস',
      filter_id: 'original',
      duration: 15,
      overlay_text: '2AM STUDIO SESSION',
      overlay_style: 'cyan',
      scene_mood: 'studio',
      base_likes: 22190,
      base_shares: 1890,
      created_at: now - 3600000 * 20,
    },
  ];

  for (const r of starterReels) {
    insertReel.run(
      r.id,
      r.user_id,
      'kinetic',
      '',
      r.poster_url,
      r.caption,
      r.hashtags,
      r.sound_id,
      r.sound_name,
      r.filter_id,
      1,
      0,
      r.duration,
      r.duration,
      r.overlay_text,
      r.overlay_style,
      r.scene_mood,
      r.base_likes,
      r.base_shares,
      r.created_at
    );
  }

  const insertComment = db.prepare(`
    INSERT INTO comments (id, reel_id, user_id, content, created_at)
    VALUES (?, ?, ?, ?, ?)
  `);

  const starterComments = [
    { id: 'c_1', reel_id: 'reel_starter_1', user_id: 'creator_sadia', content: 'রঙ আর আলোর প্রতিফলন অসাধারণ হয়েছে! 🔥', created_at: now - 3600000 * 1.5 },
    { id: 'c_2', reel_id: 'reel_starter_1', user_id: 'creator_mehedi', content: 'Dhaka monsoon hits completely different at dusk.', created_at: now - 3600000 * 1.1 },
    { id: 'c_3', reel_id: 'reel_starter_1', user_id: 'creator_nabila', content: 'রিকশার আর্টওয়ার্কটা দারুণ ফুটে উঠেছে ❤️', created_at: now - 1800000 },
    { id: 'c_4', reel_id: 'reel_starter_2', user_id: 'creator_tanvir', content: 'রাত ১১টায় এই রিল দেখে ক্ষুধা লেগে গেলো ভাই 😭', created_at: now - 3600000 * 3 },
    { id: 'c_5', reel_id: 'reel_starter_2', user_id: 'creator_rafi', content: 'Location drop please! Need this immediately.', created_at: now - 3600000 * 2 },
    { id: 'c_6', reel_id: 'reel_starter_3', user_id: 'creator_sadia', content: 'That lighting transition on the rooftop is crisp ⚡', created_at: now - 3600000 * 6 },
    { id: 'c_7', reel_id: 'reel_starter_3', user_id: 'creator_tanvir', content: 'এনার্জি লেভেল ১০০/১০০! 👏', created_at: now - 3600000 * 4 },
    { id: 'c_8', reel_id: 'reel_starter_4', user_id: 'creator_nabila', content: 'কক্সবাজারের এই দৃশ্য দেখলেই ছুটি নিতে ইচ্ছে করে 🌊', created_at: now - 3600000 * 10 },
    { id: 'c_9', reel_id: 'reel_starter_5', user_id: 'creator_rafi', content: 'Full track কবে রিলিজ হচ্ছে? Loop এ শুনছি!', created_at: now - 3600000 * 8 },
  ];

  for (const c of starterComments) {
    insertComment.run(c.id, c.reel_id, c.user_id, c.content, c.created_at);
  }
}

seedDatabase();
// Sync starter brand labels if database was already seeded
db.prepare("UPDATE reels SET sound_name = REPLACE(sound_name, 'Appy ', 'APY '), hashtags = REPLACE(hashtags, '#AppyReels', '#APYReels') WHERE sound_name LIKE '%Appy %' OR hashtags LIKE '%#AppyReels%'").run();

// --- Auth & Session Helpers ---
interface DbUser {
  id: string;
  mobile: string;
  username: string;
  display_name: string;
  password_hash: string;
  avatar_color: string;
  avatar_initials: string;
  bio: string;
  is_verified: number;
  base_followers: number;
  created_at: number;
}

interface AuthedRequest extends Request {
  currentUser?: DbUser | null;
}

function serializeUser(u: DbUser, viewerId?: string | null) {
  const realFollowers = (db.prepare('SELECT COUNT(*) as c FROM follows WHERE following_id = ?').get(u.id) as { c: number }).c;
  const followingCount = (db.prepare('SELECT COUNT(*) as c FROM follows WHERE follower_id = ?').get(u.id) as { c: number }).c;
  const reelCount = (db.prepare('SELECT COUNT(*) as c FROM reels WHERE user_id = ?').get(u.id) as { c: number }).c;
  const totalLikesRow = db.prepare(`
    SELECT COALESCE(SUM(r.base_likes), 0) + (
      SELECT COUNT(*) FROM likes l JOIN reels r2 ON l.reel_id = r2.id WHERE r2.user_id = ?
    ) as total
    FROM reels r WHERE r.user_id = ?
  `).get(u.id, u.id) as { total: number };

  const isFollowing = viewerId
    ? Boolean(db.prepare('SELECT 1 FROM follows WHERE follower_id = ? AND following_id = ?').get(viewerId, u.id))
    : false;

  return {
    id: u.id,
    mobileMasked: maskMobile(u.mobile),
    username: u.username,
    displayName: u.display_name,
    avatarColor: u.avatar_color,
    avatarInitials: u.avatar_initials,
    bio: u.bio || '',
    isVerified: Boolean(u.is_verified),
    followersCount: u.base_followers + realFollowers,
    followingCount,
    reelsCount: reelCount,
    totalLikes: totalLikesRow?.total ?? 0,
    isFollowing,
  };
}

function setSessionCookie(res: Response, rawToken: string): void {
  const maxAge = 30 * 24 * 60 * 60;
  res.setHeader(
    'Set-Cookie',
    `appy_session=${encodeURIComponent(rawToken)}; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=${maxAge}`
  );
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    'appy_session=; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=0'
  );
}

function createSession(res: Response, userId: string): void {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = sha256(rawToken);
  const now = Date.now();
  const expiresAt = now + 30 * 24 * 60 * 60 * 1000;
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)').run(
    tokenHash,
    userId,
    expiresAt,
    now
  );
  setSessionCookie(res, rawToken);
}

// --- Express App ---
const app = express();
app.set('trust proxy', 1);
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));

// Attach currentUser from session cookie
app.use((req: AuthedRequest, _res: Response, next: NextFunction) => {
  const rawToken = typeof req.cookies?.appy_session === 'string' ? req.cookies.appy_session : '';
  if (!rawToken) {
    req.currentUser = null;
    next();
    return;
  }
  const tokenHash = sha256(rawToken);
  const session = db.prepare('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?').get(tokenHash) as
    | { user_id: string; expires_at: number }
    | undefined;
  if (!session || session.expires_at < Date.now()) {
    if (session) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    }
    req.currentUser = null;
    next();
    return;
  }
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(session.user_id) as DbUser | undefined;
  req.currentUser = user ?? null;
  next();
});

// CSRF protection for cookie-authenticated API mutations
app.use('/api', (req: Request, res: Response, next: NextFunction) => {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }
  if (req.headers['x-requested-with'] !== 'AppyClient') {
    res.status(403).json({ error: 'Invalid request header.' });
    return;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) {
        res.status(403).json({ error: 'Origin mismatch.' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'Invalid origin.' });
      return;
    }
  }
  next();
});

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.currentUser) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  next();
}

// --- Multer Video Upload Setup ---
const ALLOWED_VIDEO_MIMES: Record<string, string> = {
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
  'video/ogg': '.ogg',
};

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = ALLOWED_VIDEO_MIMES[file.mimetype] || '.webm';
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 45 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_VIDEO_MIMES[file.mimetype]) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported video format. Use MP4, WebM, MOV, or OGG.'));
    }
  },
});

// Serve uploaded videos safely with path traversal protection
app.get('/uploads/:filename', (req: Request, res: Response) => {
  const filename = String(req.params.filename || '');
  if (!/^[0-9a-f-]{36}\.(mp4|webm|mov|ogg)$/i.test(filename)) {
    res.status(400).json({ error: 'Invalid filename.' });
    return;
  }
  const resolved = path.resolve(UPLOAD_DIR, filename);
  if (!resolved.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Video not found.' });
    return;
  }
  res.sendFile(resolved);
});

// --- Auth Routes ---
app.get('/api/auth/me', (req: AuthedRequest, res: Response) => {
  if (!req.currentUser) {
    res.json({ user: null });
    return;
  }
  res.json({ user: serializeUser(req.currentUser, req.currentUser.id) });
});

app.post('/api/auth/register', (req: AuthedRequest, res: Response) => {
  const rawMobile = String(req.body?.mobile || '');
  const rawUsername = String(req.body?.username || '').trim().toLowerCase().replace(/^@/, '');
  const displayName = String(req.body?.displayName || '').trim();
  const password = String(req.body?.password || '');

  const mobile = normalizeMobile(rawMobile);
  if (mobile.length < 10 || mobile.length > 15) {
    res.status(400).json({ error: 'Enter a valid mobile number (10–15 digits).' });
    return;
  }
  if (!/^[a-z0-9._]{3,24}$/.test(rawUsername)) {
    res.status(400).json({ error: 'Username must be 3–24 characters (letters, numbers, . or _).' });
    return;
  }
  if (displayName.length < 2 || displayName.length > 40) {
    res.status(400).json({ error: 'Display name must be 2–40 characters.' });
    return;
  }
  if (password.length < 6 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    res.status(400).json({ error: 'Password must be at least 6 characters with letters and numbers.' });
    return;
  }

  const existingMobile = db.prepare('SELECT id FROM users WHERE mobile = ?').get(mobile);
  if (existingMobile) {
    res.status(409).json({ error: 'This mobile number is already registered. Please log in.' });
    return;
  }
  const existingUsername = db.prepare('SELECT id FROM users WHERE username = ?').get(rawUsername);
  if (existingUsername) {
    res.status(409).json({ error: 'That username is already taken. Try another one.' });
    return;
  }

  const id = `usr_${crypto.randomUUID().slice(0, 12)}`;
  const now = Date.now();
  const passwordHash = hashPassword(password);
  const avatarColor = pickAvatarColor(rawUsername);
  const avatarInitials = getInitials(displayName);

  db.prepare(`
    INSERT INTO users (id, mobile, username, display_name, password_hash, avatar_color, avatar_initials, bio, is_verified, base_followers, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?)
  `).run(id, mobile, rawUsername, displayName, passwordHash, avatarColor, avatarInitials, 'New on অ্যাপী ✨', now);

  createSession(res, id);
  const created = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as DbUser;
  res.status(201).json({ user: serializeUser(created, created.id) });
});

app.post('/api/auth/login', (req: AuthedRequest, res: Response) => {
  const mobile = normalizeMobile(String(req.body?.mobile || ''));
  const password = String(req.body?.password || '');

  if (mobile.length < 10 || !password) {
    res.status(400).json({ error: 'Enter your mobile number and password.' });
    return;
  }

  const user = db.prepare('SELECT * FROM users WHERE mobile = ?').get(mobile) as DbUser | undefined;
  if (!user || !verifyPassword(password, user.password_hash)) {
    res.status(401).json({ error: 'Incorrect mobile number or password.' });
    return;
  }

  createSession(res, user.id);
  res.json({ user: serializeUser(user, user.id) });
});

app.post('/api/auth/logout', (req: AuthedRequest, res: Response) => {
  const rawToken = typeof req.cookies?.appy_session === 'string' ? req.cookies.appy_session : '';
  if (rawToken) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(rawToken));
  }
  clearSessionCookie(res);
  res.json({ ok: true });
});

// Forgot Password Step 1: Request OTP
app.post('/api/auth/forgot-password', (req: Request, res: Response) => {
  const mobile = normalizeMobile(String(req.body?.mobile || ''));
  if (mobile.length < 10 || mobile.length > 15) {
    res.status(400).json({ error: 'Enter a valid registered mobile number.' });
    return;
  }

  const user = db.prepare('SELECT * FROM users WHERE mobile = ?').get(mobile) as DbUser | undefined;
  if (!user || user.password_hash === 'seed_locked_creator_account') {
    res.status(404).json({ error: 'No account found with that mobile number. Please sign up first.' });
    return;
  }

  const otpCode = String(crypto.randomInt(100000, 999999));
  const otpId = `otp_${crypto.randomUUID().slice(0, 12)}`;
  const now = Date.now();
  const expiresAt = now + 10 * 60 * 1000;

  db.prepare('DELETE FROM otp_resets WHERE user_id = ?').run(user.id);
  db.prepare(`
    INSERT INTO otp_resets (id, user_id, mobile, otp_hash, attempts, verified, expires_at, created_at)
    VALUES (?, ?, ?, ?, 0, 0, ?, ?)
  `).run(otpId, user.id, mobile, sha256(otpCode), expiresAt, now);

  res.json({
    ok: true,
    mobileMasked: maskMobile(mobile),
    expiresInSeconds: 600,
    // Provided for interactive preview/demo testing as requested
    demoOtp: otpCode,
  });
});

// Forgot Password Step 2: Verify OTP
app.post('/api/auth/verify-otp', (req: Request, res: Response) => {
  const mobile = normalizeMobile(String(req.body?.mobile || ''));
  const otp = String(req.body?.otp || '').replace(/[^\d]/g, '');

  if (mobile.length < 10 || otp.length !== 6) {
    res.status(400).json({ error: 'Enter the 6-digit verification code.' });
    return;
  }

  const record = db
    .prepare('SELECT * FROM otp_resets WHERE mobile = ? ORDER BY created_at DESC LIMIT 1')
    .get(mobile) as
    | {
        id: string;
        user_id: string;
        otp_hash: string;
        attempts: number;
        expires_at: number;
      }
    | undefined;

  if (!record || record.expires_at < Date.now()) {
    res.status(400).json({ error: 'Verification code expired. Please request a new OTP.' });
    return;
  }

  if (record.attempts >= 5) {
    res.status(429).json({ error: 'Too many incorrect attempts. Please request a new OTP.' });
    return;
  }

  const providedHash = sha256(otp);
  if (!crypto.timingSafeEqual(Buffer.from(providedHash), Buffer.from(record.otp_hash))) {
    db.prepare('UPDATE otp_resets SET attempts = attempts + 1 WHERE id = ?').run(record.id);
    res.status(400).json({ error: 'Invalid OTP code. Please try again.' });
    return;
  }

  const resetToken = crypto.randomBytes(24).toString('hex');
  db.prepare('UPDATE otp_resets SET verified = 1, reset_token_hash = ? WHERE id = ?').run(
    sha256(resetToken),
    record.id
  );

  res.json({ ok: true, resetToken });
});

// Forgot Password Step 3: Set New Password
app.post('/api/auth/reset-password', (req: Request, res: Response) => {
  const mobile = normalizeMobile(String(req.body?.mobile || ''));
  const resetToken = String(req.body?.resetToken || '');
  const newPassword = String(req.body?.newPassword || '');

  if (newPassword.length < 6 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
    res.status(400).json({ error: 'New password must be at least 6 characters with letters and numbers.' });
    return;
  }

  const record = db
    .prepare('SELECT * FROM otp_resets WHERE mobile = ? AND verified = 1 ORDER BY created_at DESC LIMIT 1')
    .get(mobile) as
    | {
        id: string;
        user_id: string;
        reset_token_hash: string | null;
        expires_at: number;
      }
    | undefined;

  if (!record || !record.reset_token_hash || record.expires_at < Date.now()) {
    res.status(400).json({ error: 'Reset session expired. Please verify OTP again.' });
    return;
  }

  const providedHash = sha256(resetToken);
  if (!crypto.timingSafeEqual(Buffer.from(providedHash), Buffer.from(record.reset_token_hash))) {
    res.status(400).json({ error: 'Invalid reset token.' });
    return;
  }

  const newHash = hashPassword(newPassword);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, record.user_id);
  db.prepare('DELETE FROM otp_resets WHERE user_id = ?').run(record.user_id);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(record.user_id);

  createSession(res, record.user_id);
  const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(record.user_id) as DbUser;
  res.json({ ok: true, user: serializeUser(updatedUser, updatedUser.id) });
});

// Update profile bio / display name
app.patch('/api/profile', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.currentUser!;
  const displayName = String(req.body?.displayName ?? user.display_name).trim();
  const bio = String(req.body?.bio ?? user.bio).trim().slice(0, 160);

  if (displayName.length < 2 || displayName.length > 40) {
    res.status(400).json({ error: 'Display name must be 2–40 characters.' });
    return;
  }

  db.prepare('UPDATE users SET display_name = ?, avatar_initials = ?, bio = ? WHERE id = ?').run(
    displayName,
    getInitials(displayName),
    bio,
    user.id
  );
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as DbUser;
  res.json({ user: serializeUser(updated, updated.id) });
});

// --- Reels Helpers ---
function mapReelRow(row: Record<string, unknown>, viewerId: string | null) {
  const reelId = String(row.id);
  const authorId = String(row.user_id);
  const realLikes = (db.prepare('SELECT COUNT(*) as c FROM likes WHERE reel_id = ?').get(reelId) as { c: number }).c;
  const commentsCount = (db.prepare('SELECT COUNT(*) as c FROM comments WHERE reel_id = ?').get(reelId) as { c: number }).c;
  const isLiked = viewerId
    ? Boolean(db.prepare('SELECT 1 FROM likes WHERE user_id = ? AND reel_id = ?').get(viewerId, reelId))
    : false;
  const isFollowing = viewerId
    ? Boolean(db.prepare('SELECT 1 FROM follows WHERE follower_id = ? AND following_id = ?').get(viewerId, authorId))
    : false;

  return {
    id: reelId,
    userId: authorId,
    mediaType: row.media_type === 'video' ? 'video' : 'kinetic',
    videoUrl: String(row.video_url || ''),
    posterUrl: String(row.poster_url || ''),
    caption: String(row.caption || ''),
    hashtags: String(row.hashtags || ''),
    soundId: String(row.sound_id || 'dhaka-lofi'),
    soundName: String(row.sound_name || 'Original Sound'),
    filterId: String(row.filter_id || 'original'),
    speed: Number(row.speed || 1),
    trimStart: Number(row.trim_start || 0),
    trimEnd: Number(row.trim_end || 15),
    duration: Number(row.duration || 15),
    overlayText: String(row.overlay_text || ''),
    overlayStyle: String(row.overlay_style || 'coral'),
    sceneMood: String(row.scene_mood || 'rain'),
    likesCount: Number(row.base_likes || 0) + realLikes,
    commentsCount,
    sharesCount: Number(row.base_shares || 0),
    isLiked,
    createdAt: Number(row.created_at),
    author: {
      id: authorId,
      username: String(row.username),
      displayName: String(row.display_name),
      avatarColor: String(row.avatar_color),
      avatarInitials: String(row.avatar_initials),
      isVerified: Boolean(row.is_verified),
      isFollowing,
    },
  };
}

// --- Reels Routes ---
app.get('/api/reels', (req: AuthedRequest, res: Response) => {
  const tab = String(req.query.tab || 'foryou');
  const q = String(req.query.q || '').trim().toLowerCase();
  const userIdFilter = String(req.query.userId || '').trim();
  const likedOnly = req.query.liked === '1';
  const viewerId = req.currentUser?.id ?? null;

  let sql = `
    SELECT r.*, u.username, u.display_name, u.avatar_color, u.avatar_initials, u.is_verified
    FROM reels r
    JOIN users u ON r.user_id = u.id
  `;
  const params: unknown[] = [];
  const clauses: string[] = [];

  if (tab === 'following') {
    if (!viewerId) {
      res.json({ reels: [] });
      return;
    }
    clauses.push('r.user_id IN (SELECT following_id FROM follows WHERE follower_id = ?)');
    params.push(viewerId);
  }

  if (userIdFilter) {
    clauses.push('r.user_id = ?');
    params.push(userIdFilter);
  }

  if (likedOnly) {
    if (!viewerId) {
      res.json({ reels: [] });
      return;
    }
    clauses.push('r.id IN (SELECT reel_id FROM likes WHERE user_id = ?)');
    params.push(viewerId);
  }

  if (q) {
    clauses.push('(LOWER(r.caption) LIKE ? OR LOWER(r.hashtags) LIKE ? OR LOWER(u.username) LIKE ? OR LOWER(u.display_name) LIKE ?)');
    const likePattern = `%${q}%`;
    params.push(likePattern, likePattern, likePattern, likePattern);
  }

  if (clauses.length > 0) {
    sql += ` WHERE ${clauses.join(' AND ')}`;
  }

  sql += ' ORDER BY r.created_at DESC LIMIT 60';

  const rows = db.prepare(sql).all(...params) as Record<string, unknown>[];
  res.json({ reels: rows.map((row) => mapReelRow(row, viewerId)) });
});

// Upload video file
app.post('/api/upload', requireAuth, (req: AuthedRequest, res: Response) => {
  upload.single('video')(req, res, (err: unknown) => {
    if (err) {
      const msg = err instanceof Error ? err.message : 'Failed to upload video.';
      res.status(400).json({ error: msg });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'No video file uploaded.' });
      return;
    }
    res.status(201).json({ videoUrl: `/uploads/${req.file.filename}` });
  });
});

// Create & publish a reel
app.post('/api/reels', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.currentUser!;
  const mediaType = req.body?.mediaType === 'video' ? 'video' : 'kinetic';
  const videoUrl = String(req.body?.videoUrl || '').trim();
  const posterUrl = String(req.body?.posterUrl || '').trim();
  const caption = String(req.body?.caption || '').trim().slice(0, 280);
  const hashtags = String(req.body?.hashtags || '').trim().slice(0, 140);
  const soundId = String(req.body?.soundId || 'dhaka-lofi').slice(0, 40);
  const soundName = String(req.body?.soundName || `Original Sound · @${user.username}`).slice(0, 80);
  const filterId = String(req.body?.filterId || 'original').slice(0, 30);
  const speed = Math.min(2, Math.max(0.5, Number(req.body?.speed) || 1));
  const trimStart = Math.max(0, Number(req.body?.trimStart) || 0);
  const duration = Math.min(60, Math.max(3, Number(req.body?.duration) || 15));
  const trimEnd = Math.min(60, Math.max(trimStart + 2, Number(req.body?.trimEnd) || duration));
  const overlayText = String(req.body?.overlayText || '').trim().slice(0, 60);
  const overlayStyle = String(req.body?.overlayStyle || 'coral').slice(0, 20);
  const sceneMood = String(req.body?.sceneMood || 'rain').slice(0, 20);

  if (!caption) {
    res.status(400).json({ error: 'Please add a caption before posting your reel.' });
    return;
  }

  // Strictly allow only local uploaded videos or local bundled assets
  if (mediaType === 'video') {
    if (!/^\/uploads\/[0-9a-f-]{36}\.(mp4|webm|mov|ogg)$/i.test(videoUrl)) {
      res.status(400).json({ error: 'Invalid uploaded video reference.' });
      return;
    }
  } else {
    if (!/^\/src\/assets\/images\/[a-z0-9_]+\.jpg$/i.test(posterUrl)) {
      res.status(400).json({ error: 'Invalid clip poster reference.' });
      return;
    }
  }

  const safePoster = /^\/src\/assets\/images\/[a-z0-9_]+\.jpg$/i.test(posterUrl)
    ? posterUrl
    : '/src/assets/images/reel_dhaka_rain_1795715667846.jpg';

  const id = `reel_${crypto.randomUUID().slice(0, 12)}`;
  const now = Date.now();

  db.prepare(`
    INSERT INTO reels (
      id, user_id, media_type, video_url, poster_url, caption, hashtags,
      sound_id, sound_name, filter_id, speed, trim_start, trim_end, duration,
      overlay_text, overlay_style, scene_mood, base_likes, base_shares, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?)
  `).run(
    id,
    user.id,
    mediaType,
    mediaType === 'video' ? videoUrl : '',
    safePoster,
    caption,
    hashtags,
    soundId,
    soundName,
    filterId,
    speed,
    trimStart,
    trimEnd,
    duration,
    overlayText,
    overlayStyle,
    sceneMood,
    now
  );

  const row = db
    .prepare(`
      SELECT r.*, u.username, u.display_name, u.avatar_color, u.avatar_initials, u.is_verified
      FROM reels r JOIN users u ON r.user_id = u.id
      WHERE r.id = ?
    `)
    .get(id) as Record<string, unknown>;

  res.status(201).json({ reel: mapReelRow(row, user.id) });
});

// Delete own reel
app.delete('/api/reels/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const reelId = String(req.params.id || '');
  const reel = db.prepare('SELECT id, user_id, video_url FROM reels WHERE id = ?').get(reelId) as
    | { id: string; user_id: string; video_url: string }
    | undefined;
  if (!reel) {
    res.status(404).json({ error: 'Reel not found.' });
    return;
  }
  if (reel.user_id !== req.currentUser!.id) {
    res.status(403).json({ error: 'You can only delete your own reels.' });
    return;
  }
  db.prepare('DELETE FROM reels WHERE id = ?').run(reelId);
  if (reel.video_url && reel.video_url.startsWith('/uploads/')) {
    const filename = path.basename(reel.video_url);
    const resolved = path.resolve(UPLOAD_DIR, filename);
    if (resolved.startsWith(UPLOAD_DIR + path.sep) && fs.existsSync(resolved)) {
      fs.unlinkSync(resolved);
    }
  }
  res.json({ ok: true });
});

// Toggle Like
app.post('/api/reels/:id/like', requireAuth, (req: AuthedRequest, res: Response) => {
  const reelId = String(req.params.id || '');
  const userId = req.currentUser!.id;
  const reel = db.prepare('SELECT id, base_likes FROM reels WHERE id = ?').get(reelId) as
    | { id: string; base_likes: number }
    | undefined;
  if (!reel) {
    res.status(404).json({ error: 'Reel not found.' });
    return;
  }

  const existing = db.prepare('SELECT 1 FROM likes WHERE user_id = ? AND reel_id = ?').get(userId, reelId);
  let isLiked = false;
  if (existing) {
    db.prepare('DELETE FROM likes WHERE user_id = ? AND reel_id = ?').run(userId, reelId);
    isLiked = false;
  } else {
    db.prepare('INSERT INTO likes (user_id, reel_id, created_at) VALUES (?, ?, ?)').run(userId, reelId, Date.now());
    isLiked = true;
  }

  const realLikes = (db.prepare('SELECT COUNT(*) as c FROM likes WHERE reel_id = ?').get(reelId) as { c: number }).c;
  res.json({ isLiked, likesCount: reel.base_likes + realLikes });
});

// Increment Share counter
app.post('/api/reels/:id/share', (req: Request, res: Response) => {
  const reelId = String(req.params.id || '');
  const reel = db.prepare('SELECT id, base_shares FROM reels WHERE id = ?').get(reelId) as
    | { id: string; base_shares: number }
    | undefined;
  if (!reel) {
    res.status(404).json({ error: 'Reel not found.' });
    return;
  }
  db.prepare('UPDATE reels SET base_shares = base_shares + 1 WHERE id = ?').run(reelId);
  res.json({ sharesCount: reel.base_shares + 1 });
});

// Comments List
app.get('/api/reels/:id/comments', (req: Request, res: Response) => {
  const reelId = String(req.params.id || '');
  const rows = db
    .prepare(`
      SELECT c.id, c.reel_id, c.user_id, c.content, c.created_at,
             u.username, u.display_name, u.avatar_color, u.avatar_initials, u.is_verified
      FROM comments c
      JOIN users u ON c.user_id = u.id
      WHERE c.reel_id = ?
      ORDER BY c.created_at DESC
      LIMIT 100
    `)
    .all(reelId) as Record<string, unknown>[];

  res.json({
    comments: rows.map((r) => ({
      id: String(r.id),
      reelId: String(r.reel_id),
      userId: String(r.user_id),
      content: String(r.content),
      createdAt: Number(r.created_at),
      author: {
        id: String(r.user_id),
        username: String(r.username),
        displayName: String(r.display_name),
        avatarColor: String(r.avatar_color),
        avatarInitials: String(r.avatar_initials),
        isVerified: Boolean(r.is_verified),
      },
    })),
  });
});

// Post Comment
app.post('/api/reels/:id/comments', requireAuth, (req: AuthedRequest, res: Response) => {
  const reelId = String(req.params.id || '');
  const content = String(req.body?.content || '').trim().slice(0, 300);
  const user = req.currentUser!;

  if (!content) {
    res.status(400).json({ error: 'Comment cannot be empty.' });
    return;
  }

  const reel = db.prepare('SELECT id FROM reels WHERE id = ?').get(reelId);
  if (!reel) {
    res.status(404).json({ error: 'Reel not found.' });
    return;
  }

  const id = `cmt_${crypto.randomUUID().slice(0, 12)}`;
  const now = Date.now();
  db.prepare('INSERT INTO comments (id, reel_id, user_id, content, created_at) VALUES (?, ?, ?, ?, ?)').run(
    id,
    reelId,
    user.id,
    content,
    now
  );

  const commentsCount = (db.prepare('SELECT COUNT(*) as c FROM comments WHERE reel_id = ?').get(reelId) as { c: number }).c;

  res.status(201).json({
    comment: {
      id,
      reelId,
      userId: user.id,
      content,
      createdAt: now,
      author: {
        id: user.id,
        username: user.username,
        displayName: user.display_name,
        avatarColor: user.avatar_color,
        avatarInitials: user.avatar_initials,
        isVerified: Boolean(user.is_verified),
      },
    },
    commentsCount,
  });
});

// Delete own comment
app.delete('/api/comments/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const commentId = String(req.params.id || '');
  const existing = db.prepare('SELECT id, reel_id, user_id FROM comments WHERE id = ?').get(commentId) as
    | { id: string; reel_id: string; user_id: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Comment not found.' });
    return;
  }
  if (existing.user_id !== req.currentUser!.id) {
    res.status(403).json({ error: 'You can only delete your own comments.' });
    return;
  }
  db.prepare('DELETE FROM comments WHERE id = ?').run(commentId);
  const commentsCount = (db.prepare('SELECT COUNT(*) as c FROM comments WHERE reel_id = ?').get(existing.reel_id) as { c: number }).c;
  res.json({ ok: true, reelId: existing.reel_id, commentsCount });
});

// Follow / Unfollow Creator
app.post('/api/users/:id/follow', requireAuth, (req: AuthedRequest, res: Response) => {
  const targetId = String(req.params.id || '');
  const viewerId = req.currentUser!.id;
  if (targetId === viewerId) {
    res.status(400).json({ error: 'You cannot follow yourself.' });
    return;
  }
  const target = db.prepare('SELECT id, base_followers FROM users WHERE id = ?').get(targetId) as
    | { id: string; base_followers: number }
    | undefined;
  if (!target) {
    res.status(404).json({ error: 'Creator not found.' });
    return;
  }

  const existing = db.prepare('SELECT 1 FROM follows WHERE follower_id = ? AND following_id = ?').get(viewerId, targetId);
  let isFollowing = false;
  if (existing) {
    db.prepare('DELETE FROM follows WHERE follower_id = ? AND following_id = ?').run(viewerId, targetId);
    isFollowing = false;
  } else {
    db.prepare('INSERT INTO follows (follower_id, following_id, created_at) VALUES (?, ?, ?)').run(
      viewerId,
      targetId,
      Date.now()
    );
    isFollowing = true;
  }

  const realFollowers = (db.prepare('SELECT COUNT(*) as c FROM follows WHERE following_id = ?').get(targetId) as { c: number }).c;
  res.json({ isFollowing, followersCount: target.base_followers + realFollowers });
});

// --- Server Startup (Vite Dev Middleware or Static Production Dist) ---
async function startServer(): Promise<void> {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`অ্যাপী (APY) server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
