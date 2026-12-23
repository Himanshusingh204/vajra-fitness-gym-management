import api from '../services/api';

// Gets the current logged in member's profile
export const getMyProfile = async () => {
  const response = await api.get('/members/my-profile');
  return response.data;
};

// Gets workout slips assigned to the member
export const getMyWorkouts = async (memberId: string) => {
  const response = await api.get(`/workouts/member/${memberId}`);
  return response.data;
};

// Gets the fees/payments for the member
export const getMyFees = async (memberId: string) => {
  const response = await api.get(`/fees/member/${memberId}`);
  return response.data;
};

// Gets all members of a gym (Gym Admin / Super Admin / Trainer at that gym)
export const getGymMembers = async (gymId: string) => {
  const response = await api.get(`/members/gym/${gymId}`);
  return response.data;
};

export interface MyGym {
  memberId: string;
  gymId: string;
  status: string;
  joiningDate: string;
  gym: { id: string; name: string; city: string; logoUrl: string | null };
  activeMembership: { id: string; status: string; startDate: string; endDate: string; planId: string } | null;
}

// Every gym the signed-in member belongs to, default gym first
export const getMyGyms = async (): Promise<MyGym[]> => {
  const response = await api.get('/members/my-gyms');
  return response.data;
};

export interface ImportResult {
  imported: number;
  skipped: number;
  errors: { row: number; email: string | null; error: string }[];
}

export const importMembers = async (gymId: string, csv: string, planId?: string): Promise<ImportResult> =>
  (await api.post(`/members/gym/${gymId}/import`, { csv, ...(planId ? { planId } : {}) })).data;

export const getActivationLink = async (memberId: string): Promise<{ activationLink: string }> =>
  (await api.post(`/members/${memberId}/activation-link`)).data;
