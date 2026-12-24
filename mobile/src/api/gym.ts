import { api } from './session';
import type {
  AttendanceRecord,
  Booking,
  BookingStatus,
  Enquiry,
  CheckoutOrder,
  Fee,
  GymAttendance,
  GymMember,
  GymPage,
  GymSort,
  GymStats,
  Membership,
  MemberProfile,
  MyAttendance,
  MyGym,
  PublicGym,
  WorkoutSlip,
} from './types';

export const listGyms = () => api.get<PublicGym[]>('/gym');

export type GymSearch = {
  q?: string;
  city?: string;
  facility?: string;
  minPrice?: string;
  maxPrice?: string;
  sort: GymSort;
  page: number;
};

export const searchGyms = (s: GymSearch) => api.get<GymPage>('/gym', { ...s, limit: 12, paged: 1 });
export const getGymCities = () => api.get<string[]>('/gym/cities');

// The same key returns the same order, so a retry after a dropped connection can't double-charge.
export const createOrder = (gymId: string, planId: string, idempotencyKey: string) =>
  api.post<CheckoutOrder>('/orders', { gymId, planId }, true, { 'Idempotency-Key': idempotencyKey });

// Member self-service
export const getMyProfile = () => api.get<MemberProfile>('/members/my-profile');
export const getMyGyms = () => api.get<MyGym[]>('/members/my-gyms');
export const getMyMemberships = () => api.get<Membership[]>('/memberships/my');
export const getMyAttendance = () => api.get<MyAttendance>('/attendance/my');
export const checkOutMyself = () => api.post<AttendanceRecord>('/attendance/my/check-out');
export const checkOutVisit = (id: string) => api.post<AttendanceRecord>(`/attendance/${id}/check-out`);
export const checkInMyself = () => api.post<AttendanceRecord>('/attendance/my/check-in');
export const getMemberFees = (memberId: string) => api.get<Fee[]>(`/fees/member/${memberId}`);
export const joinGym = (gymId: string) => api.post<{ message: string }>('/members/enroll', { gymId });
export const getMemberWorkouts = (memberId: string) => api.get<WorkoutSlip[]>(`/workouts/member/${memberId}`);

// Gym side (partner, staff, trainer as the backend allows)
export const getGymMembers = (gymId: string) => api.get<GymMember[]>(`/members/gym/${gymId}`);
export const getMember = (id: string) => api.get<GymMember & { gym: { name: string } }>(`/members/${id}`);
export const getGymStats = (gymId: string) => api.get<GymStats>(`/gym/${gymId}/stats`);
export const getGymFees = (gymId: string) => api.get<Fee[]>(`/fees/gym/${gymId}`);
export const getEnquiries = (gymId: string) => api.get<Enquiry[]>(`/enquiries/gym/${gymId}`);
export const getGymAttendance = (gymId: string, date: string) =>
  api.get<GymAttendance>(`/attendance/gym/${gymId}`, { date, limit: 100 });
export const markAttendance = (gymId: string, memberId: string) =>
  api.post<AttendanceRecord>(`/attendance/gym/${gymId}`, { memberId });

// Trainer
export const getTrainerBookings = () => api.get<Booking[]>('/bookings/trainer/my');
export const updateBooking = (id: string, status: BookingStatus) => api.patch<Booking>(`/bookings/${id}`, { status });
export const getGymWorkouts = (gymId: string) => api.get<WorkoutSlip[]>(`/workouts/gym/${gymId}`);
export const createWorkout = (memberId: string, body: { title?: string; exercises: string; validUntil?: string }) =>
  api.post<WorkoutSlip>(`/workouts/member/${memberId}`, body);
