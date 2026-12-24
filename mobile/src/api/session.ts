import { reportReach } from '../lib/connection';
import { createCopies } from '../lib/copies';
import { disk } from '../lib/disk';
import { storage } from '../lib/storage';
import { createApiClient } from './client';

export const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://vajra-fitness-gym-management.vercel.app/api';
export const SITE_URL = process.env.EXPO_PUBLIC_SITE_URL || 'https://vajra-fitness-gym-management.vercel.app';

const REFRESH_KEY = 'vf.refreshToken';
const GYM_KEY = 'vf.memberGymId';

// The access token only ever lives in memory. The refresh token is kept by `storage`.
let accessToken: string | null = null;

const tokens = {
  getAccess: () => accessToken,
  setAccess: (token: string | null) => {
    accessToken = token;
  },
  getRefresh: () => storage.get(REFRESH_KEY),
  setRefresh: (token: string | null) => storage.set(REFRESH_KEY, token),
};

let sessionEndedListener: (() => void) | null = null;
export const onSessionEnded = (listener: (() => void) | null) => {
  sessionEndedListener = listener;
};

// The member's chosen gym, kept so the choice survives a restart.
let memberGymId: string | null = null;
export const setMemberGymId = (gymId: string | null) => {
  memberGymId = gymId;
  storage.set(GYM_KEY, gymId).catch(() => {});
};

export const getMemberGymId = () => memberGymId;

export const loadMemberGymId = async () => {
  memberGymId = await storage.get(GYM_KEY).catch(() => null);
};

export const copies = createCopies(disk);

export const api = createApiClient({
  baseUrl: API_URL,
  tokens,
  copies,
  onReach: reportReach,
  getGymId: () => memberGymId,
  onSessionEnded: () => {
    setMemberGymId(null);
    sessionEndedListener?.();
  },
});

export const saveSession = async (token: string, refreshToken: string) => {
  tokens.setAccess(token);
  await tokens.setRefresh(refreshToken);
};

export const clearSession = async () => {
  setMemberGymId(null);
  tokens.setAccess(null);
  await tokens.setRefresh(null);
};

export const getRefreshToken = tokens.getRefresh;
export const getAccessToken = tokens.getAccess;
