import { api } from './session';
import type { Fee, Membership } from './types';

// What a gym owner does from the app.
export const PAYMENT_METHODS = ['CASH', 'UPI', 'CARD', 'BANK_TRANSFER'] as const;
export const EXPENSE_CATEGORIES = ['RENT', 'ELECTRICITY', 'INTERNET', 'SALARIES', 'MAINTENANCE', 'EQUIPMENT', 'MARKETING', 'CLEANING', 'SOFTWARE', 'MISC'] as const;

type NewMember = { username: string; email: string; phone?: string; planId?: string };
export const addMember = (gymId: string, body: NewMember) =>
  api.post<{ memberDetails: { id: string }; activationLink: string | null }>(`/members/gym/${gymId}`, body);
// Making a member active also starts their membership and raises its fee.
export const setMemberStatus = (id: string, status: 'ACTIVE' | 'INACTIVE') => api.put(`/members/${id}`, { status });

export const markFeePaid = (id: string, paymentMethod: string) => api.put<Fee>(`/fees/${id}`, { status: 'PAID', paymentMethod });
export const addFee = (gymId: string, body: { memberId: string; amount: number; dueDate: string; status: 'PAID' | 'PENDING'; paymentMethod?: string; notes?: string }) =>
  api.post<Fee>(`/fees/gym/${gymId}`, body);

export const getMemberships = (gymId: string, memberId: string) => api.get<Membership[]>(`/memberships/gym/${gymId}`, { memberId });
export const renewMembership = (gymId: string, membershipId: string, planId?: string) =>
  api.post(`/memberships/gym/${gymId}/renew`, { membershipId, planId });

export const messageMember = (gymId: string, memberId: string, title: string, message: string) =>
  api.post(`/reminders/gym/${gymId}`, { title, message, audience: 'SELECTED', memberIds: [memberId], sendEmail: true });

export const updateEnquiry = (id: string, status: 'CONVERTED' | 'CLOSED' | 'PENDING') => api.put(`/enquiries/${id}`, { status });
export const deleteExpense = (id: string) => api.del(`/expenses/${id}`);
