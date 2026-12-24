import api from '../services/api';

export const getGymAttendance = async (gymId: string, params?: { date?: string; search?: string; status?: string; page?: number; limit?: number }) => {
  const response = await api.get(`/attendance/gym/${gymId}`, { params });
  return response.data;
};

export const markAttendance = async (gymId: string, body: { memberId?: string; staffId?: string }) => {
  const response = await api.post(`/attendance/gym/${gymId}`, body);
  return response.data;
};

export type TrainerApplication = {
  id: string;
  status: 'PENDING' | 'ACTIVE' | 'REJECTED';
  specialization: string | null;
  experienceYears: number | null;
  city: string | null;
  bio: string | null;
  joiningDate: string;
  gymId: string;
  user: { id: string; username: string; email: string; phone: string | null; createdAt: string };
};

export const getTrainerApplications = async (gymId: string): Promise<TrainerApplication[]> =>
  (await api.get(`/staff/gym/${gymId}/trainer-applications`)).data;

export const approveTrainerApplication = async (id: string) =>
  (await api.put(`/staff/trainer-applications/${id}/approve`, {})).data;

export const rejectTrainerApplication = async (id: string, reason?: string) =>
  (await api.put(`/staff/trainer-applications/${id}/reject`, reason ? { reason } : {})).data;

export const checkOut = async (attendanceId: string) => (await api.post(`/attendance/${attendanceId}/check-out`)).data;

export type StaffChanges = { username?: string; phone?: string; roleSpecifics?: string; branchId?: string | null; salary?: number | null; hourlyRate?: number | null };
export const updateStaff = async (id: string, data: StaffChanges) => (await api.put(`/staff/${id}`, data)).data;
