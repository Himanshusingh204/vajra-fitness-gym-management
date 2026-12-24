import api from '../services/api';

export interface NutritionPlan {
  id: string;
  title: string;
  calories?: number | null;
  meals: string;
  createdAt: string;
  updatedAt: string;
  /** Set when a trainer or the gym wrote it. */
  assignedBy?: { username: string } | null;
}

export interface NutritionMeal {
  label: string;
  items: string;
}

export const getMyNutritionPlans = async () => {
  const response = await api.get<NutritionPlan[]>('/nutrition');
  return response.data;
};

export const createNutritionPlan = async (data: {
  title: string;
  calories?: number | null;
  meals: string;
}) => {
  const response = await api.post<NutritionPlan>('/nutrition', data);
  return response.data;
};

export const deleteNutritionPlan = async (id: string) => {
  const response = await api.delete(`/nutrition/${id}`);
  return response.data;
};

export const parseNutritionMeals = (raw: string): NutritionMeal[] => {
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
};

export type GymDiet = NutritionPlan & { user: { username: string } };

export const getGymDiets = async (gymId: string) => (await api.get<GymDiet[]>(`/workouts/diets/gym/${gymId}`)).data;

export const assignDiet = async (memberId: string, data: { title: string; calories: number | null; meals: string }) =>
  (await api.post<GymDiet>(`/workouts/diets/member/${memberId}`, data)).data;

export const deleteDiet = async (id: string) => (await api.delete(`/workouts/diets/${id}`)).data;
