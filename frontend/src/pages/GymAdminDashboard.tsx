import { useState, useMemo } from 'react';
import { Link, Navigate, useNavigate, useOutletContext, useSearchParams } from 'react-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Users, CreditCard, Dumbbell, ClipboardList, Diamond, Plus, Pencil, Trash2, CheckCircle, XCircle, ClipboardCheck, Download, Printer, Calendar, CalendarDays, Gift, TrendingUp, TrendingDown, Activity, ArrowUpRight, ArrowDownRight, PieChart, Award, RotateCcw, IndianRupee } from 'lucide-react';
import api, { downloadFile, printFile } from '../services/api';
import { getGymBookings, updateBookingStatus, getGymMemberships, createMembership, renewMembership } from '../api/booking.api';
import { getMyNotifications, markAllNotificationsRead, markNotificationRead } from '../api/notification.api';
import { getGymNotices, createNotice, updateNotice, deleteNotice } from '../api/notice.api';
import { getActivationLink } from '../api/member.api';
import { useNotificationStore } from '../store/useNotificationStore';
import { getEquipment, addEquipment, updateEquipment, deleteEquipment } from '../api/equipment.api';
import { getBranches, createBranch, deleteBranch, type GymBranch } from '../api/branch.api';
import { getReferrals, createReferral, updateReferralStatus, getReferralStats } from '../api/referral.api';
import TrainerInvites from '../components/gym-admin/TrainerInvites';
import TrainerApplications from '../components/gym-admin/TrainerApplications';
import { getGymAnalytics, getTrainerPerformance, type TrainerPerformance } from '../api/reports.api';
import { getMyGymSubscription, getInvoices } from '../api/saas.api';
import { localDateString } from '../utils/format';
import { LineChart, BarChart, AreaChart, DonutChart, HeatmapChart } from '../components/charts';
import { ExercisePlanEditor, ExercisePlanView } from '../components/ExercisePlan';
import { serializeExercisePlan, type ExerciseItem } from '../utils/exercisePlan';
import { ConfirmDialog } from '../components/ConfirmDialog';
import InventoryTab from './gymadmin/InventoryTab';
import ExpensesTab from './gymadmin/ExpensesTab';
import ClassesTab from './gymadmin/ClassesTab';
import PayrollTab from './gymadmin/PayrollTab';
import EmptyState from '../components/ui/EmptyState';
import { PageLoader } from '../components/PageLoader';
import StatTile from '../components/ui/StatTile';
import WebsiteRequestCard from './gymadmin/WebsiteRequestCard';
import GymProfileEditor from '../components/gym-admin/GymProfileEditor';
import SupportTab from './gymadmin/SupportTab';
import EarningsTab from './gymadmin/EarningsTab';
import RemindersTab from './gymadmin/RemindersTab';
import ReviewsTab from './gymadmin/ReviewsTab';
import ImportMembers from './gymadmin/ImportMembers';
import AccountingExport from './gymadmin/AccountingExport';
import ReportDownloads from './gymadmin/ReportDownloads';
import DietPlans from '../components/DietPlans';
import { useListFilter } from '../components/ui/useListFilter';
import Avatar from '../components/ui/Avatar';
import ItemPhoto, { PhotoField } from '../components/ui/ItemPhoto';
import MemberPanel from './gymadmin/MemberPanel';
import PhotoBanner from '../components/ui/PhotoBanner';
import { dailyPhoto } from '../utils/samplePhoto';
import BusinessTab from './gymadmin/BusinessTab';
import WhatsAppLink from '../components/WhatsAppLink';
import { checkOut } from '../api/staff.api';
import { freezeMembership, unfreezeMembership } from '../api/booking.api';
import { errorText } from '../utils/errorText';
import StaffEditor, { type EditableStaff } from './gymadmin/StaffEditor';
import StopPlan from './gymadmin/StopPlan';
import EquipmentService from './gymadmin/EquipmentService';
import ExportButtons from '../components/ExportButtons';
import PlanLock from '../components/PlanLock';
import AccountSettings from './AccountSettings';

type Plan = { id: string; name: string; description: string | null; duration: number; price: number; isActive: boolean };
type Member = { id: string; status: string; joiningDate: string; user: { id: string; username: string; email: string; phone: string | null }; membershipPlan: Plan | null; branch?: { id: string; name: string } | null };
type WorkoutSlip = { id: string; title: string | null; exercises: string; assignedDate: string; validUntil: string | null; member: { id: string; user: { username: string; email: string } }; trainer: { id: string; user: { username: string } } | null };
type StaffEntry = { id: string; role: string; specialization: string | null; salary?: number | null; hourlyRate?: number | null; joiningDate: string; user: { id: string; username: string; email: string; phone: string | null }; branch?: { id: string; name: string } | null };
type AttendanceRecord = { id: string; checkIn: string; checkOut: string | null; status: string; member: { user: { username: string } } | null; staff: { user: { username: string } } | null };
type GymStats = { totalMembers: number; activeMembers: number; pendingMembers: number; trainers: number; staff: number; totalRevenue: number; revenueThisMonth: number; pendingFees: number; attendanceToday: number; plans: number; notices: number; plansEndingSoon: number; quietMembers: number };

const EQUIPMENT_CONDITION: Record<string, string> = { OPERATIONAL: 'Working', MAINTENANCE: 'Being serviced', DAMAGED: 'Damaged', RETIRED: 'Retired' };

const EMPTY_EQUIPMENT = { name: '', serialNumber: '', purchaseDate: '', purchaseCost: 0, warrantyExpiry: '', location: '', condition: 'OPERATIONAL', notes: '', imageUrl: '' };

const statusBadge = (status: string) => {
  const map: Record<string, string> = {
    PAID: 'bg-green-100 text-green-700',
    PENDING: 'bg-amber-100 text-amber-700',
    OVERDUE: 'bg-red-100 text-red-700',
    REFUNDED: 'bg-purple-100 text-purple-700',
    PARTIALLY_REFUNDED: 'bg-purple-100 text-purple-700',
  };
  return <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${map[status] || 'bg-gray-100 text-gray-600'}`}>{status}</span>;
};

const GymAdminDashboard = () => {
  const activeTab = useOutletContext<string | undefined>() ?? '';
  const navigate = useNavigate();
  // Trainers and staff share one form and one endpoint; the page decides the role.
  const teamRole = activeTab === 'trainers' ? 'TRAINER' : 'STAFF';
  const [confirmAction, setConfirmAction] = useState<{ title: string; message: string; confirmLabel?: string; onConfirm: () => void } | null>(null);
  const qc = useQueryClient();
  const today = localDateString();
  const [attendanceDate, setAttendanceDate] = useState(today);
  // The member whose panel is open; Ctrl+K links here too.
  const [params, setParams] = useSearchParams();
  const openMember = params.get('open');

  const { data: branch, isLoading: branchLoading } = useQuery({
    queryKey: ['my-branch'],
    queryFn: () => api.get('/gym/my-branch').then((r) => r.data),
    refetchInterval: 60000,
  });

  const { data: branches = [], isLoading: branchesLoading } = useQuery<GymBranch[]>({
    queryKey: ['branches', branch?.id],
    queryFn: () => getBranches(branch?.id),
    enabled: !!branch?.id,
    refetchInterval: 60000,
  });
  const [branchFilter, setBranchFilter] = useState('');
  const approvedBranches = useMemo(
    () => branches.filter((b) => b.status === 'APPROVED' && b.isActive),
    [branches]
  );

  const { data: stats, isLoading: statsLoading } = useQuery<GymStats>({
    queryKey: ['gym-stats', branch?.id],
    queryFn: () => api.get(`/gym/${branch?.id}/stats`).then((r) => r.data),
    enabled: !!branch?.id,
    refetchInterval: 30000,
  });

  const { data: members = [], isLoading: membersLoading } = useQuery<Member[]>({
    queryKey: ['members', branch?.id, branchFilter],
    queryFn: () => api.get(`/members/gym/${branch?.id}`, { params: branchFilter ? { branchId: branchFilter } : undefined }).then((r) => r.data),
    enabled: !!branch?.id && ['members', 'memberships', 'fees', 'workouts', 'attendance', 'referrals', 'reports'].includes(activeTab),
    refetchInterval: 30000,
  });

  const { data: plans = [], isLoading: plansLoading } = useQuery<Plan[]>({
    queryKey: ['plans', branch?.id],
    queryFn: () => api.get(`/plans/admin/gym/${branch?.id}`).then((r) => r.data),
    enabled: !!branch?.id && ['members', 'plans', 'memberships', 'fees', 'reports'].includes(activeTab),
    refetchInterval: 30000,
  });

  const { data: fees = [], isLoading: feesLoading } = useQuery({
    queryKey: ['fees', branch?.id],
    queryFn: () => api.get(`/fees/gym/${branch?.id}`).then((r) => r.data),
    enabled: !!branch?.id && (activeTab === 'fees' || activeTab === 'reports'),
    refetchInterval: 30000,
  });

  const { data: workouts = [], isLoading: workoutsLoading } = useQuery<WorkoutSlip[]>({
    queryKey: ['workouts', branch?.id],
    queryFn: () => api.get(`/workouts/gym/${branch?.id}`).then((r) => r.data),
    enabled: !!branch?.id && activeTab === 'workouts',
    refetchInterval: 30000,
  });

  const { data: staffData, isLoading: staffLoading } = useQuery<{ trainers: StaffEntry[]; staff: StaffEntry[] }>({
    queryKey: ['staff', branch?.id, branchFilter],
    queryFn: () => api.get(`/staff/gym/${branch?.id}`, { params: branchFilter ? { branchId: branchFilter } : undefined }).then((r) => r.data),
    enabled: !!branch?.id && ['staff', 'trainers', 'workouts', 'attendance'].includes(activeTab),
    refetchInterval: 30000,
  });

  const { data: attendance = [], isLoading: attendanceLoading } = useQuery<AttendanceRecord[]>({
    queryKey: ['attendance', branch?.id, branchFilter, attendanceDate],
    queryFn: () => api.get(`/attendance/gym/${branch?.id}`, { params: { date: attendanceDate, limit: 100, ...(branchFilter ? { branchId: branchFilter } : {}) } }).then((r) => r.data.records),
    enabled: !!branch?.id && activeTab === 'attendance',
    refetchInterval: 30000,
  });

  const { data: enquiries = [], isLoading: enquiriesLoading } = useQuery({
    queryKey: ['enquiries', branch?.id],
    queryFn: () => api.get(`/enquiries/gym/${branch?.id}`).then((r) => r.data),
    enabled: !!branch?.id && (activeTab === 'overview' || activeTab === 'enquiries'),
    refetchInterval: 30000,
  });

  const { data: bookings = [], isLoading: bookingsLoading } = useQuery({
    queryKey: ['gymBookings', branch?.id],
    queryFn: () => getGymBookings(branch?.id),
    enabled: !!branch?.id && ['bookings', 'overview'].includes(activeTab),
    refetchInterval: 30000,
  });

  const { data: memberships = [], isLoading: membershipsLoading } = useQuery({
    queryKey: ['gymMemberships', branch?.id],
    queryFn: () => getGymMemberships(branch?.id),
    enabled: !!branch?.id && activeTab === 'memberships',
    refetchInterval: 20000,
  });

  const { data: notifs, isLoading: notifsLoading } = useQuery({
    queryKey: ['adminNotifications'],
    queryFn: () => getMyNotifications({ limit: 50 }),
    enabled: activeTab === 'notifications',
    refetchInterval: 30000,
  });

  // ---------- Notices ----------
  const { data: notices = [], isLoading: noticesLoading } = useQuery({
    queryKey: ['gymNotices', branch?.id],
    queryFn: () => getGymNotices(branch?.id),
    enabled: !!branch?.id && activeTab === 'notices',
    refetchInterval: 30000,
  });

  // ---------- My SaaS Subscription ----------
  const { data: subscription, isLoading: subscriptionLoading } = useQuery({
    queryKey: ['my-gym-subscription'],
    queryFn: getMyGymSubscription,
  });
  // Without a plan the console is read-only but everything can still be viewed, same as the server.
  const hasFeature = (feature: string) => !!subscription && (!subscription.hasSubscription || subscription.features.includes(feature));

  // ---------- Analytics ----------
  const { data: analytics, isLoading: analyticsLoading } = useQuery({
    queryKey: ['gymAnalytics', branch?.id],
    queryFn: () => getGymAnalytics(branch?.id),
    enabled: !!branch?.id && hasFeature('advanced-reports') && ['analytics', 'overview'].includes(activeTab),
    refetchInterval: 60000,
  });

  const { data: trainerPerformance = [], isLoading: trainerPerformanceLoading } = useQuery<TrainerPerformance[]>({
    queryKey: ['trainerPerformance', branch?.id],
    queryFn: () => getTrainerPerformance(branch?.id),
    enabled: !!branch?.id && hasFeature('advanced-reports') && activeTab === 'analytics',
    refetchInterval: 60000,
  });

  const { data: subscriptionInvoices = [], isLoading: invoicesLoading } = useQuery({
    queryKey: ['my-saas-invoices'],
    queryFn: getInvoices,
    enabled: activeTab === 'subscription',
  });

  const [noticeForm, setNoticeForm] = useState({ title: '', content: '' });
  const [editingNotice, setEditingNotice] = useState<any>(null);
  const createNoticeMut = useMutation({
    mutationFn: (data: typeof noticeForm) => createNotice(branch?.id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['gymNotices', branch?.id] });
      setNoticeForm({ title: '', content: '' });
    },
  });
  const updateNoticeMut = useMutation({
    mutationFn: ({ id, data }: { id: string; data: typeof noticeForm }) => updateNotice(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['gymNotices', branch?.id] });
      setEditingNotice(null);
      setNoticeForm({ title: '', content: '' });
    },
  });
  const deleteNoticeMut = useMutation({
    mutationFn: (id: string) => deleteNotice(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['gymNotices', branch?.id] }),
  });

  const updateBookingStatusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => updateBookingStatus(id, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['gymBookings', branch?.id] });
      qc.invalidateQueries({ queryKey: ['gym-stats', branch?.id] });
    },
  });

  const markAllRead = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['adminNotifications'] }),
  });

  const markRead = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['adminNotifications'] }),
  });


  // ---------- Memberships ----------
  const [membershipForm, setMembershipForm] = useState({ memberId: '', planId: '', startDate: '', discount: 0, paymentStatus: 'PENDING', paymentMethod: '', transactionId: '', notes: '' });
  const createMembershipMut = useMutation({
    mutationFn: (data: typeof membershipForm) => createMembership(branch?.id, { ...data, planId: data.planId || undefined, discount: Number(data.discount), startDate: data.startDate || undefined, paymentMethod: data.paymentMethod || undefined, transactionId: data.transactionId || undefined, notes: data.notes || undefined }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['gymMemberships', branch?.id] });
      qc.invalidateQueries({ queryKey: ['members', branch?.id] });
      qc.invalidateQueries({ queryKey: ['fees', branch?.id] });
      qc.invalidateQueries({ queryKey: ['gym-stats', branch?.id] });
      setMembershipForm({ memberId: '', planId: '', startDate: '', discount: 0, paymentStatus: 'PENDING', paymentMethod: '', transactionId: '', notes: '' });
    },
  });
  const renewMembershipMut = useMutation({
    mutationFn: ({ membershipId, planId, discount, paymentStatus }: { membershipId: string; planId?: string; discount: number; paymentStatus: string }) =>
      renewMembership(branch?.id, { membershipId, planId: planId || undefined, discount: Number(discount), paymentStatus }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['gymMemberships', branch?.id] });
      qc.invalidateQueries({ queryKey: ['members', branch?.id] });
      qc.invalidateQueries({ queryKey: ['fees', branch?.id] });
      qc.invalidateQueries({ queryKey: ['gym-stats', branch?.id] });
    },
  });
  const [renewTarget, setRenewTarget] = useState<any>(null);
  const [renewPlanId, setRenewPlanId] = useState('');
  const [renewDiscount, setRenewDiscount] = useState(0);

  // Form shows the saved branch until the user edits a field.
  type BranchForm = { imageUrl: string; facilities: string };
  const [branchEdits, setBranchEdits] = useState<BranchForm | null>(null);
  const branchForm: BranchForm = branchEdits ?? {
    imageUrl: branch?.imageUrl || '',
    facilities: String(branch?.facilities ?? ''),
  };
  const setBranchForm = (update: (p: BranchForm) => BranchForm) => setBranchEdits(update(branchForm));
  const [nowMs] = useState(() => Date.now());
  const branchUpdate = useMutation({
    mutationFn: (data: typeof branchForm) =>
      api.put('/gym/my-branch', { ...data, facilities: data.facilities.split(',').map((f) => f.trim()).filter(Boolean) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-branch'] }),
  });

  const [newBranchForm, setNewBranchForm] = useState({ name: '', address: '', city: '', state: '', phone: '' });
  const createBranchMut = useMutation({
    mutationFn: (data: typeof newBranchForm) => createBranch(branch?.id, { ...data, phone: data.phone || undefined }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['branches', branch?.id] });
      setNewBranchForm({ name: '', address: '', city: '', state: '', phone: '' });
    },
  });
  const disableBranchMut = useMutation({
    mutationFn: (id: string) => deleteBranch(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['branches', branch?.id] }),
  });

  // ---------- Membership plans ----------
  const [planForm, setPlanForm] = useState({ name: '', description: '', duration: 30, price: 999 });
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);
  const createPlan = useMutation({
    mutationFn: (data: typeof planForm) => api.post('/plans', { ...data, gymId: branch?.id }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['plans', branch?.id] }); qc.invalidateQueries({ queryKey: ['gym-stats', branch?.id] }); setPlanForm({ name: '', description: '', duration: 30, price: 999 }); },
  });
  const updatePlan = useMutation({
    mutationFn: (data: Plan) => api.put(`/plans/${data.id}`, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['plans', branch?.id] }); qc.invalidateQueries({ queryKey: ['gym-stats', branch?.id] }); setEditingPlan(null); },
  });
  const deletePlan = useMutation({
    mutationFn: (id: string) => api.delete(`/plans/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['plans', branch?.id] }); qc.invalidateQueries({ queryKey: ['gym-stats', branch?.id] }); },
  });

  // ---------- Member management ----------
  const updateMemberStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.put(`/members/${id}`, { status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['members', branch?.id] });
      qc.invalidateQueries({ queryKey: ['gym-stats', branch?.id] });
      qc.invalidateQueries({ queryKey: ['gymMemberships', branch?.id] });
    },
  });
  const deleteMember = useMutation({
    mutationFn: (id: string) => api.delete(`/members/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['members', branch?.id] });
      qc.invalidateQueries({ queryKey: ['gym-stats', branch?.id] });
      qc.invalidateQueries({ queryKey: ['gymMemberships', branch?.id] });
      qc.invalidateQueries({ queryKey: ['fees', branch?.id] });
    },
  });
  const [addMemberForm, setAddMemberForm] = useState({ username: '', email: '', phone: '', planId: '', status: 'PENDING', branchId: '' });
  const addMember = useMutation({
    mutationFn: (data: typeof addMemberForm) => api.post(`/members/gym/${branch?.id}`, {
      username: data.username,
      email: data.email,
      phone: data.phone || undefined,
      planId: data.planId || undefined,
      status: data.status,
      branchId: data.branchId || undefined,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['members', branch?.id] });
      qc.invalidateQueries({ queryKey: ['gym-stats', branch?.id] });
      setAddMemberForm({ username: '', email: '', phone: '', planId: '', status: 'PENDING', branchId: '' });
    },
  });

  const assignMemberBranch = useMutation({
    mutationFn: ({ id, branchId }: { id: string; branchId: string }) => api.put(`/members/${id}`, { branchId: branchId || null }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['members', branch?.id] });
      qc.invalidateQueries({ queryKey: ['branches', branch?.id] });
    },
  });

  const pendingMembers = useMemo(() => members.filter((m) => m.status === 'PENDING').length, [members]);
  const memberList = useListFilter(members, { name: 'members', text: (m) => `${m.user?.username} ${m.user?.email} ${m.user?.phone ?? ''}`, group: (m) => m.status });
  // Bulk actions only ever touch ticked rows that the current search and filter still show.
  const [tickedMembers, setTickedMembers] = useState<string[]>([]);
  const chosenMembers = memberList.rows.filter((m) => tickedMembers.includes(m.id));
  const bulkMemberStatus = useMutation({
    // shortcut: one request per member, fine under the API's 120 writes a minute; add a bulk endpoint for bigger gyms.
    mutationFn: async ({ ids, status }: { ids: string[]; status: 'ACTIVE' | 'INACTIVE' }) => {
      const failed: string[] = [];
      for (const id of ids) await api.put(`/members/${id}`, { status }).catch(() => failed.push(id));
      return { failed, done: ids.length - failed.length };
    },
    onSuccess: ({ failed, done }) => {
      setTickedMembers(failed);
      if (done) useNotificationStore.getState().addNotification('success', `${done} member${done === 1 ? '' : 's'} updated.`);
      if (failed.length) useNotificationStore.getState().addNotification('error', `${failed.length} not updated. They are still ticked, so you can try again.`);
      qc.invalidateQueries({ queryKey: ['members', branch?.id] });
    },
  });
  const membershipList = useListFilter<any>(memberships, { name: 'memberships', text: (m) => `${m.member?.user?.username} ${m.plan?.name ?? ''}`, group: (m) => m.lifecycleStatus });
  const bookingList = useListFilter<any>(bookings, { name: 'bookings', text: (b) => `${b.user?.username} ${b.trainer?.username} ${b.date}`, group: (b) => b.status });
  const enquiryList = useListFilter<any>(enquiries, { name: 'enquiries', text: (e) => `${e.name} ${e.phone} ${e.email ?? ''}`, group: (e) => e.status });
  const attendanceList = useListFilter(attendance, { name: 'check-ins', text: (a) => a.member?.user?.username || a.staff?.user?.username || '', group: (a) => (a.checkOut ? 'Left' : 'Inside') });
  const slipList = useListFilter(workouts, { name: 'workout slips', text: (w) => `${w.member?.user?.username} ${w.title ?? ''} ${w.trainer?.user?.username ?? ''}` });
  const teamList = useListFilter<StaffEntry>(teamRole === 'TRAINER' ? staffData?.trainers : staffData?.staff, { name: teamRole === 'TRAINER' ? 'trainers' : 'staff', text: (s) => `${s.user.username} ${s.user.email}` });
  const notifList = useListFilter<any>(notifs?.notifications, { name: 'notifications', text: (n) => `${n.title} ${n.message}`, group: (n) => (n.isRead ? 'Read' : 'Unread') });

  // ---------- Fees ----------
  const [feeForm, setFeeForm] = useState({ memberId: '', amount: 999, dueDate: '', status: 'PENDING', notes: '' });
  const [feeSearch, setFeeSearch] = useState('');
  const [feeStatusFilter, setFeeStatusFilter] = useState('ALL');
  const [markPaidTarget, setMarkPaidTarget] = useState<any>(null);
  const [markPaidForm, setMarkPaidForm] = useState({ paymentMethod: 'CASH', transactionId: '', notes: '' });
  const recordFee = useMutation({
    mutationFn: (data: typeof feeForm) => api.post(`/fees/gym/${branch?.id}`, { ...data, amount: Number(data.amount) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['fees', branch?.id] });
      qc.invalidateQueries({ queryKey: ['gym-stats', branch?.id] });
      setFeeForm({ memberId: '', amount: 999, dueDate: '', status: 'PENDING', notes: '' });
    },
  });
  const updateFeeStatus = useMutation({
    mutationFn: ({ id, status, paymentMethod, transactionId, notes }: { id: string; status: string; paymentMethod?: string; transactionId?: string; notes?: string }) =>
      api.put(`/fees/${id}`, { status, paymentMethod, transactionId, notes }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['fees', branch?.id] });
      qc.invalidateQueries({ queryKey: ['gym-stats', branch?.id] });
      qc.invalidateQueries({ queryKey: ['gymMemberships', branch?.id] });
      setMarkPaidTarget(null);
      setMarkPaidForm({ paymentMethod: 'CASH', transactionId: '', notes: '' });
    },
  });
  const deleteFee = useMutation({
    mutationFn: (id: string) => api.delete(`/fees/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['fees', branch?.id] });
      qc.invalidateQueries({ queryKey: ['gym-stats', branch?.id] });
    },
  });
  const refundFee = useMutation({
    mutationFn: (feeId: string) => api.post('/payments/refund', { feeId }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['fees', branch?.id] });
      qc.invalidateQueries({ queryKey: ['gym-stats', branch?.id] });
    },
  });

  // ---------- Workouts ----------
  const [slipForm, setSlipForm] = useState({ memberId: '', title: '', validUntil: '', trainerId: '' });
  const [slipExercises, setSlipExercises] = useState<ExerciseItem[]>([{ exercise: '', sets: '', reps: '', notes: '' }]);
  const createSlip = useMutation({
    mutationFn: (data: typeof slipForm & { exercises: string }) => api.post(`/workouts/member/${data.memberId}`, {
      title: data.title,
      exercises: data.exercises,
      validUntil: data.validUntil || null,
      trainerId: data.trainerId || null,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workouts', branch?.id] });
      setSlipForm({ memberId: '', title: '', validUntil: '', trainerId: '' });
      setSlipExercises([{ exercise: '', sets: '', reps: '', notes: '' }]);
    },
  });

  const copyActivationLink = useMutation({
    mutationFn: getActivationLink,
    onSuccess: async ({ activationLink }) => {
      try {
        await navigator.clipboard.writeText(activationLink);
        useNotificationStore.getState().addNotification('success', 'Login link copied. Send it to the member.');
      } catch {
        // Clipboard needs https and permission, so fall back to showing the link.
        window.prompt('Copy this login link', activationLink);
      }
    },
  });

  // ---------- Attendance ----------
  const [checkInForm, setCheckInForm] = useState({ memberId: '', staffId: '' });
  const markAttendance = useMutation({
    mutationFn: (data: typeof checkInForm) => api.post(`/attendance/gym/${branch?.id}`, {
      ...(data.memberId ? { memberId: data.memberId } : {}),
      ...(data.staffId ? { staffId: data.staffId } : {}),
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attendance', branch?.id] });
      qc.invalidateQueries({ queryKey: ['gym-stats', branch?.id] });
      setCheckInForm({ memberId: '', staffId: '' });
    },
  });

  const checkOutMut = useMutation({
    mutationFn: checkOut,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['attendance', branch?.id] }),
  });

  // ---------- Freeze ----------
  const [freezeTarget, setFreezeTarget] = useState<any>(null);
  const [freezeReason, setFreezeReason] = useState('');
  const freezeMut = useMutation({
    mutationFn: ({ id, freeze }: { id: string; freeze: boolean }) => (freeze ? freezeMembership(id, freezeReason.trim()) : unfreezeMembership(id)),
    onSuccess: () => {
      setFreezeTarget(null);
      setFreezeReason('');
      qc.invalidateQueries({ queryKey: ['gymMemberships', branch?.id] });
      qc.invalidateQueries({ queryKey: ['members', branch?.id] });
    },
  });

  // ---------- Staff ----------
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [staffForm, setStaffForm] = useState({ username: '', email: '', phone: '', roleType: 'STAFF', roleSpecifics: '', branchId: '' });
  const addStaff = useMutation({
    mutationFn: (data: typeof staffForm) => api.post(`/staff/gym/${branch?.id}`, { ...data, branchId: data.branchId || undefined }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['staff', branch?.id] });
      qc.invalidateQueries({ queryKey: ['gym-stats', branch?.id] });
      setStaffForm({ username: '', email: '', phone: '', roleType: 'STAFF', roleSpecifics: '', branchId: '' });
    },
  });
  const deleteStaff = useMutation({
    mutationFn: (id: string) => api.delete(`/staff/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['staff', branch?.id] });
      qc.invalidateQueries({ queryKey: ['gym-stats', branch?.id] });
    },
  });

  // ---------- Enquiries ----------
  const updateEnquiry = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.put(`/enquiries/${id}`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['enquiries', branch?.id] }),
  });

  // ---------- Equipment ----------
  const { data: equipment = [], isLoading: equipmentLoading } = useQuery({
    queryKey: ['equipment', branch?.id],
    queryFn: () => getEquipment(branch?.id),
    enabled: !!branch?.id && activeTab === 'equipment',
  });
  const [equipForm, setEquipForm] = useState(EMPTY_EQUIPMENT);
  const [editingEquipId, setEditingEquipId] = useState<string | null>(null);
  const saveEquipMut = useMutation({
    mutationFn: (data: typeof equipForm) => {
      const body = { ...data, purchaseCost: Number(data.purchaseCost) || null, imageUrl: data.imageUrl || null };
      return editingEquipId ? updateEquipment(editingEquipId, body) : addEquipment(branch?.id, body);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['equipment', branch?.id] }); setEquipForm(EMPTY_EQUIPMENT); setEditingEquipId(null); },
  });
  const deleteEquipMut = useMutation({
    mutationFn: (id: string) => deleteEquipment(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['equipment', branch?.id] }),
  });

  // ---------- Referrals ----------
  const { data: referrals = [], isLoading: referralsLoading } = useQuery({
    queryKey: ['referrals', branch?.id],
    queryFn: () => getReferrals(branch?.id),
    enabled: !!branch?.id && activeTab === 'referrals',
  });
  const equipmentList = useListFilter<any>(equipment, { name: 'equipment', text: (e) => `${e.name} ${e.serialNumber ?? ''} ${e.location ?? ''}`, group: (e) => e.condition, groupName: 'condition', label: (c) => EQUIPMENT_CONDITION[c] ?? c });
  const referralList = useListFilter<any>(referrals, { name: 'referrals', text: (r) => r.referralCode, group: (r) => r.status });
  const { data: referralStats } = useQuery({
    queryKey: ['referralStats', branch?.id],
    queryFn: () => getReferralStats(branch?.id),
    enabled: !!branch?.id && activeTab === 'referrals',
  });
  const [referralForm, setReferralForm] = useState({ userId: '', referredUserId: '', rewardType: 'CREDIT', rewardValue: 0 });
  const createReferralMut = useMutation({
    mutationFn: (data: typeof referralForm) => createReferral(branch?.id, { ...data, rewardValue: Number(data.rewardValue) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['referrals', branch?.id] }); qc.invalidateQueries({ queryKey: ['referralStats', branch?.id] }); setReferralForm({ userId: '', referredUserId: '', rewardType: 'CREDIT', rewardValue: 0 }); },
  });
  const updateReferralStatusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => updateReferralStatus(id, status),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['referrals', branch?.id] }); qc.invalidateQueries({ queryKey: ['referralStats', branch?.id] }); },
  });

  // ---------- Reports ----------

  const monthlyRows = useMemo(() => {
    const monthly: Record<string, { collected: number; outstanding: number; count: number }> = {};
    fees.forEach((f: any) => {
      const key = localDateString(new Date(f.paymentDate)).slice(0, 7);
      if (!monthly[key]) monthly[key] = { collected: 0, outstanding: 0, count: 0 };
      monthly[key].count += 1;
      if (f.status === 'PAID') monthly[key].collected += f.amount;
      else monthly[key].outstanding += f.amount;
    });
    return Object.entries(monthly).sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [fees]);
  const monthLabel = (key: string) => {
    const [y, m] = key.split('-');
    return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
  };

  const feeStats = useMemo(() => {
    const thisMonthKey = localDateString().slice(0, 7);
    return fees.reduce(
      (acc: { collected: number; collectedThisMonth: number; pending: number; overdue: number; overdueCount: number }, f: any) => {
        if (f.status === 'PAID') {
          acc.collected += f.amount;
          if (localDateString(new Date(f.paymentDate)).slice(0, 7) === thisMonthKey) acc.collectedThisMonth += f.amount;
        } else if (f.status === 'OVERDUE') {
          acc.overdue += f.amount;
          acc.overdueCount += 1;
        } else {
          acc.pending += f.amount;
        }
        return acc;
      },
      { collected: 0, collectedThisMonth: 0, pending: 0, overdue: 0, overdueCount: 0 }
    );
  }, [fees]);
  const filteredFees = useMemo(
    () => fees.filter((f: any) => (feeStatusFilter === 'ALL' || f.status === feeStatusFilter) && (f.member?.user?.username ?? '').toLowerCase().includes(feeSearch.trim().toLowerCase())),
    [fees, feeStatusFilter, feeSearch]
  );

  const renderStaffTable = (list: StaffEntry[], type: 'trainers' | 'staff') => (
    <div>
      <h3 className="font-bold text-[var(--color-deepgray)] dark:text-white mb-3 capitalize">{type}</h3>
      {list.length === 0 ? (
        <p className="text-sm text-gray-400 py-3">No {type} yet.</p>
      ) : (
        <div className="divide-y divide-gray-100 dark:divide-white/5">
          {list.map((s) => editingStaffId === s.id ? (
            <StaffEditor
              key={s.id}
              person={s as EditableStaff}
              trainer={type === 'trainers'}
              branches={approvedBranches}
              onDone={(saved) => { setEditingStaffId(null); if (saved) qc.invalidateQueries({ queryKey: ['staff', branch?.id] }); }}
            />
          ) : (
            <div key={s.id} className="py-3 flex items-center justify-between gap-3">
              <Avatar name={s.user.username} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-[var(--color-deepgray)] dark:text-white">{s.user.username}</p>
                <p className="text-xs text-gray-500">{s.user.email} · {type === 'trainers' ? (s.specialization || 'Trainer') : s.role}{s.branch?.name ? ` · ${s.branch.name}` : ''}</p>
              </div>
              <div className="flex shrink-0 items-center gap-4">
              <button onClick={() => setEditingStaffId(s.id)} aria-label={`Edit ${s.user.username}`} className="text-xs font-semibold text-[var(--color-primary)] hover:underline">Edit</button>
              <button
                onClick={() => setConfirmAction({
                  title: 'Remove staff member',
                  message: `Remove ${s.user.username}? They will lose access immediately.`,
                  onConfirm: () => { deleteStaff.mutate(s.id); setConfirmAction(null); },
                })}
                className="text-xs font-semibold text-red-600 hover:text-red-700 hover:underline shrink-0"
              >
                Remove
              </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const branchFilterSelect = (
    <select aria-label="Filter by branch"
      className="input-field bg-white! dark:bg-[#1a1a1a]! py-2! text-sm w-48"
      value={branchFilter}
      onChange={(e) => setBranchFilter(e.target.value)}
    >
      <option value="">All branches</option>
      {branches.map((b) => (
        <option key={b.id} value={b.id}>{b.name}{b.isActive ? '' : ' (disabled)'}</option>
      ))}
    </select>
  );

  if (!activeTab) return <Navigate to="/owner" replace />;
  // Every form below posts to this gym, so none can show before it is known.
  if (branchLoading) return <PageLoader />;

  return (
    <>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        {/* Overview */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <PhotoBanner
              photo={branch?.imageUrl || dailyPhoto(['/images/auth-owner.webp', '/images/day-studio.webp', '/images/day-reception.webp', '/gym/hero.webp'])}
              text={stats?.attendanceToday ? `${stats.attendanceToday} ${stats.attendanceToday === 1 ? 'person has' : 'people have'} come to ${branch?.name} today.` : `Nobody has checked in at ${branch?.name ?? 'your gym'} yet today.`}
              changeTo="/owner/profile"
              actions={
                <>
                  <Link to="/owner/attendance" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-white/15 px-4 text-sm font-semibold text-white backdrop-blur transition-colors hover:bg-white/25"><ClipboardCheck className="h-4 w-4" aria-hidden="true" /> Mark attendance</Link>
                  <Link to="/owner/members" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-[#5c0018] transition-transform hover:-translate-y-0.5"><Plus className="h-4 w-4" aria-hidden="true" /> Add member</Link>
                </>
              }
            />
            <div className="grid grid-cols-2 gap-3 stagger sm:gap-4 lg:grid-cols-4">
              {statsLoading ? (
                [...Array(4)].map((_, i) => <div key={i} className="h-36 animate-pulse rounded-xl bg-gray-100 dark:bg-white/5" />)
              ) : (
                <>
                  <StatTile label="Active members" value={stats?.activeMembers ?? 0} hint={`${stats?.totalMembers ?? 0} in total`} icon={Users} tone="primary" to="/owner/members" />
                  <StatTile label="Collected this month" value={stats?.revenueThisMonth ?? 0} prefix="₹" hint={`₹${(stats?.totalRevenue ?? 0).toLocaleString('en-IN')} so far`} icon={IndianRupee} tone="good" to="/owner/fees" />
                  <StatTile label="Check-ins today" value={stats?.attendanceToday ?? 0} hint="Members who came in" icon={ClipboardCheck} to="/owner/attendance" />
                  <StatTile label="Unpaid fees" value={stats?.pendingFees ?? 0} hint="Pending or overdue" icon={CreditCard} tone="warn" to="/owner/fees" />
                </>
              )}
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              <section className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 lg:col-span-2">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h3 className="font-bold text-[var(--color-deepgray)]">Fees collected, last 6 months</h3>
                  <Link to="/owner/analytics" className="text-sm font-semibold text-[var(--color-primary)] hover:underline">Analytics</Link>
                </div>
                {analytics ? (
                  <LineChart series={[{ name: 'Fees collected', data: analytics.monthlyRevenueTrend.map((d) => ({ label: d.month, value: d.total })) }]} config={{ height: 240, showArea: true }} />
                ) : subscription && !hasFeature('advanced-reports') ? (
                  <p className="py-10 text-center text-sm text-[var(--color-muted)]">Charts come with plans that include analytics. Your fee totals are under <Link to="/owner/reports" className="font-semibold text-[var(--color-primary)] underline">Reports</Link>.</p>
                ) : (
                  <div className={`h-60 rounded-lg bg-gray-100 dark:bg-white/5 ${analyticsLoading ? 'animate-pulse' : ''}`} />
                )}
              </section>
              <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                <h3 className="font-bold text-[var(--color-deepgray)]">Needs your attention</h3>
                <ul className="mt-2 divide-y divide-[var(--color-border)]">
                  {[
                    { to: '/owner/members', label: 'Join requests', count: stats?.pendingMembers ?? 0 },
                    { to: '/owner/bookings', label: 'Sessions to confirm', count: bookings.filter((b: any) => b.status === 'PENDING').length },
                    { to: '/owner/fees', label: 'Unpaid fees', count: stats?.pendingFees ?? 0 },
                    { to: '/owner/memberships', label: 'Plans ending this week', count: stats?.plansEndingSoon ?? 0 },
                    { to: '/owner/attendance', label: 'Members not seen for 10 days', count: stats?.quietMembers ?? 0 },
                    { to: '/owner/enquiries', label: 'Open enquiries', count: enquiries.filter((e: any) => !['CONVERTED', 'LOST', 'CLOSED'].includes(e.status)).length },
                  ].map(({ to, label, count }) => (
                    <li key={to}>
                      <Link to={to} className="group flex min-h-12 items-center justify-between gap-3 text-sm font-semibold text-[var(--color-charcoal)] hover:text-[var(--color-primary)]">
                        <span className="transition-transform duration-200 group-hover:translate-x-1">{label}</span>
                        <span className={`min-w-7 rounded-full px-2 py-0.5 text-center text-xs font-bold tabular-nums ${count ? 'bg-[var(--color-primary)]/10 text-[var(--color-primary)]' : 'text-[var(--color-muted)]'}`}>{count || 'None'}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 border-t border-[var(--color-border)] pt-3 text-xs text-[var(--color-muted)]">
                  {stats?.trainers ?? 0} trainers, {stats?.staff ?? 0} staff and {stats?.plans ?? 0} plans at your gym. This list updates by itself, and a summary reaches your alerts every morning. Members get expiry and fee reminders automatically.
                </p>
              </section>
            </div>
            <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--color-border)]">
                <h3 className="font-bold text-[var(--color-deepgray)] dark:text-white">Recent bookings</h3>
                <button onClick={() => navigate('/owner/bookings')} className="text-sm font-semibold text-[var(--color-primary)] hover:underline">All bookings</button>
              </div>
              {(() => {
                const recent = [...bookings].sort((a: any, b: any) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`)).slice(0, 5);
                if (bookingsLoading) return <div className="h-24 animate-pulse bg-gray-100 dark:bg-white/5" />;
                if (recent.length === 0) {
                  return <EmptyState icon={<CalendarDays className="h-8 w-8" />} title="No PT bookings yet" hint="Sessions members book with your trainers will appear here as they come in." />;
                }
                return (
                  <ul className="divide-y divide-[var(--color-border)]">
                    {recent.map((b: any) => (
                      <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 text-sm">
                        <div className="min-w-0">
                          <p className="font-semibold dark:text-white truncate">{b.user?.username} with {b.trainer?.username}</p>
                          <p className="text-xs text-gray-500">{b.date} at {b.time}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`text-xs font-bold px-2 py-1 rounded-full ${
                            b.status === 'CONFIRMED' ? 'bg-blue-100 text-blue-700' : b.status === 'COMPLETED' ? 'bg-green-100 text-green-700' : b.status === 'CANCELLED' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                          }`}>{b.status}</span>
                          {b.status === 'PENDING' && (
                            <button onClick={() => updateBookingStatusMut.mutate({ id: b.id, status: 'CONFIRMED' })} className="btn-primary text-xs px-3 py-1">Confirm</button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                );
              })()}
            </div>
          </div>
        )}

        {/* Analytics */}
        {activeTab === 'analytics' && hasFeature('advanced-reports') && (
          <div className="space-y-8">
            {analyticsLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {[...Array(8)].map((_, i) => <div key={i} className="h-28 bg-gray-100 dark:bg-white/5 rounded-lg animate-pulse" />)}
              </div>
            ) : analytics ? (
              <>
                {/* Churn / Retention KPIs */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {[
                    {
                      label: 'Monthly Churn Rate',
                      value: `${((analytics.churnTrend[analytics.churnTrend.length - 1]?.churnRate ?? 0) * 100).toFixed(1)}%`,
                      color: 'text-red-500',
                    },
                    {
                      label: 'Retention Rate (6mo)',
                      value: `${(analytics.retentionRate * 100).toFixed(1)}%`,
                      color: 'text-green-600',
                    },
                    {
                      label: 'Revenue Per Member',
                      value: `₹${analytics.revenuePerMember.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`,
                      color: 'text-[var(--color-primary)]',
                    },
                  ].map(({ label, value, color }) => (
                    <div key={label} className="bg-[var(--color-surface)] rounded-lg p-6 border border-[var(--color-border)]">
                      <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">{label}</p>
                      <p className={`text-3xl font-extrabold tabular-nums ${color}`}>{value}</p>
                    </div>
                  ))}
                </div>

                {/* Churn Trend */}
                <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6">
                  <h3 className="font-bold text-[var(--color-deepgray)] dark:text-white mb-4 flex items-center gap-2">
                    <TrendingDown className="w-5 h-5 text-red-500" />
                    Churn Trend (Last 6 Months)
                  </h3>
                  <div className="h-72">
                    <LineChart
                      series={[
                        { name: 'Churn Rate %', data: analytics.churnTrend.map(d => ({ label: d.month, value: Math.round(d.churnRate * 1000) / 10 })) },
                      ]}
                      config={{ height: 280 }}
                    />
                  </div>
                </div>

                {/* Cohort Retention */}
                <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6">
                  <h3 className="font-bold text-[var(--color-deepgray)] dark:text-white mb-4 flex items-center gap-2">
                    <Users className="w-5 h-5 text-purple-600" />
                    Cohort Retention
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50 dark:bg-white/5">
                        <tr>
                          <th scope="col" className="text-left px-4 py-3 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Cohort</th>
                          <th scope="col" className="text-left px-4 py-3 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Size</th>
                          {[0, 1, 2, 3, 4, 5].map((m) => (
                            <th scope="col" key={m} className="text-left px-4 py-3 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">M{m}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                        {analytics.cohortRetention.map((c) => (
                          <tr key={c.cohortMonth}>
                            <td className="px-4 py-3 font-semibold text-[var(--color-deepgray)] dark:text-white">{c.cohortMonth}</td>
                            <td className="px-4 py-3 text-gray-500 dark:text-gray-400">{c.cohortSize}</td>
                            {c.retention.map((r, i) => (
                              <td key={i} className="px-4 py-3 text-gray-600 dark:text-gray-300">{r === null ? '—' : `${(r * 100).toFixed(0)}%`}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Revenue Trend */}
                <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6">
                  <h3 className="font-bold text-[var(--color-deepgray)] dark:text-white mb-4 flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-[var(--color-primary)]" />
                    Revenue Trend (Last 6 Months)
                  </h3>
                  <div className="h-72">
                    <LineChart
                      series={[
                        { name: 'Revenue', data: analytics.monthlyRevenueTrend.map(d => ({ label: d.month, value: d.total })) },
                      ]}
                      config={{ height: 280, showArea: true }}
                    />
                  </div>
                </div>

                {/* Member Growth */}
                <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6">
                  <h3 className="font-bold text-[var(--color-deepgray)] dark:text-white mb-4 flex items-center gap-2">
                    <Users className="w-5 h-5 text-green-600" />
                    Member Growth (Last 6 Months)
                  </h3>
                  <div className="h-72">
                    <AreaChart
                      series={[
                        { name: 'Total Members', data: analytics.memberGrowth.map(d => ({ label: d.month, value: d.totalMembers })) },
                      ]}
                      config={{ height: 280, showArea: true }}
                    />
                  </div>
                </div>

                {/* Membership Plan Distribution */}
                <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6">
                  <h3 className="font-bold text-[var(--color-deepgray)] dark:text-white mb-4 flex items-center gap-2">
                    <PieChart className="w-5 h-5 text-purple-600" />
                    Membership Plan Distribution
                  </h3>
                  <div className="h-72 flex items-center justify-center">
                    <DonutChart
                      data={analytics.planDistribution.map(p => ({ label: p.name, value: p.members }))}
                      config={{ width: 300, height: 300 }}
                    />
                  </div>
                </div>

                {/* Attendance Trend */}
                <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6">
                  <h3 className="font-bold text-[var(--color-deepgray)] dark:text-white mb-4 flex items-center gap-2">
                    <Activity className="w-5 h-5 text-blue-600" />
                    Daily Attendance (Last 30 Days)
                  </h3>
                  <div className="h-72">
                    <BarChart
                      series={[
                        { name: 'Check-ins', data: analytics.attendanceTrend.map(d => ({ label: d.date, value: d.checkIns })) },
                      ]}
                      config={{ height: 280 }}
                    />
                  </div>
                </div>

                {/* Peak Hours Heatmap */}
                <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6">
                  <h3 className="font-bold text-[var(--color-deepgray)] dark:text-white mb-4 flex items-center gap-2">
                    <Activity className="w-5 h-5 text-amber-600" />
                    Peak Hours Heatmap (Last 30 Days)
                  </h3>
                  <div className="h-96">
                    <HeatmapChart
                      data={analytics.heatmapData}
                      config={{ width: 700, height: 350 }}
                    />
                  </div>
                </div>

                {/* Payment Status & Methods */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6">
                    <h3 className="font-bold text-[var(--color-deepgray)] dark:text-white mb-4 flex items-center gap-2">
                      <CreditCard className="w-5 h-5 text-emerald-600" />
                      Payment Status (Last 30 Days)
                    </h3>
                    <div className="h-72">
                      <DonutChart
                        data={analytics.paymentStatus.map(p => ({ label: p.status, value: p.amount }))}
                        config={{ width: 300, height: 300 }}
                      />
                    </div>
                  </div>

                  <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6">
                    <h3 className="font-bold text-[var(--color-deepgray)] dark:text-white mb-4 flex items-center gap-2">
                      <CreditCard className="w-5 h-5 text-orange-600" />
                      Payment Methods (Last 30 Days)
                    </h3>
                    <div className="h-72">
                      <DonutChart
                        data={analytics.paymentMethods.map(p => ({ label: p.method, value: p.amount }))}
                        config={{ width: 300, height: 300 }}
                      />
                    </div>
                  </div>
                </div>

                {/* Member Status */}
                <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6">
                  <h3 className="font-bold text-[var(--color-deepgray)] dark:text-white mb-4 flex items-center gap-2">
                    <Users className="w-5 h-5 text-cyan-600" />
                    Member Status Breakdown
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {analytics.memberStatus.map(m => (
                      <div key={m.status} className="bg-gray-50 dark:bg-white/5 rounded-lg p-4 text-center">
                        <p className="text-2xl font-extrabold text-[var(--color-primary)]">{m.count}</p>
                        <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mt-1">{m.status}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Top Members & Expiring/Overdue */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6">
                    <h3 className="font-bold text-[var(--color-deepgray)] dark:text-white mb-4 flex items-center gap-2">
                      <ArrowUpRight className="w-5 h-5 text-green-600" />
                      Top Members by Attendance
                    </h3>
                    {analytics.topMembers.length > 0 ? (
                      <div className="space-y-3">
                        {analytics.topMembers.map((m, i) => (
                          <div key={m.name} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-white/5 rounded-lg">
                            <div className="flex items-center gap-3">
                              <span className="w-8 h-8 rounded-full bg-[var(--color-primary)]/10 text-[var(--color-primary)] flex items-center justify-center font-bold text-sm">
                                {i + 1}
                              </span>
                              <div>
                                <p className="font-semibold dark:text-white">{m.name}</p>
                                <p className="text-xs text-gray-500">{m.email}</p>
                              </div>
                            </div>
                            <span className="text-lg font-extrabold tabular-nums text-[var(--color-primary)]">{m.checkIns}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-gray-500 text-center py-8">No attendance data yet</p>
                    )}
                  </div>

                  <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6">
                    <h3 className="font-bold text-[var(--color-deepgray)] dark:text-white mb-4 flex items-center gap-2">
                      <ArrowDownRight className="w-5 h-5 text-amber-600" />
                      Expiring Memberships & Overdue Fees
                    </h3>
                    <div className="space-y-4">
                      {analytics.expiringSoon.length > 0 ? (
                        <>
                          <h4 className="text-sm font-bold text-amber-600 mb-2">Expiring Soon</h4>
                          {analytics.expiringSoon.slice(0, 5).map(e => (
                            <div key={e.member} className="p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg">
                              <p className="font-semibold dark:text-white">{e.member}</p>
                              <p className="text-xs text-gray-500">{e.plan} · {e.daysLeft} days left</p>
                            </div>
                          ))}
                        </>
                      ) : (
                        <p className="text-green-600 text-sm mb-4">No expiring memberships</p>
                      )}
                      {analytics.overdueFees.length > 0 ? (
                        <>
                          <h4 className="text-sm font-bold text-red-600 mb-2 mt-4">Overdue Fees</h4>
                          {analytics.overdueFees.slice(0, 5).map(f => (
                            <div key={f.member} className="p-3 bg-red-50 dark:bg-red-900/20 rounded-lg">
                              <p className="font-semibold dark:text-white">{f.member}</p>
                              <p className="text-xs text-gray-500 tabular-nums">₹{f.amount.toLocaleString('en-IN')} · Due {f.dueDate}</p>
                            </div>
                          ))}
                        </>
                      ) : (
                        <p className="text-green-600 text-sm">No overdue fees</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Trainer Performance */}
                <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] overflow-hidden">
                  <div className="px-6 py-4 border-b border-[var(--color-border)] flex items-center justify-between">
                    <h3 className="font-bold text-[var(--color-deepgray)] dark:text-white flex items-center gap-2">
                      <Award className="w-5 h-5 text-amber-500" />
                      Trainer Performance
                    </h3>
                  </div>
                  {trainerPerformanceLoading ? (
                    <div className="p-8 text-center text-gray-400">Loading…</div>
                  ) : trainerPerformance.length === 0 ? (
                    <EmptyState icon={<Dumbbell className="h-8 w-8" />} title="No trainers yet" hint="Add a trainer with the form on this page and they get an activation email." />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="table-stack w-full text-sm">
                        <thead className="bg-gray-50 dark:bg-white/5">
                          <tr>
                            {['Trainer', 'Bookings', 'Completion', 'Cancellation', 'Members Served', 'Slips Assigned', 'Classes Taught'].map((h) => (
                              <th scope="col" key={h} className="text-left px-6 py-3 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                          {trainerPerformance.map((t) => (
                            <tr key={t.trainerId} className="hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">
                              <td data-label="Trainer" className="px-6 py-4">
                                <p className="font-semibold text-[var(--color-deepgray)] dark:text-white">{t.name}</p>
                                <p className="text-xs text-gray-500">{t.email} · {t.specialization || 'Trainer'}</p>
                              </td>
                              <td data-label="Bookings" className="px-6 py-4 text-gray-500 dark:text-gray-400">
                                {t.bookings.total} total
                                <p className="text-xs text-gray-400 mt-0.5">
                                  {t.bookings.byStatus.PENDING ?? 0} pending · {t.bookings.byStatus.CONFIRMED ?? 0} confirmed · {t.bookings.byStatus.COMPLETED ?? 0} done · {t.bookings.byStatus.CANCELLED ?? 0} cancelled
                                </p>
                              </td>
                              <td data-label="Completion" className="px-6 py-4 font-semibold text-green-600">{(t.bookings.completionRate * 100).toFixed(0)}%</td>
                              <td data-label="Cancellation" className="px-6 py-4 font-semibold text-red-500">{(t.bookings.cancellationRate * 100).toFixed(0)}%</td>
                              <td data-label="Members Served" className="px-6 py-4 text-gray-500 dark:text-gray-400">{t.bookings.distinctMembers}</td>
                              <td data-label="Slips Assigned" className="px-6 py-4 text-gray-500 dark:text-gray-400">{t.workoutSlips.assigned} <span className="text-xs text-gray-400">({t.workoutSlips.distinctMembers} members)</span></td>
                              <td data-label="Classes Taught" className="px-6 py-4 text-gray-500 dark:text-gray-400">{t.classesTaught}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="text-center py-12 text-gray-500">No analytics data available</div>
            )}
          </div>
        )}

        {activeTab === 'members' && openMember && branch?.id && <MemberPanel key={openMember} id={openMember} gymId={branch.id} onClose={() => setParams({}, { replace: true })} />}
        {/* Members */}
        {activeTab === 'members' && (
          <div className="space-y-6">
            <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] overflow-hidden">
              <div className="px-6 py-4 border-b border-[var(--color-border)] flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                <h2 className="font-bold text-lg dark:text-white">Members ({members.length})</h2>
                <div className="flex flex-wrap items-center gap-3">
                  {memberList.controls}
                  {branches.length > 0 && branchFilterSelect}
                  <span className="text-xs font-semibold text-amber-500">{pendingMembers} pending approval</span>
                  <ExportButtons path={`/exports/gym/${branch?.id}/members`} name="members" />
                </div>
              </div>
              {memberList.rows.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-[var(--color-border)] px-6 py-1 text-sm">
                  <label className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold text-[var(--color-charcoal)]">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[var(--color-primary)]"
                      checked={chosenMembers.length === memberList.rows.length}
                      ref={(el) => { if (el) el.indeterminate = chosenMembers.length > 0 && chosenMembers.length < memberList.rows.length; }}
                      onChange={(e) => setTickedMembers(e.target.checked ? memberList.rows.map((m) => m.id) : [])}
                    />
                    Select all shown
                  </label>
                  <span role="status" className="text-[var(--color-muted)]">{chosenMembers.length > 0 && `${chosenMembers.length} selected`}</span>
                  {chosenMembers.length > 0 && (
                    <>
                      {chosenMembers.some((m) => m.status !== 'ACTIVE') && (
                        <button type="button" disabled={bulkMemberStatus.isPending} onClick={() => bulkMemberStatus.mutate({ ids: chosenMembers.filter((m) => m.status !== 'ACTIVE').map((m) => m.id), status: 'ACTIVE' })} className="min-h-11 font-semibold text-[var(--color-primary)] hover:underline disabled:opacity-50">Approve / activate</button>
                      )}
                      {chosenMembers.some((m) => m.status === 'ACTIVE') && (
                        <>
                          <Link to={`/owner/reminders?to=${chosenMembers.filter((m) => m.status === 'ACTIVE').map((m) => m.id).join(',')}`} className="inline-flex min-h-11 items-center font-semibold text-[var(--color-primary)] hover:underline">Message</Link>
                          <button
                            type="button"
                            disabled={bulkMemberStatus.isPending}
                            onClick={() => {
                              const ids = chosenMembers.filter((m) => m.status === 'ACTIVE').map((m) => m.id);
                              setConfirmAction({
                                title: 'Deactivate members',
                                message: `Deactivate ${ids.length} active member${ids.length === 1 ? '' : 's'}? You can activate them again later.`,
                                onConfirm: () => { bulkMemberStatus.mutate({ ids, status: 'INACTIVE' }); setConfirmAction(null); },
                              });
                            }}
                            className="min-h-11 font-semibold text-[var(--color-primary)] hover:underline disabled:opacity-50"
                          >
                            Deactivate
                          </button>
                        </>
                      )}
                    </>
                  )}
                </div>
              )}
              {membersLoading ? <div className="p-8 text-center text-gray-400">Loading…</div> : (
                <div className="overflow-x-auto">
                  <table className="table-stack w-full text-sm">
                    <thead className="bg-gray-50 dark:bg-white/5">
                      <tr>
                        {['Member', 'Plan', 'Branch', 'Joined', 'Status', 'Action'].map((h) => (
                          <th scope="col" key={h} className="text-left px-6 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                      {memberList.rows.length === 0 ? (
                        <tr><td colSpan={6}>{memberList.noMatch || <EmptyState icon={<Users className="h-8 w-8" />} title="No members yet" hint="Add your first member with the form below, or share your gym page so people can join." />}</td></tr>
                      ) : memberList.rows.map((m) => (
                        <tr key={m.id} className="hover:bg-gray-50 dark:hover:bg-white/5">
                          <td data-label="Member" className="px-6 py-4">
                            <div className="flex min-w-0 items-center gap-1">
                            <label className="-ml-3 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center">
                              <input
                                type="checkbox"
                                className="h-4 w-4 accent-[var(--color-primary)]"
                                aria-label={`Select ${m.user?.username}`}
                                checked={tickedMembers.includes(m.id)}
                                onChange={() => setTickedMembers((ids) => (ids.includes(m.id) ? ids.filter((id) => id !== m.id) : [...ids, m.id]))}
                              />
                            </label>
                            <button type="button" onClick={() => setParams({ open: m.id })} className="group/name flex min-w-0 items-center gap-3 text-left">
                              <Avatar name={m.user?.username ?? '?'} />
                              <span className="min-w-0">
                                <span className="block font-semibold group-hover/name:text-[var(--color-primary)] dark:text-white">{m.user?.username}</span>
                                <span className="block break-all text-xs text-[var(--color-muted)]">{m.user?.email}</span>
                              </span>
                            </button>
                            </div>
                          </td>
                          <td data-label="Plan" className="px-6 py-4 text-gray-500">{m.membershipPlan?.name || '—'}</td>
                          <td data-label="Branch" className="px-6 py-4">
                            {approvedBranches.length > 0 ? (
                              <select aria-label={`Branch for ${m.user?.username}`}
                                className="text-sm border border-[var(--color-border)] rounded-lg px-2 py-1 bg-transparent text-gray-600 dark:text-gray-300"
                                value={m.branch?.id || ''}
                                onChange={(e) => assignMemberBranch.mutate({ id: m.id, branchId: e.target.value })}
                              >
                                <option value="">—</option>
                                {approvedBranches.map((b) => (
                                  <option key={b.id} value={b.id}>{b.name}</option>
                                ))}
                              </select>
                            ) : (
                              <span className="text-gray-400">—</span>
                            )}
                          </td>
                          <td data-label="Joined" className="px-6 py-4 text-gray-500">{new Date(m.joiningDate).toLocaleDateString('en-IN')}</td>
                          <td data-label="Status" className="px-6 py-4">
                            <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                              m.status === 'ACTIVE' ? 'bg-green-100 text-green-700' :
                              m.status === 'PENDING' ? 'bg-amber-100 text-amber-700' :
                              'bg-gray-100 text-gray-600'
                            }`}>{m.status}</span>
                          </td>
                          <td data-label="Action" className="px-6 py-4">
                            {m.status === 'PENDING' ? (
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() => updateMemberStatus.mutate({ id: m.id, status: 'ACTIVE' })}
                                  className="inline-flex items-center gap-1 text-green-600 hover:text-green-700 font-semibold text-sm hover:underline"
                                >
                                  <CheckCircle className="w-3.5 h-3.5" /> Approve
                                </button>
                                <button
                                  onClick={() => updateMemberStatus.mutate({ id: m.id, status: 'INACTIVE' })}
                                  className="inline-flex items-center gap-1 text-red-600 hover:text-red-700 font-semibold text-sm hover:underline"
                                >
                                  <XCircle className="w-3.5 h-3.5" /> Reject
                                </button>
                                <button
                                  onClick={() => setConfirmAction({
                                    title: 'Delete member',
                                    message: `Permanently delete member ${m.user?.username}? This removes their fees, memberships, attendance and bookings.`,
                                    onConfirm: () => { deleteMember.mutate(m.id); setConfirmAction(null); },
                                  })}
                                  className="inline-flex items-center gap-1 text-gray-400 hover:text-red-600 font-semibold text-sm"
                                  title="Delete member permanently"
                                  aria-label={`Delete member ${m.user?.username}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex flex-wrap items-center gap-3">
                                {m.status === 'ACTIVE' && <Link to={`/owner/reminders?to=${m.id}`} aria-label={`Message ${m.user?.username}`} className="text-sm font-semibold text-[var(--color-primary)] hover:underline">Message</Link>}
                                <button
                                  onClick={() => copyActivationLink.mutate(m.id)}
                                  disabled={copyActivationLink.isPending}
                                  className="text-sm font-semibold text-gray-500 hover:text-[var(--color-primary)] hover:underline"
                                  title="New link for the member to set their password"
                                >
                                  Login link
                                </button>
                                <button
                                  onClick={() => updateMemberStatus.mutate({ id: m.id, status: m.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' })}
                                  className="text-sm font-semibold text-gray-500 hover:text-[var(--color-primary)] hover:underline"
                                >
                                  {m.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                                </button>
                                <button
                                  onClick={() => setConfirmAction({
                                    title: 'Delete member',
                                    message: `Permanently delete member ${m.user?.username}? This removes their fees, memberships, attendance and bookings.`,
                                    onConfirm: () => { deleteMember.mutate(m.id); setConfirmAction(null); },
                                  })}
                                  className="inline-flex items-center gap-1 text-gray-400 hover:text-red-600 font-semibold text-sm"
                                  title="Delete member permanently"
                                  aria-label={`Delete member ${m.user?.username}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="grid items-start gap-6 xl:grid-cols-2">
            <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6">
              <h3 className="font-bold text-lg dark:text-white mb-4">Add Member Manually</h3>
              <form
                className="grid sm:grid-cols-2 gap-4"
                onSubmit={(e) => { e.preventDefault(); addMember.mutate(addMemberForm); }}
              >
                <input className="input-field" placeholder="Full Name" value={addMemberForm.username} onChange={(e) => setAddMemberForm({ ...addMemberForm, username: e.target.value })} required />
                <input className="input-field" type="email" placeholder="Email" value={addMemberForm.email} onChange={(e) => setAddMemberForm({ ...addMemberForm, email: e.target.value })} required />
                <input className="input-field" placeholder="Phone" value={addMemberForm.phone} onChange={(e) => setAddMemberForm({ ...addMemberForm, phone: e.target.value })} />
                <select aria-label="Plan" className="input-field bg-white! dark:bg-[#1a1a1a]!" value={addMemberForm.planId} onChange={(e) => setAddMemberForm({ ...addMemberForm, planId: e.target.value })}>
                  <option value="">No plan</option>
                  {plans.filter((p) => p.isActive).map((p) => (
                    <option key={p.id} value={p.id}>{p.name} — ₹{p.price.toLocaleString('en-IN')}</option>
                  ))}
                </select>
                {approvedBranches.length > 0 && (
                  <select aria-label="Branch" className="input-field bg-white! dark:bg-[#1a1a1a]!" value={addMemberForm.branchId} onChange={(e) => setAddMemberForm({ ...addMemberForm, branchId: e.target.value })}>
                    <option value="">No branch</option>
                    {approvedBranches.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                )}
                <button type="submit" className="btn-primary justify-center sm:col-span-2" disabled={addMember.isPending || !branch?.id}>
                  <Plus className="w-4 h-4" /> Add Member
                </button>
                {addMember.isSuccess && (
                  <div className="sm:col-span-2 text-sm space-y-1.5" aria-live="polite">
                    <p className="text-green-600">Member added. Share the activation link to let them set their password:</p>
                    {addMember.data?.data?.activationLink && (
                      <p className="text-[var(--color-primary)] font-mono text-xs break-all bg-[var(--color-base)] border border-[var(--color-border)] p-2.5 rounded-lg">
                        {addMember.data.data.activationLink}
                      </p>
                    )}
                  </div>
                )}
              </form>
            </div>
            {branch?.id && <ImportMembers gymId={branch.id} plans={plans} />}
            </div>
          </div>
        )}

        {/* Membership Plans */}
        {activeTab === 'plans' && (
          <div className="grid lg:grid-cols-2 gap-6 items-start">
            <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6">
              <h3 className="font-bold text-lg dark:text-white mb-4">{editingPlan ? 'Edit Plan' : 'Create Membership Plan'}</h3>
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (editingPlan) {
                    updatePlan.mutate({ ...editingPlan, name: planForm.name, description: planForm.description, duration: planForm.duration, price: planForm.price });
                  } else {
                    createPlan.mutate(planForm);
                  }
                }}
              >
                <div>
                  <label htmlFor="gymadmindashboard-1" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Plan Name</label>
                  <input id="gymadmindashboard-1" className="input-field" value={planForm.name} onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })} placeholder="e.g. Monthly, Quarterly" required />
                </div>
                <div>
                  <label htmlFor="gymadmindashboard-2" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Description</label>
                  <input id="gymadmindashboard-2" className="input-field" value={planForm.description} onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })} placeholder="What's included" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="gymadmindashboard-3" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Duration (days)</label>
                    <input id="gymadmindashboard-3" className="input-field" type="number" min={1} value={planForm.duration} onChange={(e) => setPlanForm({ ...planForm, duration: Number(e.target.value) })} required />
                  </div>
                  <div>
                    <label htmlFor="gymadmindashboard-4" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Price (₹)</label>
                    <input id="gymadmindashboard-4" className="input-field" type="number" min={0} value={planForm.price} onChange={(e) => setPlanForm({ ...planForm, price: Number(e.target.value) })} required />
                  </div>
                </div>
                <div className="flex gap-2">
                  <button type="submit" className="btn-primary flex-1 justify-center" disabled={createPlan.isPending || updatePlan.isPending || !branch?.id}>
                    {editingPlan ? 'Save Changes' : 'Create Plan'}
                  </button>
                  {editingPlan && (
                    <button type="button" className="btn-outline px-5" onClick={() => { setEditingPlan(null); setPlanForm({ name: '', description: '', duration: 30, price: 999 }); }}>Cancel</button>
                  )}
                </div>
                <p className="text-xs text-gray-400">Plans you publish here appear on the public Membership page for users to join.</p>
              </form>
            </div>

            <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] overflow-hidden">
              <div className="px-6 py-4 border-b border-[var(--color-border)] flex justify-between items-center">
                <h2 className="font-bold text-lg dark:text-white">Current Plans ({plans.length})</h2>
              </div>
              {plansLoading ? <div className="p-8 text-center text-gray-400">Loading…</div> : plans.length === 0 ? (
                <EmptyState icon={<Diamond className="h-8 w-8" />} title="No plans yet" hint="Members join through a plan. Fill in the form on this page to create your first one." />
              ) : (
                <div className="divide-y divide-gray-100 dark:divide-white/5">
                  {plans.map((p) => (
                    <div key={p.id} className="px-6 py-4 flex items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-[var(--color-deepgray)] dark:text-white">{p.name}</p>
                          <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${p.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>{p.isActive ? 'Active' : 'Hidden'}</span>
                        </div>
                        <p className="text-sm text-gray-500 mt-0.5">₹{p.price.toLocaleString('en-IN')} · {p.duration} days{p.description ? ` · ${p.description}` : ''}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => updatePlan.mutate({ ...p, isActive: !p.isActive })}
                          className="text-xs font-semibold text-gray-500 hover:text-[var(--color-primary)] px-2 py-1 rounded-lg hover:bg-[var(--color-primary)]/10"
                        >
                          {p.isActive ? 'Hide' : 'Show'}
                        </button>
                        <button
                          onClick={() => { setEditingPlan(p); setPlanForm({ name: p.name, description: p.description || '', duration: p.duration, price: p.price }); }}
                          className="p-2 rounded-lg text-gray-500 hover:text-[var(--color-primary)] hover:bg-[var(--color-primary)]/10"
                          aria-label={`Edit ${p.name} plan`}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => deletePlan.mutate(p.id)}
                          className="p-2 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                          aria-label={`Delete ${p.name} plan`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Memberships */}
        {activeTab === 'memberships' && (
          <div className="space-y-6">
            <div className="grid lg:grid-cols-2 gap-6 items-start">
              <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6">
                <h3 className="font-bold text-lg dark:text-white mb-4">Create Membership</h3>
                <form
                  className="space-y-4"
                  onSubmit={(e) => { e.preventDefault(); if (membershipForm.memberId) createMembershipMut.mutate(membershipForm); }}
                >
                  <div>
                    <label htmlFor="gymadmindashboard-5" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Member</label>
                    <select id="gymadmindashboard-5" className="input-field bg-white! dark:bg-[#1a1a1a]!" value={membershipForm.memberId} onChange={(e) => setMembershipForm({ ...membershipForm, memberId: e.target.value })} required>
                      <option value="">Select member…</option>
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>{m.user?.username} ({m.user?.email})</option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="gymadmindashboard-6" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Plan</label>
                      <select id="gymadmindashboard-6" className="input-field bg-white! dark:bg-[#1a1a1a]!" value={membershipForm.planId} onChange={(e) => setMembershipForm({ ...membershipForm, planId: e.target.value })}>
                        <option value="">Select plan…</option>
                        {plans.filter((p) => p.isActive).map((p) => (
                          <option key={p.id} value={p.id}>{p.name} — ₹{p.price.toLocaleString('en-IN')}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="gymadmindashboard-7" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Start Date</label>
                      <input id="gymadmindashboard-7" className="input-field" type="date" value={membershipForm.startDate} onChange={(e) => setMembershipForm({ ...membershipForm, startDate: e.target.value })} />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="gymadmindashboard-8" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Discount (₹)</label>
                      <input id="gymadmindashboard-8" className="input-field" type="number" min={0} value={membershipForm.discount} onChange={(e) => setMembershipForm({ ...membershipForm, discount: Number(e.target.value) })} />
                    </div>
                    <div>
                      <label htmlFor="gymadmindashboard-9" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Payment Status</label>
                      <select id="gymadmindashboard-9" className="input-field bg-white! dark:bg-[#1a1a1a]!" value={membershipForm.paymentStatus} onChange={(e) => setMembershipForm({ ...membershipForm, paymentStatus: e.target.value })}>
                        <option value="PENDING">Pending</option>
                        <option value="PAID">Paid</option>
                        <option value="PARTIAL">Partial</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="gymadmindashboard-10" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Payment Method</label>
                      <select id="gymadmindashboard-10" className="input-field bg-white! dark:bg-[#1a1a1a]!" value={membershipForm.paymentMethod} onChange={(e) => setMembershipForm({ ...membershipForm, paymentMethod: e.target.value })}>
                        <option value="">— None —</option>
                        <option value="CASH">Cash</option>
                        <option value="UPI">UPI</option>
                        <option value="CARD">Card</option>
                        <option value="BANK_TRANSFER">Bank Transfer</option>
                        <option value="OTHER">Other</option>
                      </select>
                      <p className="text-xs text-gray-400 mt-1.5">Record offline payments here — members can also pay pending fees online via Razorpay.</p>
                    </div>
                    <div>
                      <label htmlFor="gymadmindashboard-11" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Transaction ID</label>
                      <input id="gymadmindashboard-11" className="input-field" value={membershipForm.transactionId} onChange={(e) => setMembershipForm({ ...membershipForm, transactionId: e.target.value })} />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="gymadmindashboard-12" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Notes</label>
                    <input id="gymadmindashboard-12" className="input-field" value={membershipForm.notes} onChange={(e) => setMembershipForm({ ...membershipForm, notes: e.target.value })} />
                  </div>
                  <button type="submit" className="btn-primary justify-center" disabled={createMembershipMut.isPending || !branch?.id}>
                    <Plus className="w-4 h-4" /> Create Membership
                  </button>
                  <div aria-live="polite">
                    {createMembershipMut.isSuccess && <p className="text-green-600 text-sm">Membership created and member activated.</p>}
                    {createMembershipMut.isError && <p className="text-red-600 text-sm">{(createMembershipMut.error as any)?.response?.data?.error || 'Failed to create membership.'}</p>}
                  </div>
                </form>
              </div>

              <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] overflow-hidden">
                <div className="px-6 py-4 border-b border-[var(--color-border)] flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-bold text-lg dark:text-white">Memberships ({memberships.length})</h2>
                  <ExportButtons path={`/exports/gym/${branch?.id}/memberships`} name="memberships" />
                  <div className="w-full">{membershipList.controls}</div>
                </div>
                {membershipList.noMatch}
                {membershipsLoading ? <div className="p-8 text-center text-gray-400">Loading…</div> : memberships.length === 0 ? (
                  <EmptyState icon={<ClipboardList className="h-8 w-8" />} title="No memberships yet" hint="Memberships link a member to a plan. Add a member first, then start their membership here." actionLabel="Add a member" onAction={() => navigate('/owner/members')} />
                ) : (
                  <div className="divide-y divide-gray-100 dark:divide-white/5 max-h-[600px] overflow-y-auto">
                    {membershipList.rows.map((m) => (
                      <div key={m.id} className="px-6 py-4">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="font-bold dark:text-white">{m.member?.user?.username || '—'}</p>
                            <p className="text-xs text-gray-500 mt-0.5">
                              {m.plan?.name || 'Custom'} · {new Date(m.startDate).toLocaleDateString('en-IN')} → {new Date(m.endDate).toLocaleDateString('en-IN')}
                            </p>
                            <p className="text-xs text-gray-400 mt-0.5">₹{m.finalAmount.toLocaleString('en-IN')} · {m.paymentStatus}</p>
                          </div>
                          <div className="text-right shrink-0">
                            <span className={`px-2.5 py-1 rounded-lg text-xs font-bold uppercase ${
                              m.lifecycleStatus === 'ACTIVE' ? 'bg-green-100 text-green-700' :
                              m.lifecycleStatus === 'EXPIRING_SOON' ? 'bg-orange-100 text-orange-700' :
                              m.lifecycleStatus === 'EXPIRED' ? 'bg-red-100 text-red-700' :
                              m.lifecycleStatus === 'PENDING' ? 'bg-amber-100 text-amber-700' :
                              'bg-gray-100 text-gray-600'
                            }`}>{m.lifecycleStatus}</span>
                            {m.isRenewal && <div><span className="text-[10px] font-bold text-blue-500">RENEWAL</span></div>}
                          </div>
                        </div>
                        <div className="mt-2 flex items-center justify-end gap-4">
                          {m.status === 'FROZEN' ? (
                            <button onClick={() => freezeMut.mutate({ id: m.id, freeze: false })} disabled={freezeMut.isPending} className="text-xs font-bold text-[var(--color-primary)] hover:underline">Resume</button>
                          ) : m.status === 'ACTIVE' && new Date(m.startDate).getTime() <= nowMs && new Date(m.endDate).getTime() > nowMs && (
                            <button onClick={() => { freezeMut.reset(); setFreezeTarget(m); }} className="text-xs font-bold text-[var(--color-muted)] hover:underline">Freeze</button>
                          )}
                          <WhatsAppLink phone={m.member?.user?.phone} name={m.member?.user?.username || 'member'} text={`Hi ${m.member?.user?.username ?? ''}, your ${m.plan?.name ?? 'membership'} at ${branch?.name ?? 'the gym'} ends on ${new Date(m.endDate).toLocaleDateString('en-IN')}. Would you like to renew it?`} />
                          {m.status !== 'FROZEN' && <button
                            onClick={() => { setRenewTarget(m); setRenewPlanId(m.planId || ''); setRenewDiscount(0); }}
                            className="text-xs font-bold text-[var(--color-primary)] hover:underline"
                          >
                            Renew
                          </button>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {freezeTarget && (
              <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setFreezeTarget(null)}>
                <form role="dialog" aria-modal="true" aria-labelledby="freeze-title" className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6 w-full max-w-md space-y-4" onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); freezeMut.mutate({ id: freezeTarget.id, freeze: true }); }}>
                  <h3 id="freeze-title" className="font-bold text-lg dark:text-white">Freeze {freezeTarget.member?.user?.username}'s membership?</h3>
                  <p className="text-sm text-[var(--color-muted)]">They can't check in or book while it is frozen. When you resume it, the paused days are added to the end date.</p>
                  <label className="block text-sm font-semibold">Reason (optional)
                    <input autoFocus className="input-field mt-1.5" maxLength={200} placeholder="Travelling, injury" value={freezeReason} onChange={(e) => setFreezeReason(e.target.value)} />
                  </label>
                  {freezeMut.isError && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{errorText(freezeMut.error)}</p>}
                  <div className="flex gap-2">
                    <button type="submit" className="btn-primary flex-1 justify-center" disabled={freezeMut.isPending}>{freezeMut.isPending ? 'Freezing…' : 'Freeze'}</button>
                    <button type="button" className="btn-outline px-5" onClick={() => setFreezeTarget(null)}>Cancel</button>
                  </div>
                </form>
              </div>
            )}

            {renewTarget && (
              <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto" onClick={() => setRenewTarget(null)}>
                <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6 w-full max-w-md max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                  <h3 className="font-bold text-lg dark:text-white mb-1">Renew Membership</h3>
                  <p className="text-sm text-gray-500 mb-4">{renewTarget.member?.user?.username} — {renewTarget.plan?.name || 'Custom'}</p>
                  <div className="space-y-4">
                    <div>
                      <label htmlFor="gymadmindashboard-13" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Plan</label>
                      <select id="gymadmindashboard-13" className="input-field bg-white! dark:bg-[#1a1a1a]!" value={renewPlanId} onChange={(e) => setRenewPlanId(e.target.value)}>
                        <option value="">Keep current plan</option>
                        {plans.filter((p) => p.isActive).map((p) => (
                          <option key={p.id} value={p.id}>{p.name} — ₹{p.price.toLocaleString('en-IN')}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="gymadmindashboard-14" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Discount (₹)</label>
                      <input id="gymadmindashboard-14" className="input-field" type="number" min={0} value={renewDiscount} onChange={(e) => setRenewDiscount(Number(e.target.value))} />
                    </div>
                    <div className="flex gap-2">
                      <button
                        className="btn-primary flex-1 justify-center"
                        disabled={renewMembershipMut.isPending}
                        onClick={() => {
                          renewMembershipMut.mutate({ membershipId: renewTarget.id, planId: renewPlanId, discount: renewDiscount, paymentStatus: 'PENDING' });
                          setRenewTarget(null);
                        }}
                      >
                        Confirm Renewal
                      </button>
                      <button className="btn-outline px-5" onClick={() => setRenewTarget(null)}>Cancel</button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* PT Bookings */}
        {activeTab === 'bookings' && !!subscription && !hasFeature('pt-bookings') && (
          <div className="mb-6"><PlanLock feature="personal training bookings" note="Members can't book new sessions. You can still finish or cancel the ones below." /></div>
        )}
        {activeTab === 'bookings' && (
          <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--color-border)] flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-bold text-lg dark:text-white">PT Bookings ({bookings.length})</h2>
              <ExportButtons path={`/exports/gym/${branch?.id}/bookings`} name="bookings" />
              <div className="w-full">{bookingList.controls}</div>
            </div>
            {bookingList.noMatch}
            {bookingsLoading ? <div className="p-8 text-center text-gray-400">Loading…</div> : bookings.length === 0 ? (
              <EmptyState icon={<CalendarDays className="h-8 w-8" />} title="No PT bookings yet" hint="Sessions booked by members with your trainers will show up here." />
            ) : (
              <div className="divide-y divide-gray-100 dark:divide-white/5">
                {bookingList.rows.map((b) => (
                  <div key={b.id} className="px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                      <p className="font-bold dark:text-white">{b.user?.username}</p>
                      <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" /> {b.date} · {b.time} · Trainer: {b.trainer?.username}
                      </p>
                      {b.notes && <p className="text-xs text-gray-400 mt-0.5">Notes: {b.notes}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                        b.status === 'PENDING' ? 'bg-amber-100 text-amber-700' :
                        b.status === 'CONFIRMED' ? 'bg-blue-100 text-blue-700' :
                        b.status === 'COMPLETED' ? 'bg-green-100 text-green-700' :
                        'bg-red-100 text-red-700'
                      }`}>{b.status}</span>
                      {b.status === 'PENDING' && (
                        <>
                          <button onClick={() => updateBookingStatusMut.mutate({ id: b.id, status: 'CONFIRMED' })} className="btn-primary text-xs px-3 py-1.5 flex items-center gap-1">
                            <CheckCircle className="w-3.5 h-3.5" /> Confirm
                          </button>
                          <button onClick={() => updateBookingStatusMut.mutate({ id: b.id, status: 'CANCELLED' })} className="text-red-500 hover:text-red-700 text-xs font-bold flex items-center gap-1">
                            <XCircle className="w-3.5 h-3.5" /> Cancel
                          </button>
                        </>
                      )}
                      {b.status === 'CONFIRMED' && (
                        <button onClick={() => updateBookingStatusMut.mutate({ id: b.id, status: 'COMPLETED' })} className="bg-green-500 hover:bg-green-600 text-white rounded font-bold text-xs px-3 py-1.5 transition-colors">
                          Mark Complete
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Notifications */}
        {activeTab === 'notifications' && (
          <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--color-border)] flex justify-between items-center">
              <h2 className="font-bold text-lg dark:text-white">Notifications ({notifs?.unreadCount ?? 0} unread)</h2>
              <button onClick={() => markAllRead.mutate()} className="text-sm font-semibold text-[var(--color-primary)] hover:underline">
                Mark all read
              </button>
            </div>
            {notifsLoading ? <div className="p-8 text-center text-gray-400">Loading…</div> : (
              <div className="divide-y divide-gray-100 dark:divide-white/5">
                {notifList.controls && <div className="px-6 py-3">{notifList.controls}</div>}
                {notifList.noMatch}
                {notifList.rows.map((n) => (
                  <button key={n.id} onClick={() => markRead.mutate(n.id)} className={`w-full text-left px-6 py-4 flex items-start justify-between gap-3 ${n.isRead ? '' : 'bg-[var(--color-primary)]/5'}`}>
                    <div>
                      <p className="font-bold dark:text-white flex items-center gap-2">
                        {n.title}
                        {!n.isRead && <span className="w-2 h-2 rounded-full bg-[var(--color-primary)]" />}
                      </p>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mt-0.5">{n.message}</p>
                      <p className="text-xs text-gray-400 mt-1">{new Date(n.createdAt).toLocaleString('en-IN')}</p>
                    </div>
                  </button>
                ))}
                {(!notifs?.notifications || notifs.notifications.length === 0) && (
                  <div className="p-8 text-center text-gray-400">No notifications yet.</div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Fees */}
        {activeTab === 'fees' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-[var(--color-surface)] rounded-lg p-5 border border-[var(--color-border)]">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-1">Collected This Month</p>
                <p className="text-2xl font-extrabold tabular-nums text-green-600">₹{feeStats.collectedThisMonth.toLocaleString('en-IN')}</p>
              </div>
              <div className="bg-[var(--color-surface)] rounded-lg p-5 border border-[var(--color-border)]">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-1">Total Collected</p>
                <p className="text-2xl font-extrabold tabular-nums text-emerald-600">₹{feeStats.collected.toLocaleString('en-IN')}</p>
              </div>
              <div className="bg-[var(--color-surface)] rounded-lg p-5 border border-[var(--color-border)]">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-1">Pending</p>
                <p className="text-2xl font-extrabold tabular-nums text-amber-500">₹{feeStats.pending.toLocaleString('en-IN')}</p>
              </div>
              <div className="bg-[var(--color-surface)] rounded-lg p-5 border border-[var(--color-border)]">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-1">Overdue</p>
                <p className="text-2xl font-extrabold tabular-nums text-red-500">₹{feeStats.overdue.toLocaleString('en-IN')}</p>
                <p className="text-xs text-gray-400 mt-0.5">{feeStats.overdueCount} record{feeStats.overdueCount === 1 ? '' : 's'}</p>
              </div>
            </div>
            <div className="grid lg:grid-cols-2 gap-6 items-start">
              <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6">
                <h3 className="font-bold text-lg dark:text-white mb-4">Record a Fee</h3>
                <form
                  className="grid sm:grid-cols-2 gap-4"
                  onSubmit={(e) => { e.preventDefault(); if (feeForm.memberId) recordFee.mutate(feeForm); }}
                >
                  <select aria-label="Member" className="input-field sm:col-span-2 bg-white! dark:bg-[#1a1a1a]!" value={feeForm.memberId} onChange={(e) => setFeeForm({ ...feeForm, memberId: e.target.value })} required>
                    <option value="">Select member…</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>{m.user?.username} ({m.user?.email})</option>
                    ))}
                  </select>
                  <div>
                    <label htmlFor="gymadmindashboard-15" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Amount (₹)</label>
                    <input id="gymadmindashboard-15" className="input-field" type="number" min={0} value={feeForm.amount} onChange={(e) => setFeeForm({ ...feeForm, amount: Number(e.target.value) })} required />
                  </div>
                  <div>
                    <label htmlFor="gymadmindashboard-16" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Due Date</label>
                    <input id="gymadmindashboard-16" className="input-field" type="date" value={feeForm.dueDate} onChange={(e) => setFeeForm({ ...feeForm, dueDate: e.target.value })} required />
                  </div>
                  <select aria-label="Status" className="input-field sm:col-span-2 bg-white! dark:bg-[#1a1a1a]!" value={feeForm.status} onChange={(e) => setFeeForm({ ...feeForm, status: e.target.value })}>
                    <option value="PENDING">Pending</option>
                    <option value="PAID">Paid</option>
                    <option value="OVERDUE">Overdue</option>
                  </select>
                  <div className="sm:col-span-2">
                    <label htmlFor="gymadmindashboard-17" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Notes</label>
                    <input id="gymadmindashboard-17" className="input-field" value={feeForm.notes} onChange={(e) => setFeeForm({ ...feeForm, notes: e.target.value })} placeholder="Optional payment notes" maxLength={1000} />
                  </div>
                  <button type="submit" className="btn-primary justify-center sm:col-span-2" disabled={recordFee.isPending || !branch?.id}>
                    <Plus className="w-4 h-4" /> Record Fee
                  </button>
                </form>
              </div>

              <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] overflow-hidden">
                <div className="px-6 py-4 border-b border-[var(--color-border)] flex flex-wrap justify-between items-center gap-3">
                  <h2 className="font-bold text-lg dark:text-white">Fee Records ({filteredFees.length})</h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <input type="search" className="input-field w-full! py-2! text-sm sm:w-48!" placeholder="Search member" aria-label="Search fees by member" value={feeSearch} onChange={(e) => setFeeSearch(e.target.value)} />
                    <div className="flex rounded-lg border border-[var(--color-border)] overflow-hidden">
                      {['ALL', 'PENDING', 'PAID', 'OVERDUE'].map((s) => (
                        <button
                          key={s}
                          onClick={() => setFeeStatusFilter(s)}
                          className={`px-3 py-1.5 text-xs font-bold transition-colors ${
                            feeStatusFilter === s
                              ? 'bg-[var(--color-primary)] text-white'
                              : 'text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-white/5'
                          }`}
                        >
                          {s === 'ALL' ? 'All' : s.charAt(0) + s.slice(1).toLowerCase()}
                        </button>
                      ))}
                    </div>
                    <ExportButtons path={`/exports/gym/${branch?.id}/payments`} name="payments" />
                  </div>
                </div>
                {refundFee.isError && (
                  <div className="mx-6 mt-4 bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-400 p-3 rounded-lg text-sm border border-red-200 dark:border-red-500/20">
                    {(refundFee.error as any)?.response?.data?.error || 'Failed to process refund'}
                  </div>
                )}
                {feesLoading ? <div className="p-8 text-center text-gray-400">Loading…</div> : filteredFees.length === 0 ? (
                  <div className="p-8 text-center text-gray-400">{fees.length === 0 ? 'No fee records yet.' : 'No fees match this filter.'}</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="table-stack w-full text-sm">
                      <thead className="bg-gray-50 dark:bg-white/5">
                        <tr>
                          {['Member', 'Amount', 'Due Date', 'Status', 'Notes', 'Actions'].map((h) => (
                            <th scope="col" key={h} className="text-left px-6 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                        {filteredFees.map((f: any) => (
                          <tr key={f.id} className="hover:bg-gray-50 dark:hover:bg-white/5">
                            <td data-label="Member" className="px-6 py-4 font-semibold dark:text-white">{f.member?.user?.username || '—'}</td>
                            <td data-label="Amount" className="px-6 py-4 font-semibold text-[var(--color-primary)]">₹{f.amount.toLocaleString('en-IN')}</td>
                            <td data-label="Due Date" className="px-6 py-4 text-gray-500">{new Date(f.dueDate).toLocaleDateString('en-IN')}</td>
                            <td data-label="Status" className="px-6 py-4">{statusBadge(f.status)}</td>
                            <td data-label="Notes" className="px-6 py-4 text-gray-500 max-w-[200px] truncate" title={f.notes || ''}>{f.notes || '—'}</td>
                            <td data-label="Actions" className="px-6 py-4">
                              <div className="flex items-center gap-2">
                                {f.status !== 'PAID' && (
                                  <button
                                    onClick={() => setMarkPaidTarget(f)}
                                    className="inline-flex items-center gap-1 text-green-600 hover:text-green-700 font-semibold text-xs hover:underline"
                                  >
                                    <CheckCircle className="w-3.5 h-3.5" /> Mark Paid
                                  </button>
                                )}
                                {f.status !== 'PAID' && <WhatsAppLink phone={f.member?.user?.phone} name={f.member?.user?.username || 'member'} text={`Hi ${f.member?.user?.username ?? ''}, a fee of ₹${f.amount.toLocaleString('en-IN')} at ${branch?.name ?? 'the gym'} is due on ${new Date(f.dueDate).toLocaleDateString('en-IN')}. You can pay at the desk or from your Kavach account.`} />}
                                <button
                                  onClick={() => downloadFile(`/fees/${f.id}/receipt`, `receipt-${f.id.slice(0, 8)}.pdf`)}
                                  className="inline-flex items-center gap-1 text-[var(--color-primary)] font-semibold text-xs hover:underline"
                                >
                                  <Download className="w-3.5 h-3.5" /> Receipt
                                </button>
                                <button
                                  onClick={() => printFile(`/fees/${f.id}/receipt`, `receipt-${f.id.slice(0, 8)}.pdf`)}
                                  aria-label={`Print receipt for ${f.member?.user?.username || 'member'}`}
                                  className="inline-flex items-center gap-1 text-[var(--color-primary)] font-semibold text-xs hover:underline"
                                >
                                  <Printer className="w-3.5 h-3.5" aria-hidden="true" /> Print
                                </button>
                                {f.status === 'PAID' && f.paymentMethod === 'ONLINE' && (
                                  <button
                                    onClick={() => setConfirmAction({
                                      title: 'Refund payment',
                                      message: `Refund ₹${f.amount.toLocaleString('en-IN')} to ${f.member?.user?.username || 'this member'} via Razorpay? This reverses real money and can't be undone.`,
                                      confirmLabel: 'Refund',
                                      onConfirm: () => { refundFee.mutate(f.id); setConfirmAction(null); },
                                    })}
                                    disabled={refundFee.isPending}
                                    className="inline-flex items-center gap-1 text-purple-600 hover:text-purple-700 font-semibold text-xs hover:underline disabled:opacity-50"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" /> Refund
                                  </button>
                                )}
                                <button
                                  onClick={() => setConfirmAction({
                                    title: 'Delete fee record',
                                    message: `Delete this ₹${f.amount.toLocaleString('en-IN')} fee for ${f.member?.user?.username || 'this member'}? This can't be undone.`,
                                    onConfirm: () => { deleteFee.mutate(f.id); setConfirmAction(null); },
                                  })}
                                  aria-label={`Delete fee for ${f.member?.user?.username || 'member'}`}
                                  className="inline-flex items-center gap-1 text-red-600 hover:text-red-700 font-semibold text-xs hover:underline"
                                >
                                  <Trash2 className="w-3.5 h-3.5" /> Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {markPaidTarget && (
              <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto" onClick={() => setMarkPaidTarget(null)}>
                <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6 w-full max-w-md max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                  <h3 className="font-bold text-lg dark:text-white mb-1">Mark Fee as Paid</h3>
                  <p className="text-sm text-gray-500 mb-4">{markPaidTarget.member?.user?.username} · ₹{markPaidTarget.amount.toLocaleString('en-IN')}</p>
                  <div className="space-y-4">
                    <div>
                      <label htmlFor="gymadmindashboard-18" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Payment Method</label>
                      <select id="gymadmindashboard-18" className="input-field bg-white! dark:bg-[#1a1a1a]!" value={markPaidForm.paymentMethod} onChange={(e) => setMarkPaidForm({ ...markPaidForm, paymentMethod: e.target.value })}>
                        <option value="CASH">Cash</option>
                        <option value="UPI">UPI</option>
                        <option value="CARD">Card</option>
                        <option value="BANK_TRANSFER">Bank Transfer</option>
                        <option value="OTHER">Other</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="gymadmindashboard-19" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Transaction ID (optional)</label>
                      <input id="gymadmindashboard-19" className="input-field" value={markPaidForm.transactionId} onChange={(e) => setMarkPaidForm({ ...markPaidForm, transactionId: e.target.value })} />
                    </div>
                    <div>
                      <label htmlFor="gymadmindashboard-20" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Notes (optional)</label>
                      <input id="gymadmindashboard-20" className="input-field" value={markPaidForm.notes} onChange={(e) => setMarkPaidForm({ ...markPaidForm, notes: e.target.value })} maxLength={1000} />
                    </div>
                    <div className="flex gap-2">
                      <button
                        className="btn-primary flex-1 justify-center"
                        disabled={updateFeeStatus.isPending}
                        onClick={() => updateFeeStatus.mutate({
                          id: markPaidTarget.id,
                          status: 'PAID',
                          paymentMethod: markPaidForm.paymentMethod,
                          transactionId: markPaidForm.transactionId || undefined,
                          notes: markPaidForm.notes || undefined,
                        })}
                      >
                        {updateFeeStatus.isPending ? 'Saving…' : 'Confirm Payment'}
                      </button>
                      <button className="btn-outline px-5" onClick={() => setMarkPaidTarget(null)}>Cancel</button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* My SaaS Subscription */}
        {activeTab === 'subscription' && (
          <div className="space-y-6">
            {subscriptionLoading ? (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[...Array(4)].map((_, i) => <div key={i} className="h-28 bg-gray-100 dark:bg-white/5 rounded-lg animate-pulse" />)}
              </div>
            ) : !subscription?.hasSubscription ? (
              <div className="bg-[var(--color-surface)] rounded-lg border border-dashed border-[var(--color-border)] p-10 text-center">
                <Diamond className="w-10 h-10 text-[var(--color-primary)] mx-auto mb-4" />
                <h3 className="font-bold text-lg dark:text-white mb-2">No active platform subscription</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-6 max-w-md mx-auto">
                  Subscribe to a Kavach Fitness plan to unlock member limits, trainer seats and platform features for your gym.
                </p>
                <Link to="/subscription" className="btn-primary inline-flex px-6">View Plans</Link>
              </div>
            ) : (
              <>
                {(() => {
                  const statusStyles: Record<string, string> = {
                    ACTIVE: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400',
                    TRIAL: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400',
                    GRACE_PERIOD: 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400',
                    PENDING: 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400',
                    PAST_DUE: 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400',
                    EXPIRED: 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400',
                    SUSPENDED: 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400',
                    CANCELLED: 'bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-400',
                  };
                  const daysLeft = subscription.endDate
                    ? Math.ceil((new Date(subscription.endDate).getTime() - nowMs) / (24 * 60 * 60 * 1000))
                    : null;
                  return (
                    <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-xl font-extrabold text-[var(--color-deepgray)] dark:text-white">{subscription.plan?.name || 'Current Plan'}</h3>
                            <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${statusStyles[subscription.status] || 'bg-gray-100 text-gray-600'}`}>{subscription.status.replace('_', ' ')}</span>
                          </div>
                          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                            {subscription.startDate ? new Date(subscription.startDate).toLocaleDateString('en-IN') : '—'} → {subscription.endDate ? new Date(subscription.endDate).toLocaleDateString('en-IN') : '—'}
                            {daysLeft != null && daysLeft >= 0 && <span> · {daysLeft} day{daysLeft === 1 ? '' : 's'} left</span>}
                          </p>
                        </div>
                        <Link to="/subscription" className="btn-outline px-5">Change Plan</Link>
                      </div>
                      {subscription.isReadonly && (
                        <div className="mt-4 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 text-sm text-red-700 dark:text-red-400">
                          Your subscription has lapsed — the dashboard is in read-only mode. Renew your plan to resume full access.
                        </div>
                      )}
                      {subscription.features.length > 0 && (
                        <div className="mt-5 flex flex-wrap gap-2">
                          {subscription.features.map((f) => (
                            <span key={f} className="text-xs font-semibold px-2.5 py-1 rounded-full bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-400">{f.replace(/-/g, ' ')}</span>
                          ))}
                        </div>
                      )}
                      <StopPlan subscription={subscription} />
                    </div>
                  );
                })()}

                <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6">
                  <h3 className="font-bold text-[var(--color-deepgray)] dark:text-white mb-4">Plan Usage & Limits</h3>
                  <div className="grid sm:grid-cols-2 gap-4">
                    {([
                      ['Members', subscription.usage.members, subscription.limits.maxMembers],
                      ['Trainers', subscription.usage.trainers, subscription.limits.maxTrainers],
                      ['Staff', subscription.usage.staff, subscription.limits.maxStaff],
                      ['Branches', subscription.usage.branches, subscription.limits.maxBranches],
                      ['Classes', subscription.usage.classes, subscription.limits.maxClasses],
                    ] as [string, number, number | null][]).map(([label, used, limit]) => {
                      const pct = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
                      return (
                        <div key={label}>
                          <div className="flex justify-between items-baseline mb-1.5">
                            <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">{label}</span>
                            <span className="text-xs text-gray-500">{used} / {limit ?? 'Unlimited'}</span>
                          </div>
                          {limit != null && (
                            <div className="h-2 rounded-full bg-gray-100 dark:bg-white/10 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${pct >= 100 ? 'bg-red-500' : pct >= 80 ? 'bg-amber-500' : 'bg-[var(--color-primary)]'}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] overflow-hidden">
                  <div className="px-6 py-4 border-b border-[var(--color-border)]">
                    <h2 className="font-bold text-lg dark:text-white">Billing History ({subscriptionInvoices.length})</h2>
                  </div>
                  {invoicesLoading ? <div className="p-8 text-center text-gray-400">Loading…</div> : subscriptionInvoices.length === 0 ? (
                    <div className="p-8 text-center text-gray-400">No invoices generated yet.</div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="table-stack w-full text-sm">
                        <thead className="bg-gray-50 dark:bg-white/5">
                          <tr>
                            {['Invoice #', 'Plan', 'Period', 'Total', 'Status', 'Issued', 'Invoice'].map((h) => (
                              <th scope="col" key={h} className="text-left px-6 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                          {subscriptionInvoices.map((inv) => (
                            <tr key={inv.id} className="hover:bg-gray-50 dark:hover:bg-white/5">
                              <td data-label="Invoice #" className="px-6 py-3 font-mono text-xs dark:text-white">{inv.invoiceNumber}</td>
                              <td data-label="Plan" className="px-6 py-3 text-gray-500">{inv.planName}</td>
                              <td data-label="Period" className="px-6 py-3 text-gray-500">{inv.billingPeriod}</td>
                              <td data-label="Total" className="px-6 py-3 font-semibold dark:text-white">₹{inv.total.toLocaleString('en-IN')}</td>
                              <td data-label="Status" className="px-6 py-3">
                                <span className={`text-xs font-bold px-2 py-1 rounded-full ${inv.status === 'PAID' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>{inv.status}</span>
                              </td>
                              <td data-label="Issued" className="px-6 py-3 text-gray-500">{new Date(inv.issueDate).toLocaleDateString('en-IN')}</td>
                              <td data-label="Invoice" className="px-6 py-3"><ExportButtons path={`/saas/invoices/${inv.id}`} name={inv.invoiceNumber} pdfOnly /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* Workouts */}
        {activeTab === 'workouts' && (
          <div className="space-y-6">
            {!!subscription && !hasFeature('workout-slips') && <PlanLock feature="workout slips" note="Slips you already gave out stay here to view and print." />}
            <div className="grid lg:grid-cols-2 gap-6 items-start">
              <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6">
                <h3 className="font-bold text-lg dark:text-white mb-4">Assign a Workout Slip</h3>
                <form
                  className="space-y-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!slipForm.memberId || !slipExercises.some((it) => it.exercise.trim())) return;
                    createSlip.mutate({ ...slipForm, exercises: serializeExercisePlan(slipExercises) });
                  }}
                >
                  <div>
                    <label htmlFor="gymadmindashboard-21" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Member</label>
                    <select id="gymadmindashboard-21" className="input-field bg-white! dark:bg-[#1a1a1a]!" value={slipForm.memberId} onChange={(e) => setSlipForm({ ...slipForm, memberId: e.target.value })} required>
                      <option value="">Select member…</option>
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>{m.user?.username} ({m.user?.email})</option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="gymadmindashboard-22" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Title</label>
                      <input id="gymadmindashboard-22" className="input-field" value={slipForm.title} onChange={(e) => setSlipForm({ ...slipForm, title: e.target.value })} placeholder="e.g. Push Day" />
                    </div>
                    <div>
                      <label htmlFor="gymadmindashboard-23" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Valid Until</label>
                      <input id="gymadmindashboard-23" className="input-field" type="date" value={slipForm.validUntil} onChange={(e) => setSlipForm({ ...slipForm, validUntil: e.target.value })} />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="gymadmindashboard-24" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Trainer (optional)</label>
                    <select id="gymadmindashboard-24" className="input-field bg-white! dark:bg-[#1a1a1a]!" value={slipForm.trainerId} onChange={(e) => setSlipForm({ ...slipForm, trainerId: e.target.value })}>
                      <option value="">No trainer</option>
                      {(staffData?.trainers || []).map((t) => (
                        <option key={t.id} value={t.id}>{t.user.username}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Exercises</label>
                    <ExercisePlanEditor value={slipExercises} onChange={setSlipExercises} />
                  </div>
                  <button type="submit" className="btn-primary justify-center" disabled={createSlip.isPending || !branch?.id || !hasFeature('workout-slips')}>
                    <Plus className="w-4 h-4" /> Assign Slip
                  </button>
                </form>
              </div>

              <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-6 py-4">
                  <h2 className="font-bold text-lg dark:text-white">Workout Slips ({workouts.length})</h2>
                  {slipList.controls}
                </div>
                {slipList.noMatch}
                {workoutsLoading ? <div className="p-8 text-center text-gray-400">Loading…</div> : workouts.length === 0 ? (
                  <EmptyState icon={<Dumbbell className="h-8 w-8" />} title="No workout slips yet" hint="Use the form on this page to assign a workout plan to a member." />
                ) : (
                  <div className="divide-y divide-gray-100 dark:divide-white/5 max-h-[560px] overflow-y-auto">
                    {slipList.rows.map((slip) => (
                      <div key={slip.id} className="px-6 py-4">
                        <div className="flex items-center justify-between gap-3 mb-2">
                          <div>
                            <p className="font-bold text-[var(--color-deepgray)] dark:text-white">{slip.title || 'Workout Plan'}</p>
                            <p className="text-xs text-gray-500 mt-0.5">
                              {slip.member?.user?.username} · by {slip.trainer?.user?.username || 'Gym Admin'} · {new Date(slip.assignedDate).toLocaleDateString('en-IN')}
                              {slip.validUntil ? ` · valid till ${new Date(slip.validUntil).toLocaleDateString('en-IN')}` : ''}
                            </p>
                          </div>
                          <button
                            onClick={() => printFile(`/workouts/${slip.id}/pdf`, `workout-${slip.id.slice(0, 8)}.pdf`)}
                            className="ml-auto inline-flex items-center gap-1.5 text-[var(--color-primary)] font-semibold text-sm hover:underline shrink-0"
                          >
                            <Printer className="w-4 h-4" aria-hidden="true" /> Print
                          </button>
                          <button
                            onClick={() => downloadFile(`/workouts/${slip.id}/pdf`, `workout-${slip.id.slice(0, 8)}.pdf`)}
                            className="inline-flex items-center gap-1.5 text-[var(--color-primary)] font-semibold text-sm hover:underline shrink-0"
                          >
                            <Download className="w-4 h-4" /> PDF
                          </button>
                        </div>
                        <ExercisePlanView exercises={slip.exercises} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Attendance */}
        {activeTab === 'attendance' && (
          <div className="space-y-6">
            <div className="grid lg:grid-cols-2 gap-6 items-start">
              <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6">
                <h3 className="font-bold text-lg dark:text-white mb-4">Check-in</h3>
                <form
                  className="space-y-4"
                  onSubmit={(e) => { e.preventDefault(); if (checkInForm.memberId || checkInForm.staffId) markAttendance.mutate(checkInForm); }}
                >
                  <div>
                    <label htmlFor="gymadmindashboard-25" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Member</label>
                    <select id="gymadmindashboard-25" className="input-field bg-white! dark:bg-[#1a1a1a]!" value={checkInForm.memberId} onChange={(e) => setCheckInForm({ ...checkInForm, memberId: e.target.value })}>
                      <option value="">— No member —</option>
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>{m.user?.username} ({m.user?.email})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="gymadmindashboard-26" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Staff (optional)</label>
                    <select id="gymadmindashboard-26" className="input-field bg-white! dark:bg-[#1a1a1a]!" value={checkInForm.staffId} onChange={(e) => setCheckInForm({ ...checkInForm, staffId: e.target.value })}>
                      <option value="">— No staff —</option>
                      {(staffData?.staff || []).map((s) => (
                        <option key={s.id} value={s.id}>{s.user.username} ({s.role})</option>
                      ))}
                    </select>
                  </div>
                  <button type="submit" className="btn-primary justify-center" disabled={markAttendance.isPending || !branch?.id}>
                    <ClipboardCheck className="w-4 h-4" /> Mark Present
                  </button>
                  <div aria-live="polite">
                    {markAttendance.isSuccess && <p className="text-green-600 text-sm">Checked in successfully.</p>}
                  </div>
                </form>
              </div>

              <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] overflow-hidden">
                <div className="px-6 py-4 border-b border-[var(--color-border)] flex flex-wrap justify-between items-center gap-3">
                  <h2 className="font-bold text-lg dark:text-white">{attendanceDate === today ? "Today's Attendance" : 'Attendance'} ({attendance.length})</h2>
                  <div className="flex flex-wrap items-center gap-3">
                    {branches.length > 0 && branchFilterSelect}
                    <input type="date" aria-label="Show attendance for" className="input-field w-auto! py-2! text-sm" max={today} value={attendanceDate} onChange={(e) => setAttendanceDate(e.target.value || today)} />
                    <ExportButtons path={`/exports/gym/${branch?.id}/attendance`} name="attendance" />
                  </div>
                  <div className="w-full">{attendanceList.controls}</div>
                </div>
                {attendanceList.noMatch}
                {attendanceLoading ? <div className="p-8 text-center text-gray-400">Loading…</div> : attendance.length === 0 ? (
                  <div className="p-8 text-center text-gray-400">{attendanceDate === today ? 'No check-ins yet today.' : 'Nobody checked in that day.'}</div>
                ) : (
                  <div className="divide-y divide-gray-100 dark:divide-white/5 max-h-[420px] overflow-y-auto">
                    {attendanceList.rows.map((a) => (
                      <div key={a.id} className="px-6 py-3 flex items-center justify-between gap-3">
                        <Avatar name={a.member?.user?.username || a.staff?.user?.username || '?'} />
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-[var(--color-deepgray)] dark:text-white">
                            {a.member?.user?.username || a.staff?.user?.username || 'Unknown'}
                          </p>
                          <p className="text-xs text-gray-500">{a.member ? 'Member' : 'Staff'} · {new Date(a.checkIn).toLocaleString('en-IN')}{a.checkOut ? ` to ${new Date(a.checkOut).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : ''}</p>
                        </div>
                        {a.checkOut
                          ? <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300">Left</span>
                          : <button onClick={() => checkOutMut.mutate(a.id)} disabled={checkOutMut.isPending} aria-label={`Check out ${a.member?.user?.username || a.staff?.user?.username || 'this person'}`} className="btn-outline px-3 py-1.5 text-xs">Check out</button>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Staff */}
        {(activeTab === 'staff' || activeTab === 'trainers') && (
          <div className="space-y-6">
            <div className="grid lg:grid-cols-2 gap-6 items-start">
              <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6">
                <h3 className="font-bold text-lg dark:text-white mb-4">{teamRole === 'TRAINER' ? 'Add a trainer' : 'Add staff'}</h3>
                <form
                  className="space-y-4"
                  onSubmit={(e) => { e.preventDefault(); addStaff.mutate({ ...staffForm, roleType: teamRole }); }}
                >
                  <div>
                    <label htmlFor="gymadmindashboard-27" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">{teamRole === 'TRAINER' ? 'Specialization' : 'Position'}</label>
                    <input id="gymadmindashboard-27" className="input-field" value={staffForm.roleSpecifics} onChange={(e) => setStaffForm({ ...staffForm, roleSpecifics: e.target.value })} placeholder={teamRole === 'TRAINER' ? 'e.g. Strength & Conditioning' : 'e.g. Receptionist'} required />
                  </div>
                  <div>
                    <label htmlFor="gymadmindashboard-28" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Full Name</label>
                    <input id="gymadmindashboard-28" className="input-field" value={staffForm.username} onChange={(e) => setStaffForm({ ...staffForm, username: e.target.value })} required />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="gymadmindashboard-29" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Email</label>
                      <input id="gymadmindashboard-29" className="input-field" type="email" value={staffForm.email} onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })} required />
                    </div>
                    <div>
                      <label htmlFor="gymadmindashboard-30" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Phone</label>
                      <input id="gymadmindashboard-30" className="input-field" value={staffForm.phone} onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })} />
                    </div>
                  </div>
                  {approvedBranches.length > 0 && (
                    <div>
                      <label htmlFor="gymadmindashboard-31" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Branch</label>
                      <select id="gymadmindashboard-31" className="input-field bg-white! dark:bg-[#1a1a1a]!" value={staffForm.branchId} onChange={(e) => setStaffForm({ ...staffForm, branchId: e.target.value })}>
                        <option value="">No branch</option>
                        {approvedBranches.map((b) => (
                          <option key={b.id} value={b.id}>{b.name}</option>
                        ))}
                      </select>
                    </div>
                  )}
                  <button type="submit" className="btn-primary justify-center" disabled={addStaff.isPending || !branch?.id}>
                    <Plus className="w-4 h-4" /> Add {teamRole === 'TRAINER' ? 'Trainer' : 'Staff'}
                  </button>
                  {addStaff.isSuccess && (
                    <div className="text-sm space-y-1.5">
                      <p className="text-green-600">Added. Share the activation link to let them set their password:</p>
                      {addStaff.data?.data?.activationLink && (
                        <p className="text-[var(--color-primary)] font-mono text-xs break-all bg-[var(--color-base)] border border-[var(--color-border)] p-2.5 rounded-lg">
                          {addStaff.data.data.activationLink}
                        </p>
                      )}
                    </div>
                  )}
                </form>
              </div>

              <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <h2 className="font-bold text-lg dark:text-white">
                    {teamRole === 'TRAINER' ? `Trainers (${staffData?.trainers.length || 0})` : `Staff (${staffData?.staff.length || 0})`}
                  </h2>
                  {branches.length > 0 && branchFilterSelect}
                </div>
                {teamList.controls}
                {teamList.noMatch}
                {staffLoading ? <div className="p-8 text-center text-gray-400">Loading…</div> : (
                  !teamList.noMatch && renderStaffTable(teamList.rows, teamRole === 'TRAINER' ? 'trainers' : 'staff')
                )}
              </div>
            </div>
            {activeTab === 'trainers' && branch?.id && <TrainerApplications gymId={branch.id} />}
            {activeTab === 'trainers' && <TrainerInvites />}
          </div>
        )}

        {/* Enquiries */}
        {activeTab === 'enquiries' && (
          <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--color-border)] flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-bold text-lg dark:text-white">Enquiries / Leads</h2>
              <ExportButtons path={`/exports/gym/${branch?.id}/enquiries`} name="enquiries" />
              <div className="w-full">{enquiryList.controls}</div>
            </div>
            {enquiryList.noMatch}
            {enquiriesLoading ? <div className="p-8 text-center text-gray-400">Loading…</div> : (
              <div className="overflow-x-auto">
                <table className="table-stack w-full text-sm">
                  <thead className="bg-gray-50 dark:bg-white/5">
                    <tr>
                      {['Name', 'Phone', 'Email', 'Date', 'Status', 'Actions'].map((h) => (
                        <th scope="col" key={h} className="text-left px-6 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                    {enquiries.length === 0 ? (
                      <tr><td colSpan={6}><EmptyState icon={<Users className="h-8 w-8" />} title="No enquiries yet" hint="Leads from your public gym page and the contact form will land here." /></td></tr>
                    ) : enquiryList.rows.map((e) => (
                      <tr key={e.id} className="hover:bg-gray-50 dark:hover:bg-white/5">
                        <td data-label="Name" className="px-6 py-4 font-semibold dark:text-white">
                          {e.name}
                          {e.notes && <p className="mt-1 max-w-xs whitespace-pre-line break-words text-xs font-normal text-gray-500 dark:text-gray-400">{e.notes}</p>}
                        </td>
                        <td data-label="Phone" className="px-6 py-4 text-gray-500">{e.phone}</td>
                        <td data-label="Email" className="px-6 py-4 text-gray-500">{e.email || '—'}</td>
                        <td data-label="Date" className="px-6 py-4 text-gray-500">{new Date(e.date).toLocaleDateString('en-IN')}</td>
                        <td data-label="Status" className="px-6 py-4">
                          <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                            e.status === 'CONVERTED' ? 'bg-green-100 text-green-700' :
                            e.status === 'CLOSED' ? 'bg-gray-100 text-gray-600' :
                            'bg-blue-100 text-blue-700'
                          }`}>{e.status}</span>
                        </td>
                        <td data-label="Actions" className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <WhatsAppLink phone={e.phone} name={e.name} text={`Hi ${e.name}, thanks for asking about ${branch?.name ?? 'our gym'}. When would you like to visit?`} />
                            {e.status !== 'CONVERTED' && (
                              <button
                                onClick={() => updateEnquiry.mutate({ id: e.id, status: 'CONVERTED' })}
                                className="inline-flex items-center gap-1 text-green-600 hover:text-green-700 font-semibold text-xs hover:underline"
                              >
                                <CheckCircle className="w-3.5 h-3.5" /> Converted
                              </button>
                            )}
                            {e.status !== 'CLOSED' && (
                              <button
                                onClick={() => updateEnquiry.mutate({ id: e.id, status: 'CLOSED' })}
                                className="inline-flex items-center gap-1 text-gray-500 hover:text-gray-700 font-semibold text-xs hover:underline"
                              >
                                <XCircle className="w-3.5 h-3.5" /> Close
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Notices / Announcements */}
        {activeTab === 'notices' && (
          <div className="grid lg:grid-cols-2 gap-6 items-start">
            <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6">
              <h3 className="font-bold text-lg dark:text-white mb-4">{editingNotice ? 'Edit Notice' : 'Post Announcement'}</h3>
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (editingNotice) updateNoticeMut.mutate({ id: editingNotice.id, data: noticeForm });
                  else createNoticeMut.mutate(noticeForm);
                }}
              >
                <div>
                  <label htmlFor="gymadmindashboard-32" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Title</label>
                  <input id="gymadmindashboard-32" className="input-field" value={noticeForm.title} onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })} placeholder="e.g. Closed on Monday for maintenance" required />
                </div>
                <div>
                  <label htmlFor="gymadmindashboard-33" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Content</label>
                  <textarea id="gymadmindashboard-33" className="input-field" rows={5} value={noticeForm.content} onChange={(e) => setNoticeForm({ ...noticeForm, content: e.target.value })} placeholder="What members should know…" required />
                </div>
                <div className="flex gap-2">
                  <button type="submit" className="btn-primary flex-1 justify-center" disabled={createNoticeMut.isPending || updateNoticeMut.isPending || !branch?.id}>
                    {editingNotice ? 'Save Changes' : 'Publish Notice'}
                  </button>
                  {editingNotice && (
                    <button type="button" className="btn-outline px-5" onClick={() => { setEditingNotice(null); setNoticeForm({ title: '', content: '' }); }}>Cancel</button>
                  )}
                </div>
                <div aria-live="polite">
                  {createNoticeMut.isError && <p className="text-red-600 text-sm">{(createNoticeMut.error as any)?.response?.data?.error || 'Failed to publish notice.'}</p>}
                </div>
              </form>
            </div>

            <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] overflow-hidden">
              <div className="px-6 py-4 border-b border-[var(--color-border)]">
                <h2 className="font-bold text-lg dark:text-white">Announcements ({notices.length})</h2>
                <p className="text-xs text-gray-400 mt-0.5">Shown to members, trainers and staff on their dashboards.</p>
              </div>
              {noticesLoading ? <div className="p-8 text-center text-gray-400">Loading…</div> : notices.length === 0 ? (
                <div className="p-8 text-center text-gray-400">No announcements yet.</div>
              ) : (
                <div className="divide-y divide-gray-100 dark:divide-white/5 max-h-[560px] overflow-y-auto">
                  {notices.map((n: any) => (
                    <div key={n.id} className="px-6 py-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-bold text-[var(--color-deepgray)] dark:text-white">{n.title}</p>
                          <p className="text-xs text-gray-400 mt-0.5">{new Date(n.createdAt).toLocaleString('en-IN')}</p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => { setEditingNotice(n); setNoticeForm({ title: n.title, content: n.content }); }}
                            className="p-2 rounded-lg text-gray-500 hover:text-[var(--color-primary)] hover:bg-[var(--color-primary)]/10"
                            aria-label={`Edit notice: ${n.title}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setConfirmAction({
                              title: 'Delete notice',
                              message: `Delete "${n.title}"? This can't be undone.`,
                              onConfirm: () => { deleteNoticeMut.mutate(n.id); setConfirmAction(null); },
                            })}
                            className="p-2 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                            aria-label={`Delete notice: ${n.title}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mt-2 whitespace-pre-wrap">{n.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Branch Settings */}
        {activeTab === 'branch' && (
          <div className="space-y-6">
            <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-8">
              <div className="flex items-center justify-between gap-3 mb-6">
                <div>
                  <h2 className="font-bold text-lg dark:text-white">Branches</h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Manage your gym's physical locations. Members, staff and classes can be assigned to a branch.</p>
                </div>
                {branchFilterSelect}
              </div>

              {branchesLoading ? (
                <div className="h-24 bg-gray-100 dark:bg-white/5 rounded-lg animate-pulse" />
              ) : branches.length === 0 ? (
                <p className="text-sm text-gray-400 py-4">No branches yet. Add your first branch below.</p>
              ) : (
                <div className="grid sm:grid-cols-2 gap-4 mb-6">
                  {branches.map((b) => (
                    <div key={b.id} className={`rounded-lg border p-4 ${b.isActive ? 'border-[var(--color-border)]' : 'border-[var(--color-border)] opacity-80'}`}>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-bold text-[var(--color-deepgray)] dark:text-white flex items-center gap-2 flex-wrap">
                            {b.name}
                            {b.status === 'PENDING' ? (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">Pending Approval</span>
                            ) : b.status === 'REJECTED' ? (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700">Rejected</span>
                            ) : b.isActive ? (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-green-100 text-green-700">Active</span>
                            ) : (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">Disabled</span>
                            )}
                          </p>
                          <p className="text-xs text-gray-500 mt-1">{b.address} · {b.city}, {b.state}</p>
                          {b.phone && <p className="text-xs text-gray-400 mt-0.5">+91 {b.phone}</p>}
                          {b.status === 'PENDING' && (
                            <p className="text-xs text-amber-600 mt-1.5">Awaiting Super Admin review before members/staff can be assigned.</p>
                          )}
                          {b.status === 'REJECTED' && b.rejectionReason && (
                            <p className="text-xs text-red-500 mt-1.5">Reason: {b.rejectionReason}</p>
                          )}
                          {b.status === 'APPROVED' && (
                            <p className="text-xs text-gray-400 mt-1.5">
                              {b._count?.members ?? 0} members · {b._count?.trainers ?? 0} trainers · {b._count?.staff ?? 0} staff · {b._count?.classes ?? 0} classes
                            </p>
                          )}
                        </div>
                        {b.status === 'APPROVED' && b.isActive && (
                          <button
                            onClick={() => setConfirmAction({
                              title: 'Disable branch',
                              message: `Disable branch "${b.name}"? Members/staff assigned to it must be moved to another branch first.`,
                              onConfirm: () => { disableBranchMut.mutate(b.id); setConfirmAction(null); },
                            })}
                            disabled={disableBranchMut.isPending}
                            className="text-xs font-semibold text-red-600 hover:text-red-700 hover:underline shrink-0"
                          >
                            Disable
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <h3 className="font-bold text-lg dark:text-white mb-4">Request a New Branch</h3>
              <p className="text-xs text-gray-400 -mt-2 mb-4">New branches are reviewed by the Kavach Fitness team before they go live.</p>
              <form
                className="grid sm:grid-cols-2 gap-4"
                onSubmit={(e) => { e.preventDefault(); createBranchMut.mutate(newBranchForm); }}
              >
                <input className="input-field" placeholder="Branch Name (e.g. Andheri West)" value={newBranchForm.name} onChange={(e) => setNewBranchForm({ ...newBranchForm, name: e.target.value })} required />
                <input className="input-field" placeholder="Address" value={newBranchForm.address} onChange={(e) => setNewBranchForm({ ...newBranchForm, address: e.target.value })} required />
                <input className="input-field" placeholder="City" value={newBranchForm.city} onChange={(e) => setNewBranchForm({ ...newBranchForm, city: e.target.value })} required />
                <input className="input-field" placeholder="State" value={newBranchForm.state} onChange={(e) => setNewBranchForm({ ...newBranchForm, state: e.target.value })} required />
                <input className="input-field" placeholder="Phone (optional)" value={newBranchForm.phone} onChange={(e) => setNewBranchForm({ ...newBranchForm, phone: e.target.value })} />
                <button type="submit" disabled={createBranchMut.isPending || !branch?.id} className="btn-primary py-2.5">
                  <Plus className="w-4 h-4" /> {createBranchMut.isPending ? 'Submitting…' : 'Submit for Approval'}
                </button>
                <div className="sm:col-span-2" aria-live="polite">
                  {createBranchMut.isError && (
                    <p className="text-sm text-red-600">{(createBranchMut.error as any)?.response?.data?.error || 'Failed to submit branch.'}</p>
                  )}
                  {createBranchMut.isSuccess && (
                    <p className="text-sm text-green-600">Branch submitted — it'll go live once approved.</p>
                  )}
                </div>
              </form>
            </div>

            <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-8 max-w-2xl">
              <h2 className="font-bold text-lg dark:text-white mb-6">Gym Settings</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  branchUpdate.mutate(branchForm);
                }}
                className="space-y-5"
              >
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                {([['Gym Name', branch?.name], ['Address', branch?.address], ['City', branch?.city], ['State', branch?.state], ['Phone', branch?.phone], ['Email', branch?.email], ['GST Number', branch?.gstNumber]] as const).map(([label, value]) => (
                  <div key={label}>
                    <dt className="font-semibold text-gray-700 dark:text-gray-300">{label}</dt>
                    <dd className="mt-0.5 text-gray-600 dark:text-gray-400">{value || '—'}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Changes to these details go to the Kavach admin for approval — edit them on the <Link to="/owner/profile" className="text-[var(--color-primary)] hover:underline">Gym profile</Link> page.
              </p>
              <div>
                <label htmlFor="gymadmindashboard-34" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Cover Image URL</label>
                <input id="gymadmindashboard-34" className="input-field" value={branchForm.imageUrl} onChange={(e) => setBranchForm((p) => ({ ...p, imageUrl: e.target.value }))} placeholder="https://… (shows on the public gym directory)" />
              </div>
              <div>
                <label htmlFor="gymadmindashboard-35" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Facilities</label>
                <input id="gymadmindashboard-35" className="input-field" value={branchForm.facilities} onChange={(e) => setBranchForm((p) => ({ ...p, facilities: e.target.value }))} placeholder="Cardio Zone, Free Weights, CrossFit Area" />
              </div>
              <button type="submit" disabled={branchUpdate.isPending} className="btn-primary py-3 px-8">
                {branchUpdate.isPending ? 'Saving…' : 'Save Changes'}
              </button>
              <div aria-live="polite">
                {branchUpdate.isSuccess && (
                  <p className="text-green-600 text-sm font-medium">Changes saved successfully.</p>
                )}
              </div>
            </form>
            </div>
          </div>
        )}

        {/* Equipment Tab */}
        {activeTab === 'equipment' && (
          <div className="space-y-6">
            <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-8">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-bold text-lg dark:text-white">Equipment</h2>
                <ExportButtons path={`/exports/gym/${branch?.id}/equipment`} name="equipment" />
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                <div className="rounded-lg border border-[var(--color-border)] p-5 bg-gray-50/50 dark:bg-white/[0.03]">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-1">Total Equipment</p>
                  <p className="text-2xl font-extrabold text-[var(--color-primary)]">{equipment.length}</p>
                </div>
                <div className="rounded-lg border border-[var(--color-border)] p-5 bg-gray-50/50 dark:bg-white/[0.03]">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-1">Good Condition</p>
                  <p className="text-2xl font-extrabold text-green-600">{equipment.filter((e: any) => e.condition === 'OPERATIONAL').length}</p>
                </div>
                <div className="rounded-lg border border-[var(--color-border)] p-5 bg-gray-50/50 dark:bg-white/[0.03]">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-1">Needs Repair</p>
                  <p className="text-2xl font-extrabold text-amber-500">{equipment.filter((e: any) => e.condition === 'MAINTENANCE' || e.condition === 'DAMAGED').length}</p>
                </div>
                <div className="rounded-lg border border-[var(--color-border)] p-5 bg-gray-50/50 dark:bg-white/[0.03]">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-1">Total Value</p>
                  <p className="text-2xl font-extrabold text-blue-500">₹{equipment.reduce((s: number, e: any) => s + (e.purchaseCost || 0), 0).toLocaleString('en-IN')}</p>
                </div>
              </div>
              <form onSubmit={(e) => { e.preventDefault(); saveEquipMut.mutate(equipForm); }} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                <input id="equipment-name" className="input-field" aria-label="Equipment name" placeholder="Equipment Name" value={equipForm.name} onChange={(e) => setEquipForm((p) => ({ ...p, name: e.target.value }))} required />
                <input className="input-field" aria-label="Serial number" placeholder="Serial Number" value={equipForm.serialNumber} onChange={(e) => setEquipForm((p) => ({ ...p, serialNumber: e.target.value }))} />
                <input className="input-field" aria-label="Purchase cost" type="number" min={0} placeholder="Purchase Cost" value={equipForm.purchaseCost || ''} onChange={(e) => setEquipForm((p) => ({ ...p, purchaseCost: Number(e.target.value) }))} />
                <input className="input-field" aria-label="Purchase date" type="date" value={equipForm.purchaseDate} onChange={(e) => setEquipForm((p) => ({ ...p, purchaseDate: e.target.value }))} />
                <input className="input-field" aria-label="Location" placeholder="Location" value={equipForm.location} onChange={(e) => setEquipForm((p) => ({ ...p, location: e.target.value }))} />
                <select className="input-field" aria-label="Condition" value={equipForm.condition} onChange={(e) => setEquipForm((p) => ({ ...p, condition: e.target.value }))}>
                  {Object.entries(EQUIPMENT_CONDITION).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
                <div className="sm:col-span-2 md:col-span-4">{branch?.id && <PhotoField value={equipForm.imageUrl} onChange={(imageUrl) => setEquipForm((p) => ({ ...p, imageUrl }))} name={equipForm.name} kind="equipment" gymId={branch.id} />}</div>
                <button type="submit" disabled={saveEquipMut.isPending} className="btn-primary py-2">{saveEquipMut.isPending ? 'Saving…' : editingEquipId ? 'Save Changes' : 'Add Equipment'}</button>
                {editingEquipId && <button type="button" onClick={() => { setEditingEquipId(null); setEquipForm(EMPTY_EQUIPMENT); }} className="btn-outline py-2">Cancel</button>}
              </form>
              {equipmentLoading ? (
                <div className="h-32 bg-gray-100 dark:bg-white/5 rounded-lg animate-pulse" />
              ) : equipment.length === 0 ? (
                <EmptyState icon={<Dumbbell className="h-8 w-8" />} title="No equipment yet" hint="Add your machines and weights above to track their value, condition and servicing." />
              ) : (
                <div className="space-y-3 overflow-x-auto">
                  {equipmentList.controls}
                  {equipmentList.noMatch}
                  <table className="table-stack w-full text-sm">
                    <thead className="bg-gray-50 dark:bg-white/5">
                      <tr>
                        {['Name', 'Serial', 'Condition', 'Location', 'Value', 'Actions'].map((h) => (
                          <th scope="col" key={h} className="text-left px-6 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                      {equipmentList.rows.map((eq) => (
                        <tr key={eq.id} className="hover:bg-gray-50 dark:hover:bg-white/5">
                          <td data-label="Name" className="px-6 py-3 font-semibold dark:text-white"><span className="flex items-center gap-3"><ItemPhoto src={eq.imageUrl} name={eq.name} kind="equipment" className="h-12 w-16" />{eq.name}</span></td>
                          <td data-label="Serial" className="px-6 py-3 text-gray-500">{eq.serialNumber || '—'}</td>
                          <td data-label="Condition" className="px-6 py-3"><span className={`text-xs font-bold px-2 py-1 rounded-full ${eq.condition === 'OPERATIONAL' ? 'bg-green-100 text-green-700' : eq.condition === 'MAINTENANCE' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'}`}>{EQUIPMENT_CONDITION[eq.condition] ?? eq.condition}</span></td>
                          <td data-label="Location" className="px-6 py-3 text-gray-500">{eq.location || '—'}</td>
                          <td data-label="Value" className="px-6 py-3 font-semibold dark:text-white">₹{(eq.purchaseCost || 0).toLocaleString('en-IN')}</td>
                          <td data-label="Actions" className="px-6 py-3">
                            <div className="flex gap-3">
                              <button
                                onClick={() => {
                                  setEditingEquipId(eq.id);
                                  setEquipForm({
                                    name: eq.name, serialNumber: eq.serialNumber ?? '', purchaseDate: eq.purchaseDate?.slice(0, 10) ?? '', purchaseCost: eq.purchaseCost ?? 0,
                                    warrantyExpiry: eq.warrantyExpiry?.slice(0, 10) ?? '', location: eq.location ?? '', condition: eq.condition, notes: eq.notes ?? '', imageUrl: eq.imageUrl ?? '',
                                  });
                                  document.getElementById('equipment-name')?.focus();
                                }}
                                className="text-[var(--color-primary)]"
                                aria-label={`Edit ${eq.name}`}
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setConfirmAction({
                                  title: 'Delete equipment', message: `Delete ${eq.name} and its service history? This can't be undone.`, confirmLabel: 'Delete',
                                  onConfirm: () => { deleteEquipMut.mutate(eq.id); setConfirmAction(null); },
                                })}
                                className="text-red-500 hover:text-red-700"
                                aria-label={`Delete ${eq.name}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'equipment' && branch?.id && equipment.length > 0 && (
          <div className="mt-6"><EquipmentService gymId={branch.id} equipment={equipment} /></div>
        )}

        {/* Referrals Tab */}
        {activeTab === 'referrals' && (
          <div className="space-y-6">
            <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-8">
              <h2 className="font-bold text-lg dark:text-white mb-4">Referral Program</h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                <div className="rounded-lg border border-[var(--color-border)] p-5 bg-gray-50/50 dark:bg-white/[0.03]">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-1">Total Referrals</p>
                  <p className="text-2xl font-extrabold text-[var(--color-primary)]">{referralStats?.totalReferrals || 0}</p>
                </div>
                <div className="rounded-lg border border-[var(--color-border)] p-5 bg-gray-50/50 dark:bg-white/[0.03]">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-1">Pending</p>
                  <p className="text-2xl font-extrabold text-amber-500">{referralStats?.pendingReferrals || 0}</p>
                </div>
                <div className="rounded-lg border border-[var(--color-border)] p-5 bg-gray-50/50 dark:bg-white/[0.03]">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-1">Completed</p>
                  <p className="text-2xl font-extrabold text-green-600">{referralStats?.completedReferrals || 0}</p>
                </div>
                <div className="rounded-lg border border-[var(--color-border)] p-5 bg-gray-50/50 dark:bg-white/[0.03]">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-1">Total Rewards</p>
                  <p className="text-2xl font-extrabold text-blue-500">₹{(referralStats?.totalRewardValue || 0).toLocaleString('en-IN')}</p>
                </div>
              </div>
              <form onSubmit={(e) => { e.preventDefault(); createReferralMut.mutate(referralForm); }} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                <select className="input-field" aria-label="Referrer" value={referralForm.userId} onChange={(e) => setReferralForm((p) => ({ ...p, userId: e.target.value }))} required>
                  <option value="">Who referred?</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.user.id}>{m.user.username} ({m.user.phone || m.user.email})</option>
                  ))}
                </select>
                <select className="input-field" aria-label="Referred member" value={referralForm.referredUserId} onChange={(e) => setReferralForm((p) => ({ ...p, referredUserId: e.target.value }))} required>
                  <option value="">Who joined?</option>
                  {members.filter((m) => m.user.id !== referralForm.userId).map((m) => (
                    <option key={m.id} value={m.user.id}>{m.user.username} ({m.user.phone || m.user.email})</option>
                  ))}
                </select>
                <select aria-label="Reward type" className="input-field" value={referralForm.rewardType} onChange={(e) => setReferralForm((p) => ({ ...p, rewardType: e.target.value }))}>
                  <option value="CREDIT">Credit</option>
                  <option value="DISCOUNT">Discount</option>
                  <option value="FREE_MONTH">Free Month</option>
                </select>
                <input className="input-field" type="number" placeholder="Reward Value" value={referralForm.rewardValue || ''} onChange={(e) => setReferralForm((p) => ({ ...p, rewardValue: Number(e.target.value) }))} required />
                <button type="submit" disabled={createReferralMut.isPending} className="btn-primary py-2">{createReferralMut.isPending ? 'Creating…' : 'Create Referral'}</button>
              </form>
              {referralsLoading ? (
                <div className="h-32 bg-gray-100 dark:bg-white/5 rounded-lg animate-pulse" />
              ) : referrals.length === 0 ? (
                <EmptyState icon={<Gift className="h-8 w-8" />} title="No referrals yet" hint="Pick the member who brought a friend and the friend who joined above, set a reward, and create the first one." />
              ) : (
                <div className="space-y-3 overflow-x-auto">
                  {referralList.controls}
                  {referralList.noMatch}
                  <table className="table-stack w-full text-sm">
                    <thead className="bg-gray-50 dark:bg-white/5">
                      <tr>
                        {['Code', 'Reward Type', 'Value', 'Status', 'Created', 'Actions'].map((h) => (
                          <th scope="col" key={h} className="text-left px-6 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                      {referralList.rows.map((ref) => (
                        <tr key={ref.id} className="hover:bg-gray-50 dark:hover:bg-white/5">
                          <td data-label="Code" className="px-6 py-3 font-mono text-sm dark:text-white">{ref.referralCode}</td>
                          <td data-label="Reward Type" className="px-6 py-3 text-gray-500">{ref.rewardType}</td>
                          <td data-label="Value" className="px-6 py-3 font-semibold dark:text-white">₹{ref.rewardValue.toLocaleString('en-IN')}</td>
                          <td data-label="Status" className="px-6 py-3"><span className={`text-xs font-bold px-2 py-1 rounded-full ${ref.status === 'COMPLETED' ? 'bg-green-100 text-green-700' : ref.status === 'PENDING' ? 'bg-amber-100 text-amber-700' : 'bg-gray-100 text-gray-500'}`}>{ref.status}</span></td>
                          <td data-label="Created" className="px-6 py-3 text-gray-500">{new Date(ref.createdAt).toLocaleDateString('en-IN')}</td>
                          <td data-label="Actions" className="px-6 py-3">
                            {ref.status !== 'COMPLETED' && (
                              <button onClick={() => updateReferralStatusMut.mutate({ id: ref.id, status: 'COMPLETED' })} className="text-green-500 hover:text-green-700" aria-label={`Mark referral ${ref.referralCode} as completed`}><CheckCircle className="w-4 h-4" /></button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Reports Tab */}
        {activeTab === 'reports' && (
          <div className="space-y-6">
            <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-8">
              <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
                <h2 className="font-bold text-lg dark:text-white">Revenue & Growth Reports</h2>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                <div className="rounded-lg border border-[var(--color-border)] p-5 bg-gray-50/50 dark:bg-white/[0.03]">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-1">Collected</p>
                  <p className="text-2xl font-extrabold text-green-600">₹{fees.filter((f: any) => f.status === 'PAID').reduce((s: number, f: any) => s + f.amount, 0).toLocaleString('en-IN')}</p>
                </div>
                <div className="rounded-lg border border-[var(--color-border)] p-5 bg-gray-50/50 dark:bg-white/[0.03]">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-1">Outstanding</p>
                  <p className="text-2xl font-extrabold text-amber-500">₹{fees.filter((f: any) => f.status !== 'PAID').reduce((s: number, f: any) => s + f.amount, 0).toLocaleString('en-IN')}</p>
                </div>
                <div className="rounded-lg border border-[var(--color-border)] p-5 bg-gray-50/50 dark:bg-white/[0.03]">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-1">Members</p>
                  <p className="text-2xl font-extrabold text-[var(--color-primary)]">{members.length}</p>
                </div>
                <div className="rounded-lg border border-[var(--color-border)] p-5 bg-gray-50/50 dark:bg-white/[0.03]">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-1">Active Plans</p>
                  <p className="text-2xl font-extrabold text-blue-500">{plans.filter((p) => p.isActive).length}</p>
                </div>
              </div>

              <h3 className="font-bold text-[var(--color-deepgray)] dark:text-white mb-3">Monthly Fee Summary</h3>
              {monthlyRows.length === 0 ? (
                <div className="h-32 bg-gray-50 dark:bg-white/5 rounded-lg border border-dashed border-[var(--color-border)] flex items-center justify-center text-gray-400">
                  No fee records to chart yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="table-stack w-full text-sm">
                    <thead className="bg-gray-50 dark:bg-white/5">
                      <tr>
                        {['Month', 'Records', 'Collected', 'Outstanding'].map((h) => (
                          <th scope="col" key={h} className="text-left px-6 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                      {monthlyRows.map(([key, m]) => (
                        <tr key={key} className="hover:bg-gray-50 dark:hover:bg-white/5">
                          <td data-label="Month" className="px-6 py-3 font-semibold dark:text-white">{monthLabel(key)}</td>
                          <td data-label="Records" className="px-6 py-3 text-gray-500">{m.count}</td>
                          <td data-label="Collected" className="px-6 py-3 font-semibold text-green-600">₹{m.collected.toLocaleString('en-IN')}</td>
                          <td data-label="Outstanding" className="px-6 py-3 text-amber-500">₹{m.outstanding.toLocaleString('en-IN')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            {branch?.id && <ReportDownloads gymId={branch.id} hasFeature={hasFeature} />}
            {branch?.id && <AccountingExport gymId={branch.id} />}
          </div>
        )}

        {/* Business Ops: ERP modules */}
        {activeTab === 'workouts' && branch?.id && hasFeature('workout-slips') && <div className="mt-6"><DietPlans gymId={branch.id} members={members} /></div>}
        {activeTab === 'inventory' && branch?.id && <InventoryTab gymId={branch.id} />}
        {activeTab === 'business' && branch?.id && <BusinessTab gymId={branch.id} />}
        {activeTab === 'expenses' && branch?.id && <ExpensesTab gymId={branch.id} />}
        {activeTab === 'classes' && branch?.id && <ClassesTab gymId={branch.id} />}
        {activeTab === 'payroll' && branch?.id && <PayrollTab gymId={branch.id} />}
        {activeTab === 'branch' && <WebsiteRequestCard />}
        {activeTab === 'profile' && <GymProfileEditor />}
        {activeTab === 'support' && <SupportTab />}
        {activeTab === 'earnings' && <EarningsTab />}
        {activeTab === 'reviews' && branch?.id && <ReviewsTab gymId={branch.id} live={branch.status === 'APPROVED'} />}
        {activeTab === 'reminders' && branch?.id && <RemindersTab gymId={branch.id} />}
        {activeTab === 'account' && <AccountSettings />}
      </div>

      <ConfirmDialog
        open={!!confirmAction}
        title={confirmAction?.title || ''}
        message={confirmAction?.message || ''}
        confirmLabel={confirmAction?.confirmLabel || 'Delete'}
        onConfirm={() => confirmAction?.onConfirm()}
        onCancel={() => setConfirmAction(null)}
      />
    </>
  );
};

export default GymAdminDashboard;
