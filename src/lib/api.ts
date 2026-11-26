import type { Reel, ReelComment, UserProfile } from '../types';

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'AppyClient');
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Something went wrong. Please try again.');
  }
  return data as T;
}

export const api = {
  // Auth
  getMe: () => request<{ user: UserProfile | null }>('/api/auth/me'),

  register: (payload: {
    mobile: string;
    username: string;
    displayName: string;
    password: string;
  }) =>
    request<{ user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { mobile: string; password: string }) =>
    request<{ user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: () =>
    request<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    }),

  forgotPassword: (mobile: string) =>
    request<{
      ok: boolean;
      mobileMasked: string;
      expiresInSeconds: number;
      demoOtp: string;
    }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ mobile }),
    }),

  verifyOtp: (mobile: string, otp: string) =>
    request<{ ok: boolean; resetToken: string }>('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ mobile, otp }),
    }),

  resetPassword: (mobile: string, resetToken: string, newPassword: string) =>
    request<{ ok: boolean; user: UserProfile }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ mobile, resetToken, newPassword }),
    }),

  updateProfile: (payload: { displayName: string; bio: string }) =>
    request<{ user: UserProfile }>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Reels
  getReels: (params?: { tab?: 'foryou' | 'following'; q?: string; userId?: string; liked?: boolean }) => {
    const sp = new URLSearchParams();
    if (params?.tab) sp.set('tab', params.tab);
    if (params?.q) sp.set('q', params.q);
    if (params?.userId) sp.set('userId', params.userId);
    if (params?.liked) sp.set('liked', '1');
    const query = sp.toString();
    return request<{ reels: Reel[] }>(`/api/reels${query ? `?${query}` : ''}`);
  },

  uploadVideo: (file: Blob, filename = 'reel.webm') => {
    const form = new FormData();
    form.append('video', file, filename);
    return request<{ videoUrl: string }>('/api/upload', {
      method: 'POST',
      body: form,
    });
  },

  createReel: (payload: {
    mediaType: 'video' | 'kinetic';
    videoUrl?: string;
    posterUrl: string;
    caption: string;
    hashtags: string;
    soundId: string;
    soundName: string;
    filterId: string;
    speed: number;
    trimStart: number;
    trimEnd: number;
    duration: number;
    overlayText: string;
    overlayStyle: string;
    sceneMood: string;
  }) =>
    request<{ reel: Reel }>('/api/reels', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteReel: (reelId: string) =>
    request<{ ok: boolean }>(`/api/reels/${encodeURIComponent(reelId)}`, {
      method: 'DELETE',
    }),

  toggleLike: (reelId: string) =>
    request<{ isLiked: boolean; likesCount: number }>(`/api/reels/${encodeURIComponent(reelId)}/like`, {
      method: 'POST',
    }),

  incrementShare: (reelId: string) =>
    request<{ sharesCount: number }>(`/api/reels/${encodeURIComponent(reelId)}/share`, {
      method: 'POST',
    }),

  // Comments
  getComments: (reelId: string) =>
    request<{ comments: ReelComment[] }>(`/api/reels/${encodeURIComponent(reelId)}/comments`),

  postComment: (reelId: string, content: string) =>
    request<{ comment: ReelComment; commentsCount: number }>(
      `/api/reels/${encodeURIComponent(reelId)}/comments`,
      {
        method: 'POST',
        body: JSON.stringify({ content }),
      }
    ),

  deleteComment: (commentId: string) =>
    request<{ ok: boolean; reelId: string; commentsCount: number }>(
      `/api/comments/${encodeURIComponent(commentId)}`,
      {
        method: 'DELETE',
      }
    ),

  // Social
  toggleFollow: (userId: string) =>
    request<{ isFollowing: boolean; followersCount: number }>(
      `/api/users/${encodeURIComponent(userId)}/follow`,
      {
        method: 'POST',
      }
    ),
};
