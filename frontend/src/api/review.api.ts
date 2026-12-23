import api from '../services/api';

export interface GymReview {
  id: string;
  name: string;
  rating: number;
  comment: string | null;
  reply: string | null;
  repliedAt: string | null;
  createdAt: string;
}

export interface GymReviews {
  items: GymReview[];
  stars: Record<string, number>;
  ratingAvg: number;
  ratingCount: number;
  page: number;
  pages: number;
}

export type MyReview = Pick<GymReview, 'id' | 'rating' | 'comment'>;

export const getReviews = async (gymId: string, page = 1) =>
  (await api.get<GymReviews>(`/reviews/gym/${gymId}`, { params: { page } })).data;

export const getMyReview = async (gymId: string) =>
  (await api.get<{ review: MyReview | null; canReview: boolean }>(`/reviews/gym/${gymId}/mine`)).data;

export const saveReview = async (gymId: string, data: { rating: number; comment: string }) =>
  (await api.put<MyReview>(`/reviews/gym/${gymId}`, data)).data;

export const deleteReview = async (id: string) => (await api.delete(`/reviews/${id}`)).data;

export const replyToReview = async (id: string, reply: string) => (await api.put(`/reviews/${id}/reply`, { reply })).data;

export interface SavedGym {
  id: string;
  name: string;
  city: string;
  state: string;
  imageUrl: string | null;
}

export const getSavedGyms = async () => (await api.get<SavedGym[]>('/saved-gyms')).data;

export const setGymSaved = async (gymId: string, saved: boolean) =>
  saved ? api.put(`/saved-gyms/${gymId}`) : api.delete(`/saved-gyms/${gymId}`);
