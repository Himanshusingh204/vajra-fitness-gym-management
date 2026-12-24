import api from '../services/api';

export const activateAccount = async (token: string, password: string) => {
  const response = await api.post('/auth/activate', { token, password });
  return response.data;
};

export const forgotPassword = async (email: string) => {
  const response = await api.post('/auth/forgot-password', { email });
  return response.data;
};

export const resetPassword = async (token: string, newPassword: string) => {
  const response = await api.post('/auth/reset-password', { token, newPassword });
  return response.data;
};

export const getMe = async () => {
  const response = await api.get('/auth/me');
  return response.data;
};

export interface PersonalDetails {
  gender: 'MALE' | 'FEMALE' | 'OTHER' | null;
  dateOfBirth: string | null;
}

export interface TrainerPublicDetails {
  specialization: string | null;
  bio: string | null;
  city: string | null;
  experienceYears: number | null;
}

export interface MyAccount {
  /** Display name. */
  username: string;
  /** Unique username, fixed once chosen. */
  handle: string | null;
  email: string;
  phone: string | null;
  role: string;
  personal: PersonalDetails | null;
  trainer?: TrainerPublicDetails | null;
  trainerStatus?: string;
  gym: { id: string; name: string } | null;
  pendingEmail: string | null;
  emailVerified: boolean;
  /** False until the site can send email, so nobody is asked for something they can't do. */
  canVerifyEmail: boolean;
}

export type AccountUpdate = {
  handle?: string;
  username?: string;
  phone?: string | null;
  personal?: Partial<PersonalDetails>;
  trainer?: Partial<TrainerPublicDetails>;
};

export const getMyAccount = async () => (await api.get<MyAccount>('/auth/profile')).data;

export const updateMyAccount = async (body: AccountUpdate) => (await api.put<MyAccount>('/auth/profile', body)).data;

export const requestEmailChange = async (email: string, password: string) =>
  (await api.post<{ pendingEmail: string; message: string }>('/auth/email-change', { email, password })).data;

export const changePassword = async (currentPassword: string, newPassword: string) => {
  const response = await api.put('/auth/password', { currentPassword, newPassword });
  return response.data;
};

export const acceptTrainerInvite = async (token: string, name: string, password: string) => {
  const response = await api.post('/auth/accept-invite', { token, name, password });
  return response.data;
};

export const deleteAccount = async (password: string): Promise<{ status: 'DELETED' | 'REQUESTED'; message: string }> =>
  (await api.post('/auth/delete-account', { password })).data;

export const verifyEmail = async (token: string) => (await api.post<{ message: string }>('/auth/verify-email', { token })).data;

export const resendVerification = async () => (await api.post<{ message: string }>('/auth/verify-email/send')).data;

export const getTwoFactor = async () => (await api.get<{ enabled: boolean; recoveryCodesLeft: number }>('/auth/2fa')).data;

export const setupTwoFactor = async (password: string) => (await api.post<{ secret: string; otpauthUrl: string }>('/auth/2fa/setup', { password })).data;

export const enableTwoFactor = async (code: string) => (await api.post<{ recoveryCodes: string[] }>('/auth/2fa/enable', { code })).data;

export const disableTwoFactor = async (password: string, code: string) => (await api.post('/auth/2fa/disable', { password, code })).data;
