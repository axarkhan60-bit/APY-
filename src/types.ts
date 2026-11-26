export interface UserProfile {
  id: string;
  mobileMasked: string;
  username: string;
  displayName: string;
  avatarColor: string;
  avatarInitials: string;
  bio: string;
  isVerified: boolean;
  followersCount: number;
  followingCount: number;
  reelsCount: number;
  totalLikes: number;
  isFollowing?: boolean;
}

export interface ReelAuthor {
  id: string;
  username: string;
  displayName: string;
  avatarColor: string;
  avatarInitials: string;
  isVerified: boolean;
  isFollowing: boolean;
}

export interface Reel {
  id: string;
  userId: string;
  mediaType: 'video' | 'kinetic';
  videoUrl: string;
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
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  isLiked: boolean;
  createdAt: number;
  author: ReelAuthor;
}

export interface ReelComment {
  id: string;
  reelId: string;
  userId: string;
  content: string;
  createdAt: number;
  author: {
    id: string;
    username: string;
    displayName: string;
    avatarColor: string;
    avatarInitials: string;
    isVerified: boolean;
  };
}

export type AppTab = 'home' | 'discover' | 'profile';
export type FeedFilter = 'foryou' | 'following';
export type AuthModalMode = 'login' | 'signup' | 'forgot';
