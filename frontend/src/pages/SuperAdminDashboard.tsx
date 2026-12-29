import React, { Fragment, useState } from 'react';
import { Link, Navigate, useNavigate, useOutletContext } from 'react-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Building2, CheckCircle, Clock, Plus, Pencil, Trash2, Mail, FileText, Star, XCircle, Diamond, CreditCard, DollarSign, AlertTriangle, Archive, Pin, Tag, FileCode, Users, Dumbbell, UserCog } from 'lucide-react';
import api, { downloadFile } from '../services/api';
import { getPendingBranches, approveBranch, rejectBranch, type PendingBranch } from '../api/branch.api';
import { ConfirmDialog } from '../components/ConfirmDialog';
import ExportButtons from '../components/ExportButtons';
import { LineChart } from '../components/charts';
import WebsiteRequestsPanel from './superadmin/WebsiteRequestsPanel';
import ChangeRequestsPanel from './superadmin/ChangeRequestsPanel';
import SystemStatus from './superadmin/SystemStatus';
import FinancePanel from './superadmin/FinancePanel';
import BookingsPanel from './superadmin/BookingsPanel';
import TicketThread, { type TicketMessage } from '../components/TicketThread';
import { SITE_CONTENT_KEYS, type SiteContentKey } from '../hooks/useSiteContent';
import { useListFilter } from '../components/ui/useListFilter';
import AccountSettings from './AccountSettings';
import PanelEmpty from '../components/ui/EmptyState';
import PageHeader from '../components/ui/PageHeader';
import StatTile from '../components/ui/StatTile';
import DataTable, { type Column } from '../components/ui/DataTable';
import StatusBadge from '../components/ui/StatusBadge';
import { useTableQuery } from '../components/ui/useTableQuery';
import { errorText } from '../utils/errorText';
import { MAINTENANCE_SECTION } from '../utils/maintenance';
import { PLAN_FEATURES } from '../utils/planFeatures';
import MaintenancePanel from './superadmin/MaintenancePanel';
import SiteHealth from './superadmin/SiteHealth';
import GymExtras from './superadmin/GymExtras';
import type { SaaSPlan } from '../api/saas.api';

type AnalyticsData = {
  // Basic metrics
  totalGyms: number;
  activeGyms: number;
  pendingGyms: number;
  totalMembers: number;
  pendingMembers: number;
  totalStaff: number;
  totalTrainers: number;
  activeMembers: number;
  platformRevenue: number;
  
  // SaaS metrics
  mrr: number;
  arr: number;
  arpu: number;
  cltv: number | null;
  churnRate: number;
  churnedCount: number;
  newSubscriptionsThisMonth: number;
  trialConversionRate: number;
  failedPayments: number;
  
  // Breakdowns
  revenueByPlan: Record<string, number>;
  gymsByStatus: Record<string, number>;
  monthlyRevenueTrend: Array<{ month: string; total: number }>;
  topGyms: Array<{ id: string; name: string; city: string; memberCount: number; plan: string; subscriptionStatus: string }>;
};

type Gym = {
  id: string;
  name: string;
  address: string | null;
  city: string;
  state: string;
  gstNumber: string | null;
  logoUrl: string | null;
  imageUrl: string | null;
  isApproved: boolean;
  createdAt: string;
  owner?: { username: string; email: string; phone: string | null } | null;
};

type User = {
  id: string;
  username: string;
  email: string;
  phone: string | null;
  role: string;
  isActive: boolean;
  createdAt: string;
  memberDetails?: { status: string; gym?: { name: string } | null } | null;
  ownedGyms?: { name: string; isApproved: boolean }[];
};

type Faq = { id: string; question: string; answer: string; category: string | null; isActive: boolean };

type Testimonial = { id: string; name: string; role: string; content: string; gymName: string | null; rating: number; featured: boolean; isActive: boolean };

type SiteContent = { id: string; key: string; value: string; section: string | null; isActive: boolean };

type Ticket = {
  id: string;
  subject: string;
  message: string;
  priority: string;
  status: string;
  createdAt: string;
  user?: { username: string; email: string } | null;
  messages: TicketMessage[];
};

type AuditLog = {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  details: string | null;
  createdAt: string;
  user?: { username: string; email: string } | null;
};

type OverviewCount = { total: number; last30: number; prev30: number };
type PlatformOverview = { members: OverviewCount; trainers: OverviewCount; owners: OverviewCount; gyms: OverviewCount };

// "+4 this month, up 33%" style note under a head count.
const deltaNote = ({ last30, prev30 }: OverviewCount) => {
  if (last30 === 0 && prev30 === 0) return 'No sign-ups in 60 days';
  if (prev30 === 0) return `+${last30} this month`;
  const pct = Math.round(((last30 - prev30) / prev30) * 100);
  return `+${last30} this month, ${pct >= 0 ? 'up' : 'down'} ${Math.abs(pct)}%`;
};

const EMPTY_PLAN = {
  name: '', code: '', description: '', monthlyPrice: 0, quarterlyPrice: 0, halfYearlyPrice: 0, yearlyPrice: 0,
  maxGyms: 1, maxBranches: 1, maxMembers: '', maxTrainers: '', maxStaff: '', features: '', included: [] as string[],
};


type Subscription = {
  id: string;
  status: string;
  amount: number;
  startDate: string;
  endDate: string;
  gym: { id: string; name: string; city: string; extraFeatures: string[] };
  plan: { id: string; name: string; code: string; monthlyPrice: number; features: string };
};

type PlatformMessage = {
  id: string;
  name: string;
  phone: string | null;
  email: string;
  subject: string | null;
  message: string;
  status: string;
  createdAt: string;
};

type PlatformFee = {
  id: string;
  amount: number;
  dueDate: string;
  status: string;
  member?: { user?: { username: string } | null } | null;
  gym?: { name: string } | null;
};

const ROLES = ['ALL', 'SUPER_ADMIN', 'GYM_ADMIN', 'MEMBER', 'TRAINER', 'STAFF'];
const STATUS_STYLES: Record<string, string> = {
  OPEN: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400',
  IN_PROGRESS: 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400',
  RESOLVED: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400',
  CLOSED: 'bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-400',
};
const PRIORITY_STYLES: Record<string, string> = {
  LOW: 'bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-400',
  MEDIUM: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400',
  HIGH: 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400',
  URGENT: 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400',
};

const StatCard = ({ label, value, sub, color }: { label: string; value: string | number; sub?: string; color: string }) => (
  <div className="bg-[var(--color-surface)] rounded-lg p-6 border border-[var(--color-border)] shadow-sm">
    <p className="mb-1 text-sm font-medium text-gray-500">{label}</p>
    <p className={`text-2xl font-extrabold tabular-nums tracking-tight ${color}`}>{value}</p>
    {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
  </div>
);

const Panel = ({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) => (
  <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] overflow-hidden">
    <div className="px-6 py-4 border-b border-[var(--color-border)] flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-bold text-lg text-[var(--color-deepgray)] dark:text-white">{title}</h2>
      {action}
    </div>
    {children}
  </div>
);

const EmptyState = ({ text }: { text: string }) => (
  <div className="p-10 text-center text-gray-400">{text}</div>
);

const SuperAdminDashboard = () => {
  const activeTab = useOutletContext<string | undefined>();
  const navigate = useNavigate();
  const usersTable = useTableQuery({ pageSize: 25, filterKeys: ['role'] });
  const qc = useQueryClient();

  const { data: analytics, isLoading: analyticsLoading } = useQuery<AnalyticsData>({
    queryKey: ['analytics'],
    queryFn: () => api.get('/admin/analytics').then((r) => r.data),
    refetchInterval: 30000,
  });

  const { data: gyms = [], isLoading: gymsLoading } = useQuery<Gym[]>({
    queryKey: ['admin-gyms'],
    queryFn: () => api.get('/admin/gyms').then((r) => r.data),
    refetchInterval: 30000,
  });

  const { data: usersData, isLoading: usersLoading, isError: usersError, refetch: refetchUsers } = useQuery<User[]>({
    queryKey: ['admin-users'],
    queryFn: () => api.get('/admin/users').then((r) => r.data),
    refetchInterval: 30000,
  });

  const { data: faqs = [], isLoading: faqsLoading } = useQuery<Faq[]>({
    queryKey: ['admin-faqs'],
    queryFn: () => api.get('/admin/cms/faqs').then((r) => r.data),
    refetchInterval: 60000,
  });

  const { data: testimonials = [], isLoading: testisLoading } = useQuery<Testimonial[]>({
    queryKey: ['admin-testimonials'],
    queryFn: () => api.get('/admin/cms/testimonials').then((r) => r.data),
    refetchInterval: 60000,
  });

  const { data: allSiteContent = [], isLoading: siteContentLoading } = useQuery<SiteContent[]>({
    queryKey: ['admin-site-content'],
    queryFn: () => api.get('/admin/cms/site-content').then((r) => r.data),
    refetchInterval: 60000,
  });
  // The maintenance switches have their own page.
  const siteContent = allSiteContent.filter((c) => c.section !== MAINTENANCE_SECTION);

  const { data: tickets = [], isLoading: ticketsLoading } = useQuery<Ticket[]>({
    queryKey: ['admin-tickets'],
    queryFn: () => api.get('/admin/support/tickets').then((r) => r.data),
    refetchInterval: 60000,
  });

  const { data: platformMessages = [], isLoading: messagesLoading } = useQuery<PlatformMessage[]>({
    queryKey: ['admin-messages'],
    queryFn: () => api.get('/admin/messages').then((r) => r.data),
    refetchInterval: 60000,
  });

  const { data: pendingBranches = [], isLoading: pendingBranchesLoading } = useQuery<PendingBranch[]>({
    queryKey: ['pending-branches'],
    queryFn: getPendingBranches,
    refetchInterval: 30000,
  });

  const { data: logs = [], isLoading: logsLoading } = useQuery<AuditLog[]>({
    queryKey: ['admin-audit'],
    queryFn: () => api.get('/admin/audit-logs').then((r) => r.data),
    refetchInterval: 30000,
  });

  const { data: overview } = useQuery<PlatformOverview>({
    queryKey: ['admin-overview'],
    queryFn: () => api.get('/admin/overview').then((r) => r.data),
    enabled: activeTab === 'analytics',
    refetchInterval: 60000,
  });

  const approve = useMutation({
    mutationFn: (id: string) => api.put(`/admin/gyms/${id}/approve`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-gyms'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
      qc.invalidateQueries({ queryKey: ['admin-audit'] });
    },
  });
  const suspend = useMutation({
    mutationFn: (id: string) => api.put(`/admin/gyms/${id}/suspend`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-gyms'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
      qc.invalidateQueries({ queryKey: ['admin-audit'] });
    },
  });

  // Shared confirmation dialog state for lighter-weight destructive/state-changing actions.
  const [confirmAction, setConfirmAction] = useState<{ title: string; message: string; confirmLabel?: string; destructive?: boolean; onConfirm: () => void } | null>(null);

  const [deletingGym, setDeletingGym] = useState<Gym | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const deleteGym = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/gyms/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-gyms'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
      qc.invalidateQueries({ queryKey: ['admin-audit'] });
      setDeletingGym(null);
      setDeleteConfirmText('');
    },
  });

  const [gymForm, setGymForm] = useState<{ name: string; address: string; city: string; state: string; gstNumber: string; logoUrl: string; imageUrl: string }>({ name: '', address: '', city: '', state: '', gstNumber: '', logoUrl: '', imageUrl: '' });
  const [editingGymId, setEditingGymId] = useState<string | null>(null);
  const updateGymProfile = useMutation({
    mutationFn: ({ id, data }: { id: string; data: typeof gymForm }) => api.put(`/admin/gyms/${id}`, {
      ...data,
      name: data.name || undefined,
      address: data.address || undefined,
      city: data.city || undefined,
      state: data.state || undefined,
      gstNumber: data.gstNumber || undefined,
      logoUrl: data.logoUrl || undefined,
      imageUrl: data.imageUrl || undefined,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-gyms'] });
      qc.invalidateQueries({ queryKey: ['admin-audit'] });
      setEditingGymId(null);
    },
  });
  const openGymEditor = (gym: Gym) => {
    setGymForm({ name: gym.name, address: gym.address || '', city: gym.city, state: gym.state, gstNumber: gym.gstNumber || '', logoUrl: gym.logoUrl || '', imageUrl: gym.imageUrl || '' });
    setEditingGymId(gym.id);
  };

  const { data: platformFees = [], isLoading: feesLoading } = useQuery<PlatformFee[]>({
    queryKey: ['admin-fees'],
    queryFn: () => api.get('/admin/fees').then((r) => r.data),
    refetchInterval: 30000,
  });

  const setUserActive = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => api.put(`/admin/users/${id}/status`, { isActive }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      qc.invalidateQueries({ queryKey: ['admin-audit'] });
    },
  });

  const deleteUser = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/users/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      qc.invalidateQueries({ queryKey: ['admin-audit'] });
    },
  });

  const [faqForm, setFaqForm] = useState({ question: '', answer: '', category: '' });
  const [editingFaq, setEditingFaq] = useState<Faq | null>(null);
  const createFaq = useMutation({
    mutationFn: (data: typeof faqForm) => api.post('/admin/cms/faqs', data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-faqs'] }); setFaqForm({ question: '', answer: '', category: '' }); },
  });
  const updateFaq = useMutation({
    mutationFn: ({ id, ...data }: Faq) => api.put(`/admin/cms/faqs/${id}`, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-faqs'] }); setEditingFaq(null); },
  });
  const deleteFaq = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/cms/faqs/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-faqs'] }),
  });

  const [testiForm, setTestiForm] = useState({ name: '', role: '', content: '', gymName: '', rating: 5, featured: false });
  const [editingTesti, setEditingTesti] = useState<Testimonial | null>(null);
  const createTesti = useMutation({
    mutationFn: (data: typeof testiForm) => api.post('/admin/cms/testimonials', data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-testimonials'] }); setTestiForm({ name: '', role: '', content: '', gymName: '', rating: 5, featured: false }); },
  });
  const updateTesti = useMutation({
    mutationFn: ({ id, ...data }: Testimonial) => api.put(`/admin/cms/testimonials/${id}`, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-testimonials'] }); setEditingTesti(null); },
  });
  const deleteTesti = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/cms/testimonials/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-testimonials'] }),
  });

  const [siteContentForm, setSiteContentForm] = useState({ key: '', value: '', section: '', isActive: true });
  const [editingSiteContent, setEditingSiteContent] = useState<SiteContent | null>(null);
  const createSiteContent = useMutation({
    mutationFn: (data: typeof siteContentForm) => api.post('/admin/cms/site-content', data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-site-content'] }); setSiteContentForm({ key: '', value: '', section: '', isActive: true }); },
  });
  const updateSiteContent = useMutation({
    mutationFn: ({ id, ...data }: SiteContent) => api.put(`/admin/cms/site-content/${id}`, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-site-content'] }); setEditingSiteContent(null); },
  });
  const deleteSiteContent = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/cms/site-content/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-site-content'] }),
  });

  const updateTicket = useMutation({
    mutationFn: ({ id, status, priority }: { id: string; status?: string; priority?: string }) => api.put(`/admin/support/tickets/${id}`, { status, priority }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-tickets'] }),
  });

  const updateMessage = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.put(`/admin/messages/${id}`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-messages'] }),
  });

  const approveBranchMut = useMutation({
    mutationFn: (id: string) => approveBranch(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['pending-branches'] }); qc.invalidateQueries({ queryKey: ['admin-audit'] }); },
  });
  const [rejectingBranch, setRejectingBranch] = useState<PendingBranch | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const rejectBranchMut = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) => rejectBranch(id, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pending-branches'] });
      qc.invalidateQueries({ queryKey: ['admin-audit'] });
      setRejectingBranch(null);
      setRejectReason('');
    },
  });

  const { data: saasPlans = [], isLoading: saasPlansLoading } = useQuery<SaaSPlan[]>({
    queryKey: ['saas-plans'],
    queryFn: () => api.get('/saas/plans', { params: { all: 'true' } }).then((r) => r.data),
    refetchInterval: 30000,
  });
  const { data: subscriptions = [], isLoading: subsLoading } = useQuery<Subscription[]>({
    queryKey: ['saas-subscriptions'],
    queryFn: () => api.get('/saas/subscriptions').then((r) => r.data),
    refetchInterval: 30000,
  });
  const gymList = useListFilter(gyms, { name: 'gyms', text: (g) => `${g.name} ${g.city} ${g.state} ${g.owner?.email ?? ''}`, group: (g) => (g.isApproved ? 'Active' : 'Pending') });
  const feeList = useListFilter(platformFees, { name: 'payments', text: (f) => `${f.member?.user?.username ?? ''} ${f.gym?.name ?? ''}`, group: (f) => f.status });
  const ticketList = useListFilter(tickets, { name: 'tickets', text: (t) => `${t.subject} ${t.user?.username ?? ''} ${t.user?.email ?? ''}`, group: (t) => t.status });
  const messageList = useListFilter(platformMessages, { name: 'messages', text: (m) => `${m.name} ${m.email} ${m.subject ?? ''} ${m.message}`, group: (m) => m.status });
  const subscriptionList = useListFilter(subscriptions, { name: 'subscriptions', text: (s) => `${s.gym.name} ${s.gym.city} ${s.plan.name}`, group: (s) => s.status });
  const logList = useListFilter(logs, { name: 'activity', text: (l) => `${l.action} ${l.details ?? ''} ${l.user?.username ?? ''} ${l.user?.email ?? ''}`, group: (l) => l.entity, groupName: 'type' });
  const [planForm, setPlanForm] = useState(EMPTY_PLAN);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const savePlan = useMutation({
    mutationFn: ({ features, included, ...data }: typeof planForm) => api.request({ method: editingPlanId ? 'put' : 'post', url: editingPlanId ? `/saas/plans/${editingPlanId}` : '/saas/plans', data: {
      ...data,
      description: data.description || null,
      monthlyPrice: Number(data.monthlyPrice) || 0,
      quarterlyPrice: Number(data.quarterlyPrice) || 0,
      halfYearlyPrice: Number(data.halfYearlyPrice) || 0,
      yearlyPrice: Number(data.yearlyPrice) || 0,
      maxGyms: Number(data.maxGyms) || 1,
      maxBranches: Number(data.maxBranches) || 1,
      maxMembers: data.maxMembers ? Number(data.maxMembers) : null,
      maxTrainers: data.maxTrainers ? Number(data.maxTrainers) : null,
      maxStaff: data.maxStaff ? Number(data.maxStaff) : null,
      features: [...features.split(',').map((f) => f.trim()).filter((f) => f && !(f in PLAN_FEATURES)), ...included],
      advancedReports: included.includes('advanced-reports'),
    } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['saas-plans'] }); qc.invalidateQueries({ queryKey: ['admin-audit'] }); setPlanForm(EMPTY_PLAN); setEditingPlanId(null); },
  });
  const togglePlan = useMutation({
    mutationFn: (plan: SaaSPlan) => api.put(`/saas/plans/${plan.id}`, { isActive: !plan.isActive }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['saas-plans'] }); qc.invalidateQueries({ queryKey: ['admin-audit'] }); },
  });
  const [subForm, setSubForm] = useState({ gymId: '', planId: '', startDate: '' });
  const createSubscription = useMutation({
    mutationFn: (data: typeof subForm) => api.post('/saas/subscriptions', { ...data, startDate: data.startDate || undefined }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['saas-subscriptions'] }); qc.invalidateQueries({ queryKey: ['analytics'] }); qc.invalidateQueries({ queryKey: ['admin-audit'] }); setSubForm({ gymId: '', planId: '', startDate: '' }); },
  });
  const extendSub = useMutation({
    mutationFn: ({ id, days }: { id: string; days: number }) => api.post(`/saas/subscriptions/${id}/extend`, { days }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['saas-subscriptions'] }); qc.invalidateQueries({ queryKey: ['admin-audit'] }); },
  });
  // Makes the invoice the first time, then returns the same one.
  const createInvoice = useMutation({
    mutationFn: async (subscriptionId: string) => {
      const { data } = await api.post('/saas/invoices/generate', { subscriptionId });
      await downloadFile(`/saas/invoices/${data.id}/pdf`, `${data.invoiceNumber}.pdf`);
    },
  });
  const updateSubStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.patch(`/saas/subscriptions/${id}`, { status }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['saas-subscriptions'] }); qc.invalidateQueries({ queryKey: ['analytics'] }); qc.invalidateQueries({ queryKey: ['admin-audit'] }); },
  });

  const changePlan = useMutation({
    mutationFn: ({ sub, planId }: { sub: Subscription; planId: string }) => {
      const next = saasPlans.find((p) => p.id === planId);
      const up = (next?.monthlyPrice ?? 0) >= sub.plan.monthlyPrice;
      return api.post(`/saas/${up ? 'upgrade' : 'downgrade'}`, { gymId: sub.gym.id, planId });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['saas-subscriptions'] }); qc.invalidateQueries({ queryKey: ['admin-audit'] }); },
  });
  const [openTicket, setOpenTicket] = useState<string | null>(null);

  const users = usersData ?? [];
  const roleFilter = usersTable.state.filters.role ?? 'ALL';
  const filteredUsers = users.filter((u) => {
    const matchesRole = roleFilter === 'ALL' || u.role === roleFilter;
    const q = usersTable.state.search.trim().toLowerCase();
    const matchesSearch = !q || u.email.toLowerCase().includes(q) || u.username.toLowerCase().includes(q);
    return matchesRole && matchesSearch;
  });

  const roleBadge = (role: string) => {
    const styles: Record<string, string> = {
      SUPER_ADMIN: 'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400',
      GYM_ADMIN: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400',
      MEMBER: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400',
      TRAINER: 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400',
      STAFF: 'bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-400',
    };
    return <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${styles[role] || styles.MEMBER}`}>{role.replace('_', ' ')}</span>;
  };

  const userColumns: Column<User>[] = [
    {
      key: 'username',
      header: 'User',
      sortValue: (u) => u.username.toLowerCase(),
      cell: (u) => (
        <>
          <p className="font-semibold text-[var(--color-deepgray)] dark:text-white">{u.username}</p>
          <p className="text-xs text-gray-500 flex items-center gap-1"><Mail className="w-3 h-3 shrink-0" /> {u.email}</p>
        </>
      ),
    },
    { key: 'role', header: 'Role', sortValue: (u) => u.role, cell: (u) => roleBadge(u.role) },
    {
      key: 'gym',
      header: 'Gym / Membership',
      cell: (u) => (
        <span className="text-gray-500 dark:text-gray-400">
          {u.memberDetails ? (
            <span className="inline-flex flex-wrap items-center gap-1.5">{u.memberDetails.gym?.name} <StatusBadge status={u.memberDetails.status} /></span>
          ) : u.ownedGyms?.length ? (
            u.ownedGyms.map((g) => g.name).join(', ')
          ) : '—'}
        </span>
      ),
    },
    { key: 'phone', header: 'Phone', cell: (u) => <span className="text-gray-500 dark:text-gray-400">{u.phone || '—'}</span> },
    {
      key: 'createdAt',
      header: 'Joined',
      sortValue: (u) => u.createdAt,
      cell: (u) => <span className="text-gray-500 dark:text-gray-400">{new Date(u.createdAt).toLocaleDateString('en-IN')}</span>,
    },
    {
      key: 'account',
      header: 'Account',
      cell: (u) => (
        <div className="flex flex-wrap items-center gap-2">
          {u.role !== 'SUPER_ADMIN' && <StatusBadge status={u.isActive ? 'ACTIVE' : 'SUSPENDED'} />}
          {u.role === 'SUPER_ADMIN' ? (
            <span className="text-xs font-semibold text-gray-400">—</span>
          ) : u.isActive ? (
            <button
              onClick={() => setConfirmAction({
                title: `Suspend ${u.username}?`,
                message: 'They will be logged out and blocked from signing in.',
                confirmLabel: 'Suspend',
                destructive: true,
                onConfirm: () => { setUserActive.mutate({ id: u.id, isActive: false }); setConfirmAction(null); },
              })}
              disabled={setUserActive.isPending}
              className="inline-flex min-h-11 items-center gap-1 text-red-600 hover:text-red-700 font-semibold text-xs hover:underline disabled:opacity-50"
            >
              <XCircle className="w-3.5 h-3.5" /> Suspend
            </button>
          ) : (
            <button
              onClick={() => setUserActive.mutate({ id: u.id, isActive: true })}
              disabled={setUserActive.isPending}
              className="inline-flex min-h-11 items-center gap-1 text-green-600 hover:text-green-700 font-semibold text-xs hover:underline disabled:opacity-50"
            >
              <CheckCircle className="w-3.5 h-3.5" /> Activate
            </button>
          )}
        </div>
      ),
    },
    {
      key: 'delete',
      header: 'Delete',
      cell: (u) => u.role !== 'SUPER_ADMIN' && (
        u.ownedGyms?.length ? (
          <span className="text-xs text-gray-400" title="This user owns a gym — delete the gym instead, which handles the owner account correctly.">
            Delete via gym
          </span>
        ) : (
          <button
            onClick={() => setConfirmAction({
              title: `Delete ${u.username}?`,
              message: "This permanently removes the account and all their data. This can't be undone.",
              confirmLabel: 'Delete',
              destructive: true,
              onConfirm: () => { deleteUser.mutate(u.id); setConfirmAction(null); },
            })}
            disabled={deleteUser.isPending}
            aria-label={`Delete ${u.username}`}
            className="inline-flex min-h-11 items-center gap-1 text-red-600 hover:text-red-700 font-semibold text-xs hover:underline disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete
          </button>
        )
      ),
    },
  ];

  if (!activeTab) return <Navigate to="/admin" replace />;

  return (
    <>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        {activeTab === 'account' && <AccountSettings />}

        {/* ANALYTICS */}
        {activeTab === 'analytics' && (
          <div className="space-y-8">
            <PageHeader
              title="Platform overview"
              description={new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              actions={<Link to="/admin/approvals" className="btn-primary min-h-11">Review approvals</Link>}
            />
            <div className="grid grid-cols-2 gap-3 stagger sm:gap-4 lg:grid-cols-4">
              {([
                ['Gyms', overview?.gyms, Building2, '/admin/gyms', 'primary'],
                ['Members', overview?.members, Users, '/admin/users', 'plain'],
                ['Trainers', overview?.trainers, Dumbbell, '/admin/users', 'plain'],
                ['Gym owners', overview?.owners, UserCog, '/admin/users', 'plain'],
              ] as const).map(([label, count, icon, to, tone]) => (
                <StatTile key={label} label={label} value={count ? count.total : '—'} hint={count ? deltaNote(count) : 'Loading…'} icon={icon} to={to} tone={tone} />
              ))}
            </div>

            <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--color-border)]">
                <h3 className="font-bold text-[var(--color-deepgray)] dark:text-white">Recent activity</h3>
                <button onClick={() => navigate('/admin/audit')} className="text-sm font-semibold text-[var(--color-primary)] hover:underline">Full log</button>
              </div>
              {logsLoading ? (
                <div className="h-24 animate-pulse bg-gray-100 dark:bg-white/5" />
              ) : logs.length === 0 ? (
                <PanelEmpty icon={<Clock className="h-8 w-8" />} title="No activity yet" hint="Approvals, suspensions and other admin actions will be listed here as they happen." />
              ) : (
                <ul className="divide-y divide-[var(--color-border)]">
                  {logs.slice(0, 8).map((l) => (
                    <li key={l.id} className="flex flex-wrap items-baseline justify-between gap-2 px-6 py-3 text-sm">
                      <p className="min-w-0 dark:text-white">
                        <span className="font-semibold">{l.user?.username ?? 'System'}</span>{' '}
                        <span className="text-gray-500">{l.action.toLowerCase().replace(/_/g, ' ')}</span>
                      </p>
                      <time className="text-xs text-gray-400" dateTime={l.createdAt}>{new Date(l.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {analyticsLoading ? (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4" aria-busy="true" aria-live="polite">
                {[...Array(12)].map((_, i) => <div key={i} className="h-28 bg-gray-100 dark:bg-white/5 rounded-lg animate-pulse" />)}
              </div>
            ) : (
              <>
                {/* Top Row - Core SaaS Metrics */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 stagger">
                  <StatCard 
                    label="Monthly Recurring Revenue" 
                    value={`₹${(analytics?.mrr ?? 0).toLocaleString('en-IN')}`} 
                    sub="MRR" 
                    color="text-[var(--color-primary)]" 
                  />
                  <StatCard 
                    label="Annual Recurring Revenue" 
                    value={`₹${(analytics?.arr ?? 0).toLocaleString('en-IN')}`} 
                    sub="ARR" 
                    color="text-emerald-600" 
                  />
                  <StatCard 
                    label="Churn Rate" 
                    value={`${analytics?.churnRate ?? 0}%`} 
                    sub={`${analytics?.churnedCount ?? 0} churned this month`} 
                    color={((analytics?.churnRate ?? 0) > 5 ? 'text-red-500' : 'text-green-600')} 
                  />
                  <StatCard
                    label="Customer Lifetime Value"
                    value={analytics?.cltv == null ? 'N/A' : `₹${analytics.cltv.toLocaleString('en-IN')}`}
                    sub={analytics?.cltv == null ? 'CLTV, no churn yet' : 'CLTV'}
                    color="text-blue-500"
                  />
                </div>

                {/* Second Row - Growth Metrics */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 stagger">
                  <StatCard 
                    label="ARPU" 
                    value={`₹${(analytics?.arpu ?? 0).toLocaleString('en-IN')}`} 
                    sub="Avg Revenue Per Gym" 
                    color="text-purple-500" 
                  />
                  <StatCard 
                    label="New Subscriptions" 
                    value={analytics?.newSubscriptionsThisMonth ?? 0} 
                    sub="This Month" 
                    color="text-[var(--color-primary)]" 
                  />
                  <StatCard 
                    label="Trial Conversion" 
                    value={`${analytics?.trialConversionRate ?? 0}%`} 
                    sub="Trial → Paid" 
                    color="text-amber-500" 
                  />
                  <StatCard 
                    label="Failed Payments" 
                    value={analytics?.failedPayments ?? 0} 
                    sub="This Month" 
                    color="text-red-500" 
                  />
                </div>

                {/* Revenue Trend Chart */}
                <Panel title="Subscription Revenue Trend (Last 6 Months)">
                  <div className="h-80">
                    <LineChart
                      series={[
                        { name: 'Subscription Revenue', data: (analytics?.monthlyRevenueTrend ?? []).map(d => ({ label: d.month, value: d.total })) },
                      ]}
                      config={{ height: 320, showArea: true }}
                    />
                  </div>
                </Panel>

                {/* Revenue by Plan & Gym Status */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <Panel title="Revenue by Plan (MRR)">
                    {Object.entries(analytics?.revenueByPlan || {}).length === 0 ? (
                      <EmptyState text="No active subscriptions yet." />
                    ) : (
                      <div className="space-y-4">
                        {Object.entries(analytics?.revenueByPlan || {}).map(([plan, revenue]) => (
                          <div key={plan} className="flex items-center justify-between p-4 bg-gray-50 dark:bg-white/5 rounded-lg">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-lg bg-[var(--color-primary)]/10 text-[var(--color-primary)] flex items-center justify-center">
                                <DollarSign className="w-5 h-5" />
                              </div>
                              <span className="font-semibold dark:text-white">{plan}</span>
                            </div>
                            <span className="font-bold text-[var(--color-primary)]">₹{revenue.toLocaleString('en-IN')}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </Panel>

                  <Panel title="Gym Status Distribution">
                    <div className="space-y-4">
                      {Object.entries(analytics?.gymsByStatus || {}).map(([status, count]) => {
                        const colors: Record<string, string> = {
                          active: 'text-green-600',
                          pending: 'text-amber-500',
                          trial: 'text-blue-500',
                          past_due: 'text-orange-500',
                          expired: 'text-red-500',
                        };
                        const labels: Record<string, string> = {
                          active: 'Active',
                          pending: 'Pending Approval',
                          trial: 'On Trial',
                          past_due: 'Past Due',
                          expired: 'Expired/Cancelled',
                        };
                        return (
                          <div key={status} className="flex items-center justify-between p-4 bg-gray-50 dark:bg-white/5 rounded-lg">
                            <div className="flex items-center gap-3">
                              <div className={`w-10 h-10 rounded-lg ${colors[status]}10 ${colors[status]} flex items-center justify-center`}>
                                <Building2 className="w-5 h-5" />
                              </div>
                              <span className="font-semibold dark:text-white">{labels[status] || status}</span>
                            </div>
                            <span className={`font-bold ${colors[status]}`}>{count}</span>
                          </div>
                        );
                      })}
                    </div>
                  </Panel>
                </div>

                {/* Top Performing Gyms */}
                <Panel title="Top Gyms by Member Count">
                  {(analytics?.topGyms?.length ?? 0) === 0 ? (
                    <EmptyState text="No gyms with members yet." />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="table-stack w-full text-sm">
                        <thead className="bg-gray-50 dark:bg-white/5">
                          <tr>
                            {['Gym', 'Location', 'Members', 'Plan', 'Subscription'].map((h) => (
                              <th scope="col" key={h} className="text-left px-6 py-3 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                          {analytics?.topGyms?.map((gym) => (
                            <tr key={gym.id} className="hover:bg-gray-50 dark:hover:bg-white/5">
                              <td data-label="Gym" className="px-6 py-4 font-semibold text-[var(--color-deepgray)] dark:text-white max-w-50 truncate">{gym.name}</td>
                              <td data-label="Location" className="px-6 py-4 text-gray-500 dark:text-gray-400 max-w-40 truncate">{gym.city}</td>
                              <td data-label="Members" className="px-6 py-4 font-bold dark:text-white">{gym.memberCount}</td>
                              <td data-label="Plan" className="px-6 py-4 text-gray-500 dark:text-gray-400">{gym.plan}</td>
                              <td data-label="Subscription" className="px-6 py-4">
                                <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                                  gym.subscriptionStatus === 'ACTIVE' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' :
                                  gym.subscriptionStatus === 'TRIAL' ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400' :
                                  gym.subscriptionStatus === 'PAST_DUE' ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400' :
                                  'bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-400'
                                }`}>
                                  {gym.subscriptionStatus}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Panel>

                {/* Recently Registered Gyms */}
                <Panel title="Recently Registered Gyms">
                  {gymsLoading ? <div className="p-8 text-center text-gray-400">Loading…</div> : gyms.length === 0 ? (
                    <EmptyState text="No gyms registered yet." />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="table-stack w-full text-sm">
                        <thead className="bg-gray-50 dark:bg-white/5">
                          <tr>
                            {['Gym Name', 'Location', 'Owner', 'Registered', 'Status'].map((h) => (
                              <th scope="col" key={h} className="text-left px-6 py-3 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                          {gyms.slice(0, 5).map((gym) => (
                            <tr key={gym.id}>
                              <td data-label="Gym Name" className="px-6 py-4 font-semibold text-[var(--color-deepgray)] dark:text-white">{gym.name}</td>
                              <td data-label="Location" className="px-6 py-4 text-gray-500 dark:text-gray-400">{gym.city}, {gym.state}</td>
                              <td data-label="Owner" className="px-6 py-4 text-gray-500 dark:text-gray-400">{gym.owner?.email}</td>
                              <td data-label="Registered" className="px-6 py-4 text-gray-500 dark:text-gray-400">{new Date(gym.createdAt).toLocaleDateString('en-IN')}</td>
                              <td data-label="Status" className="px-6 py-4">
                                {gym.isApproved ? (
                                  <span className="inline-flex items-center gap-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 text-xs font-bold px-2.5 py-1 rounded-full"><CheckCircle className="w-3 h-3" /> Active</span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 text-xs font-bold px-2.5 py-1 rounded-full"><Clock className="w-3 h-3" /> Pending</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Panel>
              </>
            )}
          </div>
        )}

        {/* GYMS */}
        {activeTab === 'gyms' && (
          <Panel
            title={`Registered Gym Partners (${gyms.length})`}
            action={<ExportButtons path="/exports/gyms" name="gyms" />}
          >
            {gymsLoading ? <div className="p-8 text-center text-gray-400">Loading…</div> : gyms.length === 0 ? (
              <EmptyState text="No gyms registered yet." />
            ) : (
              <div className="overflow-x-auto">
                <div className="px-6 py-3">{gymList.controls}</div>
                {gymList.noMatch}
                <table className="table-stack w-full text-sm">
                  <thead className="bg-gray-50 dark:bg-white/5">
                    <tr>
                      {['Gym Name', 'Location', 'Owner', 'Registered', 'Status', 'Action'].map((h) => (
                        <th scope="col" key={h} className="text-left px-6 py-3 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                    {gymList.rows.map((gym) => (
                      <tr key={gym.id} className="hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">
                        <td data-label="Gym Name" className="px-6 py-4 font-semibold text-[var(--color-deepgray)] dark:text-white">{gym.name}</td>
                        <td data-label="Location" className="px-6 py-4 text-gray-500 dark:text-gray-400">{gym.city}, {gym.state}</td>
                        <td data-label="Owner" className="px-6 py-4 text-gray-500 dark:text-gray-400">{gym.owner?.email}</td>
                        <td data-label="Registered" className="px-6 py-4 text-gray-500 dark:text-gray-400">{new Date(gym.createdAt).toLocaleDateString('en-IN')}</td>
                        <td data-label="Status" className="px-6 py-4">
                          {gym.isApproved ? (
                            <span className="inline-flex items-center gap-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 text-xs font-bold px-2.5 py-1 rounded-full"><CheckCircle className="w-3 h-3" /> Active</span>
                          ) : (
                            <span className="inline-flex items-center gap-1 bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 text-xs font-bold px-2.5 py-1 rounded-full"><Clock className="w-3 h-3" /> Pending</span>
                          )}
                        </td>
                        <td data-label="Action" className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <button onClick={() => openGymEditor(gym)} className="inline-flex items-center gap-1 text-gray-500 hover:text-[var(--color-primary)] font-semibold text-sm"><Pencil className="w-3.5 h-3.5" /> Edit</button>
                            {!gym.isApproved ? (
                              <button
                                onClick={() => setConfirmAction({
                                  title: `Approve "${gym.name}"?`,
                                  message: 'The gym owner will be notified and gain full access to the platform.',
                                  confirmLabel: 'Approve',
                                  destructive: false,
                                  onConfirm: () => { approve.mutate(gym.id); setConfirmAction(null); },
                                })}
                                disabled={approve.isPending}
                                className="text-green-600 hover:text-green-700 font-semibold text-sm hover:underline disabled:opacity-50"
                              >
                                Approve
                              </button>
                            ) : (
                              <button
                                onClick={() => setConfirmAction({
                                  title: `Suspend "${gym.name}"?`,
                                  message: 'The gym will lose access to the platform until reactivated.',
                                  confirmLabel: 'Suspend',
                                  destructive: true,
                                  onConfirm: () => { suspend.mutate(gym.id); setConfirmAction(null); },
                                })}
                                disabled={suspend.isPending}
                                className="text-red-600 hover:text-red-700 font-semibold text-sm hover:underline disabled:opacity-50"
                              >
                                Suspend
                              </button>
                            )}
                            <button onClick={() => { setDeletingGym(gym); setDeleteConfirmText(''); }} className="inline-flex items-center gap-1 text-gray-400 hover:text-red-600 font-semibold text-sm"><Trash2 className="w-3.5 h-3.5" /> Delete</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        )}

        {/* GYM EDITOR */}
        {editingGymId && (
          <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6 mt-6">
            <h3 className="font-bold text-lg text-[var(--color-deepgray)] dark:text-white mb-4">Edit Gym Details</h3>
            <form
              className="grid sm:grid-cols-2 gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                updateGymProfile.mutate({ id: editingGymId, data: gymForm });
              }}
            >
              <label className="block text-sm">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Name</span>
                <input name="gymName" autoComplete="off" className="input-field mt-1" value={gymForm.name} onChange={(e) => setGymForm({ ...gymForm, name: e.target.value })} />
              </label>
              <label className="block text-sm">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">GST Number</span>
                <input name="gymGstNumber" autoComplete="off" className="input-field mt-1" value={gymForm.gstNumber} onChange={(e) => setGymForm({ ...gymForm, gstNumber: e.target.value })} />
              </label>
              <label className="block text-sm sm:col-span-2">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Address</span>
                <input name="gymAddress" autoComplete="off" className="input-field mt-1" value={gymForm.address} onChange={(e) => setGymForm({ ...gymForm, address: e.target.value })} />
              </label>
              <label className="block text-sm">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">City</span>
                <input name="gymCity" autoComplete="off" className="input-field mt-1" value={gymForm.city} onChange={(e) => setGymForm({ ...gymForm, city: e.target.value })} />
              </label>
              <label className="block text-sm">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">State</span>
                <input name="gymState" autoComplete="off" className="input-field mt-1" value={gymForm.state} onChange={(e) => setGymForm({ ...gymForm, state: e.target.value })} />
              </label>
              <label className="block text-sm">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Logo URL</span>
                <input name="gymLogoUrl" autoComplete="off" className="input-field mt-1" value={gymForm.logoUrl} onChange={(e) => setGymForm({ ...gymForm, logoUrl: e.target.value })} />
              </label>
              <label className="block text-sm">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Image URL</span>
                <input name="gymImageUrl" autoComplete="off" className="input-field mt-1" value={gymForm.imageUrl} onChange={(e) => setGymForm({ ...gymForm, imageUrl: e.target.value })} />
              </label>
              <div className="sm:col-span-2 flex items-center gap-3">
                <button type="submit" className="btn-primary px-5" disabled={updateGymProfile.isPending}>
                  <CheckCircle className="w-4 h-4" /> {updateGymProfile.isPending ? 'Saving…' : 'Save Changes'}
                </button>
                <button type="button" onClick={() => setEditingGymId(null)} className="btn-outline px-5">Cancel</button>
              </div>
            </form>
          </div>
        )}

        {/* DELETE GYM CONFIRMATION */}
        {deletingGym && (
          <div className="bg-[var(--color-surface)] rounded-lg border-2 border-red-200 dark:border-red-900/40 p-6 mt-6">
            <div className="flex items-start gap-3 mb-4">
              <div className="w-10 h-10 rounded-lg bg-red-100 dark:bg-red-900/30 text-red-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-lg text-[var(--color-deepgray)] dark:text-white">Permanently delete "{deletingGym.name}"?</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  This deletes the gym and every record tied to it — members, trainers, staff, fees, bookings, subscriptions, classes and more. This cannot be undone.
                </p>
              </div>
            </div>
            <label className="block text-sm mb-4">
              <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Type the gym name to confirm</span>
              <input
                className="input-field mt-1"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder={deletingGym.name}
                autoFocus
              />
            </label>
            {deleteGym.isError && <p className="text-red-500 text-sm mb-4">Failed to delete gym. Please try again.</p>}
            <div className="flex items-center gap-3">
              <button
                onClick={() => deleteGym.mutate(deletingGym.id)}
                disabled={deleteConfirmText !== deletingGym.name || deleteGym.isPending}
                className="inline-flex items-center gap-2 bg-red-600 text-white text-sm font-bold px-5 py-2.5 rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Trash2 className="w-4 h-4" /> {deleteGym.isPending ? 'Deleting…' : 'Delete Permanently'}
              </button>
              <button type="button" onClick={() => { setDeletingGym(null); setDeleteConfirmText(''); }} className="btn-outline px-5">Cancel</button>
            </div>
          </div>
        )}

        {/* BRANCH APPROVALS */}
        {activeTab === 'branches' && (
          <div className="space-y-6">
          <ChangeRequestsPanel />
          <Panel title={`Pending Branch Requests (${pendingBranches.length})`}>
            {pendingBranchesLoading ? <div className="p-8 text-center text-gray-400">Loading…</div> : pendingBranches.length === 0 ? (
              <EmptyState text="No branch requests waiting for review." />
            ) : (
              <div className="divide-y divide-gray-100 dark:divide-white/5">
                {pendingBranches.map((b) => (
                  <div key={b.id} className="px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                      <p className="font-bold text-[var(--color-deepgray)] dark:text-white">{b.name}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{b.address} · {b.city}, {b.state}{b.phone ? ` · +91 ${b.phone}` : ''}</p>
                      <p className="text-xs text-gray-400 mt-1">
                        Requested by <span className="font-semibold">{b.gym.owner.username}</span> ({b.gym.owner.email}) for <span className="font-semibold">{b.gym.name}</span>, {b.gym.city}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        onClick={() => approveBranchMut.mutate(b.id)}
                        disabled={approveBranchMut.isPending}
                        className="inline-flex items-center gap-1 text-green-600 hover:text-green-700 font-semibold text-sm hover:underline disabled:opacity-50"
                      >
                        <CheckCircle className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        onClick={() => { setRejectingBranch(b); setRejectReason(''); }}
                        className="inline-flex items-center gap-1 text-red-600 hover:text-red-700 font-semibold text-sm hover:underline"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {approveBranchMut.isError && (
              <p className="px-6 pb-4 text-sm text-red-600">{(approveBranchMut.error as any)?.response?.data?.error || 'Failed to approve branch.'}</p>
            )}
          </Panel>
          </div>
        )}

        {activeTab === 'bookings' && (
          <Panel title="Bookings">
            <div className="p-6"><BookingsPanel /></div>
          </Panel>
        )}

        {activeTab === 'maintenance' && <MaintenancePanel />}
        {activeTab === 'site-health' && <SiteHealth />}
        {activeTab === 'system' && <SystemStatus />}
        {activeTab === 'finance' && <FinancePanel />}

        {/* REJECT BRANCH */}
        {rejectingBranch && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto" onClick={() => setRejectingBranch(null)}>
            <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6 w-full max-w-md max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <h3 className="font-bold text-lg text-[var(--color-deepgray)] dark:text-white mb-1">Reject "{rejectingBranch.name}"?</h3>
              <p className="text-sm text-gray-500 mb-4">The gym owner will see this reason on their dashboard.</p>
              <label className="block text-sm mb-4">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Reason (optional)</span>
                <textarea className="input-field mt-1" rows={3} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="e.g. Address could not be verified" />
              </label>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => rejectBranchMut.mutate({ id: rejectingBranch.id, reason: rejectReason || undefined })}
                  disabled={rejectBranchMut.isPending}
                  className="inline-flex items-center gap-2 bg-red-600 text-white text-sm font-bold px-5 py-2.5 rounded-lg hover:bg-red-700 disabled:opacity-50"
                >
                  <XCircle className="w-4 h-4" /> {rejectBranchMut.isPending ? 'Rejecting…' : 'Reject Branch'}
                </button>
                <button type="button" onClick={() => setRejectingBranch(null)} className="btn-outline px-5">Cancel</button>
              </div>
            </div>
          </div>
        )}

        {/* PAYMENTS */}
        {activeTab === 'payments' && (
          <Panel
            title={`Payments Ledger (${platformFees.length})`}
            action={<span className="text-xs font-semibold text-gray-500">All fees across all gyms</span>}
          >
            {feesLoading ? <div className="p-8 text-center text-gray-400">Loading…</div> : platformFees.length === 0 ? (
              <EmptyState text="No fee records yet." />
            ) : (
              <div className="overflow-x-auto">
                <div className="px-6 py-3">{feeList.controls}</div>
                {feeList.noMatch}
                <table className="table-stack w-full text-sm">
                  <thead className="bg-gray-50 dark:bg-white/5">
                    <tr>
                      {['Member', 'Gym', 'Amount', 'Due', 'Status', 'Receipt'].map((h) => (
                        <th scope="col" key={h} className="text-left px-6 py-3 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                    {feeList.rows.map((fee) => (
                      <tr key={fee.id} className="hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">
                        <td data-label="Member" className="px-6 py-4 font-semibold text-[var(--color-deepgray)] dark:text-white">{fee.member?.user?.username || '—'}</td>
                        <td data-label="Gym" className="px-6 py-4 text-gray-500 dark:text-gray-400">{fee.gym?.name || '—'}</td>
                        <td data-label="Amount" className="px-6 py-4 font-semibold dark:text-white">₹{fee.amount.toLocaleString('en-IN')}</td>
                        <td data-label="Due" className="px-6 py-4 text-gray-500 dark:text-gray-400">{new Date(fee.dueDate).toLocaleDateString('en-IN')}</td>
                        <td data-label="Status" className="px-6 py-4">
                          <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${fee.status === 'PAID' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' : fee.status === 'OVERDUE' ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400' : 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400'}`}>{fee.status}</span>
                        </td>
                        <td data-label="Receipt" className="px-6 py-4">
                          <button
                            onClick={() => downloadFile(`/fees/${fee.id}/receipt`, `receipt-${fee.id.slice(0, 8)}.pdf`)}
                            disabled={fee.status !== 'PAID'}
                            className="inline-flex items-center gap-1 text-[var(--color-primary)] hover:underline font-semibold text-sm disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <FileText className="w-3.5 h-3.5" /> {fee.status === 'PAID' ? 'Download' : '—'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        )}

        {/* USERS */}
        {activeTab === 'users' && (
          <Panel title={`Platform Users (${filteredUsers.length})`}>
            <DataTable
              label="Platform users"
              columns={userColumns}
              rows={usersData ? filteredUsers : undefined}
              rowKey={(u) => u.id}
              state={usersTable.state}
              onChange={usersTable.update}
              loading={usersLoading}
              error={usersError}
              onRetry={() => refetchUsers()}
              searchPlaceholder="Search users…"
              filters={
                <select
                  value={roleFilter}
                  onChange={(e) => usersTable.update({ filters: e.target.value === 'ALL' ? {} : { role: e.target.value } })}
                  aria-label="Filter by role"
                  className="input-field min-h-11 sm:w-44"
                >
                  {ROLES.map((r) => <option key={r} value={r}>{r === 'ALL' ? 'All roles' : r.replace('_', ' ')}</option>)}
                </select>
              }
              actions={<ExportButtons path="/exports/users" name="users" query={roleFilter === 'ALL' ? '' : `role=${roleFilter}`} />}
              emptyTitle="No users yet."
            />
          </Panel>
        )}

        {/* CMS */}
        {activeTab === 'cms' && (
          <div className="space-y-8">
            <Panel title="FAQs" action={<span className="text-xs font-semibold text-gray-400">{faqs.length} items · shown on Help page</span>}>
              <div className="p-6 border-b border-[var(--color-border)] bg-gray-50/60 dark:bg-white/[0.03]">
                <form
                  className="grid md:grid-cols-[1fr_1.4fr_0.6fr_auto] gap-3 items-start"
                  onSubmit={(e) => { e.preventDefault(); createFaq.mutate(faqForm); }}
                >
                  <input className="input-field" aria-label="FAQ question" placeholder="Question" value={faqForm.question} onChange={(e) => setFaqForm({ ...faqForm, question: e.target.value })} required />
                  <input className="input-field" aria-label="FAQ answer" placeholder="Answer" value={faqForm.answer} onChange={(e) => setFaqForm({ ...faqForm, answer: e.target.value })} required />
                  <input className="input-field" aria-label="FAQ category" placeholder="Category" value={faqForm.category} onChange={(e) => setFaqForm({ ...faqForm, category: e.target.value })} />
                  <button type="submit" className="btn-primary justify-center" disabled={createFaq.isPending}><Plus className="w-4 h-4" /> Add</button>
                </form>
              </div>
              {faqsLoading ? <div className="p-8 text-center text-gray-400">Loading…</div> : faqs.length === 0 ? (
                <EmptyState text="No FAQs yet. Add your first one above." />
              ) : (
                <div className="divide-y divide-gray-100 dark:divide-white/5">
                  {faqs.map((faq) => (
                    <div key={faq.id} className="px-6 py-4 flex items-start justify-between gap-4">
                      {editingFaq?.id === faq.id ? (
                        <div className="flex-1 grid md:grid-cols-[1fr_1.4fr_0.6fr_auto] gap-3 items-start">
                          <input className="input-field text-sm" aria-label="FAQ question" defaultValue={faq.question} onChange={(e) => setEditingFaq({ ...editingFaq, question: e.target.value })} />
                          <input className="input-field text-sm" aria-label="FAQ answer" defaultValue={faq.answer} onChange={(e) => setEditingFaq({ ...editingFaq, answer: e.target.value })} />
                          <input className="input-field text-sm" aria-label="FAQ category" placeholder="Category" defaultValue={faq.category ?? ''} onChange={(e) => setEditingFaq({ ...editingFaq, category: e.target.value })} />
                          <div className="flex gap-2">
                            <button onClick={() => updateFaq.mutate(editingFaq)} className="btn-primary text-sm px-4 py-2">Save</button>
                            <button onClick={() => setEditingFaq(null)} className="btn-outline text-sm px-4 py-2">Cancel</button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-semibold text-[var(--color-deepgray)] dark:text-white">{faq.question}</p>
                              {faq.category && (
                                <span className="inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full bg-[var(--color-primary)]/10 text-[var(--color-primary)]"><Tag className="w-3 h-3" /> {faq.category}</span>
                              )}
                            </div>
                            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{faq.answer}</p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={() => updateFaq.mutate({ ...faq, isActive: !faq.isActive })}
                              className={`text-xs font-bold px-2.5 py-1 rounded-full ${faq.isActive ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' : 'bg-gray-100 dark:bg-white/10 text-gray-500'}`}
                            >
                              {faq.isActive ? 'Active' : 'Hidden'}
                            </button>
                            <button onClick={() => setEditingFaq(faq)} aria-label={`Edit FAQ: ${faq.question}`} className="p-2 rounded-lg text-gray-500 hover:text-[var(--color-primary)] hover:bg-[var(--color-primary)]/10 transition-colors"><Pencil className="w-4 h-4" /></button>
                            <button
                              onClick={() => setConfirmAction({
                                title: 'Delete this FAQ?',
                                message: `"${faq.question}" will be removed from the Help page. This cannot be undone.`,
                                confirmLabel: 'Delete',
                                destructive: true,
                                onConfirm: () => { deleteFaq.mutate(faq.id); setConfirmAction(null); },
                              })}
                              aria-label={`Delete FAQ: ${faq.question}`}
                              className="p-2 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Panel>

            <Panel title="Testimonials" action={<span className="text-xs font-semibold text-gray-400">{testimonials.length} items</span>}>
              <div className="p-6 border-b border-[var(--color-border)] bg-gray-50/60 dark:bg-white/[0.03]">
                <form
                  className="grid md:grid-cols-2 gap-3"
                  onSubmit={(e) => { e.preventDefault(); createTesti.mutate(testiForm); }}
                >
                  <input className="input-field" aria-label="Testimonial name" placeholder="Name" value={testiForm.name} onChange={(e) => setTestiForm({ ...testiForm, name: e.target.value })} required />
                  <input className="input-field" aria-label="Testimonial role" placeholder="Role (e.g. Gym Owner, Pro Trainer)" value={testiForm.role} onChange={(e) => setTestiForm({ ...testiForm, role: e.target.value })} required />
                  <textarea className="input-field md:col-span-2" rows={2} aria-label="Testimonial content" placeholder="Testimonial content" value={testiForm.content} onChange={(e) => setTestiForm({ ...testiForm, content: e.target.value })} required />
                  <input className="input-field" aria-label="Testimonial gym name" placeholder="Gym name" value={testiForm.gymName} onChange={(e) => setTestiForm({ ...testiForm, gymName: e.target.value })} />
                  <label className="flex items-center gap-2 text-sm font-semibold text-gray-600 dark:text-gray-300">
                    <input type="checkbox" checked={testiForm.featured} onChange={(e) => setTestiForm({ ...testiForm, featured: e.target.checked })} />
                    Featured
                  </label>
                  <div className="flex items-center gap-4 md:col-span-2">
                    <label className="text-sm font-semibold text-gray-600 dark:text-gray-300">Rating:</label>
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5].map((r) => (
                        <button key={r} type="button" onClick={() => setTestiForm({ ...testiForm, rating: r })} aria-label={`${r} stars`}>
                          <Star className={`w-5 h-5 ${r <= testiForm.rating ? 'fill-amber-400 text-amber-400' : 'text-gray-300 dark:text-gray-600'}`} />
                        </button>
                      ))}
                    </div>
                    <button type="submit" className="btn-primary justify-center ml-auto" disabled={createTesti.isPending}><Plus className="w-4 h-4" /> Add</button>
                  </div>
                </form>
              </div>
              {testisLoading ? <div className="p-8 text-center text-gray-400">Loading…</div> : testimonials.length === 0 ? (
                <EmptyState text="No testimonials yet." />
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 p-6">
                  {testimonials.map((t) => (
                    <div key={t.id} className="rounded-lg border border-[var(--color-border)] p-4 bg-gray-50/50 dark:bg-white/[0.03]">
                      {editingTesti?.id === t.id ? (
                        <div className="space-y-2">
                          <input className="input-field text-sm" aria-label="Testimonial name" defaultValue={t.name} onChange={(e) => setEditingTesti({ ...editingTesti, name: e.target.value })} />
                          <input className="input-field text-sm" aria-label="Testimonial role" defaultValue={t.role} onChange={(e) => setEditingTesti({ ...editingTesti, role: e.target.value })} />
                          <textarea className="input-field text-sm" rows={2} aria-label="Testimonial content" defaultValue={t.content} onChange={(e) => setEditingTesti({ ...editingTesti, content: e.target.value })} />
                          <input className="input-field text-sm" aria-label="Testimonial gym name" placeholder="Gym name" defaultValue={t.gymName ?? ''} onChange={(e) => setEditingTesti({ ...editingTesti, gymName: e.target.value })} />
                          <label className="flex items-center gap-2 text-sm font-semibold text-gray-600 dark:text-gray-300">
                            <input type="checkbox" checked={editingTesti.featured} onChange={(e) => setEditingTesti({ ...editingTesti, featured: e.target.checked })} />
                            Featured
                          </label>
                          <div className="flex gap-2">
                            <button onClick={() => updateTesti.mutate(editingTesti)} className="btn-primary text-sm px-4 py-2">Save</button>
                            <button onClick={() => setEditingTesti(null)} className="btn-outline text-sm px-4 py-2">Cancel</button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex gap-1">
                              {[...Array(t.rating)].map((_, i) => <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />)}
                            </div>
                            {t.featured && (
                              <span className="inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400"><Pin className="w-3 h-3" /> Featured</span>
                            )}
                          </div>
                          <p className="text-sm text-gray-700 dark:text-gray-300 italic">"{t.content}"</p>
                          <div className="mt-3 flex items-center justify-between">
                            <p className="text-sm font-bold text-[var(--color-deepgray)] dark:text-white">{t.name} <span className="font-medium text-xs text-gray-500">· {t.role}{t.gymName ? ` · ${t.gymName}` : ''}</span></p>
                            <div className="flex items-center gap-1">
                              <button onClick={() => updateTesti.mutate({ ...t, isActive: !t.isActive })} className={`text-xs font-bold px-2 py-1 rounded-full ${t.isActive ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' : 'bg-gray-100 dark:bg-white/10 text-gray-500'}`}>{t.isActive ? 'Active' : 'Hidden'}</button>
                              <button onClick={() => setEditingTesti(t)} aria-label={`Edit testimonial by ${t.name}`} className="p-1.5 rounded-lg text-gray-500 hover:text-[var(--color-primary)]"><Pencil className="w-3.5 h-3.5" /></button>
                              <button
                                onClick={() => setConfirmAction({
                                  title: 'Delete this testimonial?',
                                  message: `The testimonial from "${t.name}" will be permanently removed. This cannot be undone.`,
                                  confirmLabel: 'Delete',
                                  destructive: true,
                                  onConfirm: () => { deleteTesti.mutate(t.id); setConfirmAction(null); },
                                })}
                                aria-label={`Delete testimonial by ${t.name}`}
                                className="p-1.5 rounded-lg text-gray-500 hover:text-red-600"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Panel>

            <Panel title="Site Content" action={<span className="text-xs font-semibold text-gray-400">{siteContent.length} entries</span>}>
              <div className="p-6 border-b border-[var(--color-border)] bg-gray-50/60 dark:bg-white/[0.03]">
                <form
                  className="grid md:grid-cols-[0.8fr_1.6fr_auto] gap-3 items-start"
                  onSubmit={(e) => { e.preventDefault(); createSiteContent.mutate(siteContentForm); }}
                >
                  <select className="input-field" aria-label="What to change" value={siteContentForm.key} onChange={(e) => setSiteContentForm({ ...siteContentForm, key: e.target.value })} required>
                    <option value="">What to change…</option>
                    {Object.entries(SITE_CONTENT_KEYS).filter(([key]) => !siteContent.some((c) => c.key === key)).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
                  </select>
                  <textarea className="input-field" rows={1} aria-label="Site content value" placeholder="Value" value={siteContentForm.value} onChange={(e) => setSiteContentForm({ ...siteContentForm, value: e.target.value })} required />
                  <button type="submit" className="btn-primary justify-center" disabled={createSiteContent.isPending}><Plus className="w-4 h-4" /> Add</button>
                </form>
              </div>
              {siteContentLoading ? <div className="p-8 text-center text-gray-400">Loading…</div> : siteContent.length === 0 ? (
                <EmptyState text="Nothing changed yet. The pages show their own text until you add something." />
              ) : (
                <div className="divide-y divide-gray-100 dark:divide-white/5">
                  {siteContent.map((c) => (
                    <div key={c.id} className="px-6 py-4 flex items-start justify-between gap-4">
                      {editingSiteContent?.id === c.id ? (
                        <div className="flex-1 grid md:grid-cols-[1fr_auto] gap-3 items-start">
                          <textarea className="input-field text-sm" rows={1} aria-label="Site content value" defaultValue={c.value} onChange={(e) => setEditingSiteContent({ ...editingSiteContent, value: e.target.value })} />
                          <div className="flex gap-2">
                            <button onClick={() => updateSiteContent.mutate(editingSiteContent)} className="btn-primary text-sm px-4 py-2">Save</button>
                            <button onClick={() => setEditingSiteContent(null)} className="btn-outline text-sm px-4 py-2">Cancel</button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-sm font-semibold text-[var(--color-deepgray)] dark:text-white">{SITE_CONTENT_KEYS[c.key as SiteContentKey] ?? `${c.key} (not used on the site)`}</p>
                              {c.section && (
                                <span className="inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full bg-[var(--color-primary)]/10 text-[var(--color-primary)]"><FileCode className="w-3 h-3" /> {c.section}</span>
                              )}
                            </div>
                            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5 break-words">{c.value}</p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={() => updateSiteContent.mutate({ ...c, isActive: !c.isActive })}
                              className={`text-xs font-bold px-2.5 py-1 rounded-full ${c.isActive ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' : 'bg-gray-100 dark:bg-white/10 text-gray-500'}`}
                            >
                              {c.isActive ? 'Active' : 'Hidden'}
                            </button>
                            <button onClick={() => setEditingSiteContent(c)} aria-label={`Edit site content: ${c.key}`} className="p-2 rounded-lg text-gray-500 hover:text-[var(--color-primary)] hover:bg-[var(--color-primary)]/10 transition-colors"><Pencil className="w-4 h-4" /></button>
                            <button
                              onClick={() => setConfirmAction({
                                title: 'Delete this site content entry?',
                                message: `"${c.key}" will be permanently removed. This cannot be undone.`,
                                confirmLabel: 'Delete',
                                destructive: true,
                                onConfirm: () => { deleteSiteContent.mutate(c.id); setConfirmAction(null); },
                              })}
                              aria-label={`Delete site content: ${c.key}`}
                              className="p-2 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>
        )}

        {/* SUPPORT */}
        {activeTab === 'support' && (
          <Panel title={`Support Tickets (${tickets.length})`}>
            {ticketsLoading ? <div className="p-8 text-center text-gray-400">Loading…</div> : tickets.length === 0 ? (
              <EmptyState text="No support tickets yet." />
            ) : (
              <div className="overflow-x-auto">
                <div className="px-6 py-3">{ticketList.controls}</div>
                {ticketList.noMatch}
                <table className="table-stack w-full text-sm">
                  <thead className="bg-gray-50 dark:bg-white/5">
                    <tr>
                      {['From', 'Subject', 'Priority', 'Status', 'Created', 'Actions'].map((h) => (
                        <th scope="col" key={h} className="text-left px-6 py-3 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                    {ticketList.rows.map((t) => (
                      <Fragment key={t.id}>
                      <tr className="hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">
                        <td data-label="From" className="px-6 py-4">
                          <p className="font-semibold text-[var(--color-deepgray)] dark:text-white">{t.user?.username}</p>
                          <p className="text-xs text-gray-500">{t.user?.email}</p>
                        </td>
                        <td data-label="Subject" className="px-6 py-4">
                          <p className="font-semibold text-gray-800 dark:text-gray-300">{t.subject}</p>
                          <p className="text-xs text-gray-500 line-clamp-1 max-w-[260px]">{t.message}</p>
                        </td>
                        <td data-label="Priority" className="px-6 py-4"><span className={`text-xs font-bold px-2.5 py-1 rounded-full ${PRIORITY_STYLES[t.priority]}`}>{t.priority}</span></td>
                        <td data-label="Status" className="px-6 py-4"><span className={`text-xs font-bold px-2.5 py-1 rounded-full ${STATUS_STYLES[t.status]}`}>{t.status}</span></td>
                        <td data-label="Created" className="px-6 py-4 text-gray-500 dark:text-gray-400">{new Date(t.createdAt).toLocaleDateString('en-IN')}</td>
                        <td data-label="Actions" className="px-6 py-4">
                          <div className="flex gap-1.5 flex-wrap">
                            <button type="button" aria-expanded={openTicket === t.id} onClick={() => setOpenTicket(openTicket === t.id ? null : t.id)} className="rounded-lg bg-[var(--color-primary)] px-2.5 py-1 text-xs font-semibold text-white">{openTicket === t.id ? 'Close' : 'Open'}</button>
                            {['IN_PROGRESS', 'RESOLVED', 'CLOSED'].map((s) => (
                              <button
                                key={s}
                                onClick={() => updateTicket.mutate({ id: t.id, status: s })}
                                disabled={t.status === s}
                                className={`text-xs font-semibold px-2 py-1 rounded-lg border transition-colors disabled:opacity-50 ${
                                  t.status === s
                                    ? 'bg-[var(--color-primary)] text-white border-[var(--color-primary)]'
                                    : 'border-[var(--color-border)] text-gray-600 dark:text-gray-300 hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]'
                                }`}
                              >
                                {s.replace('_', ' ')}
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                      {openTicket === t.id && <tr><td colSpan={6} className="px-6 pb-6"><TicketThread ticket={t} team /></td></tr>}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        )}

        {/* CONTACT MESSAGES */}
        {activeTab === 'messages' && (
          <Panel
            title={`Contact Form Messages (${platformMessages.length})`}
            action={<span className="text-xs font-semibold text-gray-500">{platformMessages.filter((m) => m.status === 'NEW').length} new</span>}
          >
            {messagesLoading ? <div className="p-8 text-center text-gray-400">Loading…</div> : platformMessages.length === 0 ? (
              <EmptyState text="No messages submitted through the contact form yet." />
            ) : (
              <div className="divide-y divide-gray-100 dark:divide-white/5">
                <div className="px-6 py-3">{messageList.controls}</div>
                {messageList.noMatch}
                {messageList.rows.map((m) => (
                  <div key={m.id} className="px-6 py-4 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold text-[var(--color-deepgray)] dark:text-white">{m.name}</p>
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                          m.status === 'NEW' ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400' :
                          m.status === 'READ' ? 'bg-gray-100 dark:bg-white/10 text-gray-500' :
                          'bg-gray-100 dark:bg-white/10 text-gray-400'
                        }`}>{m.status}</span>
                      </div>
                      <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5"><Mail className="w-3 h-3" /> {m.email} {m.phone && `· ${m.phone}`}</p>
                      {m.subject && <p className="text-sm font-semibold text-gray-700 dark:text-gray-300 mt-2">{m.subject}</p>}
                      <p className="text-sm text-gray-600 dark:text-gray-400 mt-1 whitespace-pre-wrap">{m.message}</p>
                      <p className="text-xs text-gray-400 mt-2">{new Date(m.createdAt).toLocaleString('en-IN')}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {m.status !== 'READ' && (
                        <button onClick={() => updateMessage.mutate({ id: m.id, status: 'READ' })} aria-label="Mark as read" className="p-2 rounded-lg text-gray-500 hover:text-[var(--color-primary)] hover:bg-[var(--color-primary)]/10 transition-colors"><CheckCircle className="w-4 h-4" /></button>
                      )}
                      {m.status !== 'ARCHIVED' && (
                        <button onClick={() => updateMessage.mutate({ id: m.id, status: 'ARCHIVED' })} aria-label="Archive message" className="p-2 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"><Archive className="w-4 h-4" /></button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        )}

        {/* SAAS */}
        {activeTab === 'saas' && (
          <div className="space-y-8">
            <Panel title="SaaS Plans (Kavach subscriptions)" action={
              <span className="text-xs font-semibold text-gray-400">{saasPlans.length} plans</span>
            }>
              {saasPlansLoading ? <div className="p-8 text-center text-gray-400">Loading…</div> : saasPlans.length === 0 ? (
                <EmptyState text="No SaaS plans yet. Create one below." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="table-stack w-full text-sm">
                    <thead className="bg-gray-50 dark:bg-white/5">
                      <tr>
                        {['Plan', 'Cycle', 'Price', 'Limits', 'Status', 'Action'].map((h) => (
                          <th scope="col" key={h} className="text-left px-6 py-3 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                      {saasPlans.map((p) => (
                        <tr key={p.id} className="hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">
                          <td data-label="Plan" className="px-6 py-4">
                            <div className="flex items-center gap-2">
                              <Diamond className="w-4 h-4 text-[var(--color-primary)]" />
                              <span className="font-semibold text-[var(--color-deepgray)] dark:text-white">{p.name}</span>
                              <span className="text-xs font-mono text-gray-400">({p.code})</span>
                            </div>
                            {p.description && <p className="text-xs text-gray-400 mt-0.5 max-w-[260px] truncate">{p.description}</p>}
                          </td>
                          <td data-label="Cycle" className="px-6 py-4 text-gray-500 dark:text-gray-400">Monthly</td>
                          <td data-label="Price" className="px-6 py-4 font-semibold">₹{p.monthlyPrice.toLocaleString('en-IN')}/mo</td>
                          <td data-label="Limits" className="px-6 py-4 text-gray-500 dark:text-gray-400 text-xs">
                            {p.maxGyms} gym{p.maxGyms > 1 ? 's' : ''}
                            {p.maxMembers ? `, ${p.maxMembers} members` : ''}
                            {p.maxTrainers ? `, ${p.maxTrainers} trainers` : ''}
                            {p.maxStaff ? `, ${p.maxStaff} staff` : ''}
                            {p.advancedReports ? ', reports' : ''}
                          </td>
                          <td data-label="Status" className="px-6 py-4">
                            {p.isActive ? (
                              <span className="inline-flex items-center gap-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 text-xs font-bold px-2.5 py-1 rounded-full"><CheckCircle className="w-3 h-3" /> Active</span>
                            ) : (
                              <span className="inline-flex items-center gap-1 bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-400 text-xs font-bold px-2.5 py-1 rounded-full"><XCircle className="w-3 h-3" /> Inactive</span>
                            )}
                          </td>
                          <td data-label="Action" className="px-6 py-4">
                            <button onClick={() => togglePlan.mutate(p)} disabled={togglePlan.isPending} className="text-[var(--color-primary)] hover:underline font-semibold text-sm disabled:opacity-50">
                              {p.isActive ? 'Deactivate' : 'Activate'}
                            </button>
                            <button
                              onClick={() => {
                                setEditingPlanId(p.id);
                                setPlanForm({
                                  name: p.name, code: p.code, description: p.description ?? '', monthlyPrice: p.monthlyPrice, quarterlyPrice: p.quarterlyPrice, halfYearlyPrice: p.halfYearlyPrice, yearlyPrice: p.yearlyPrice,
                                  maxGyms: p.maxGyms, maxBranches: p.maxBranches, maxMembers: String(p.maxMembers ?? ''), maxTrainers: String(p.maxTrainers ?? ''), maxStaff: String(p.maxStaff ?? ''),
                                  features: p.features.filter((f) => !(f in PLAN_FEATURES)).join(', '), included: p.features.filter((f) => f in PLAN_FEATURES),
                                });
                                document.getElementById('plan-form')?.scrollIntoView({ behavior: 'smooth' });
                              }}
                              aria-label={`Edit ${p.name}`}
                              className="ml-4 text-[var(--color-primary)] hover:underline font-semibold text-sm"
                            >
                              Edit
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>

            <Panel title={editingPlanId ? `Edit ${planForm.name}` : 'Create SaaS Plan'}>
              <div id="plan-form" className="p-6 scroll-mt-16">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                  <input value={planForm.name} onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })} aria-label="Plan name" placeholder="Plan name" className="input-field py-2! text-sm" />
                  <input value={planForm.code} onChange={(e) => setPlanForm({ ...planForm, code: e.target.value.toUpperCase() })} aria-label="Plan code" placeholder="Code (e.g. GROW)" className="input-field py-2! text-sm" />
                  <label className="text-xs text-[var(--color-muted)]">Price per month (₹)<input type="number" min={0} value={planForm.monthlyPrice} onChange={(e) => setPlanForm({ ...planForm, monthlyPrice: Number(e.target.value) })} className="input-field mt-1 py-2! text-sm" /></label>
                  <label className="text-xs text-[var(--color-muted)]">Price for 3 months (₹)<input type="number" min={0} value={planForm.quarterlyPrice} onChange={(e) => setPlanForm({ ...planForm, quarterlyPrice: Number(e.target.value) })} className="input-field mt-1 py-2! text-sm" /></label>
                  <label className="text-xs text-[var(--color-muted)]">Price for 6 months (₹)<input type="number" min={0} value={planForm.halfYearlyPrice} onChange={(e) => setPlanForm({ ...planForm, halfYearlyPrice: Number(e.target.value) })} className="input-field mt-1 py-2! text-sm" /></label>
                  <label className="text-xs text-[var(--color-muted)]">Price for 12 months (₹)<input type="number" min={0} value={planForm.yearlyPrice} onChange={(e) => setPlanForm({ ...planForm, yearlyPrice: Number(e.target.value) })} className="input-field mt-1 py-2! text-sm" /></label>
                  <label className="text-xs text-[var(--color-muted)]">Max branches<input type="number" min={1} value={planForm.maxBranches} onChange={(e) => setPlanForm({ ...planForm, maxBranches: Number(e.target.value) })} className="input-field mt-1 py-2! text-sm" /></label>
                  <label className="text-xs text-[var(--color-muted)]">Max gyms<input type="number" min={1} value={planForm.maxGyms} onChange={(e) => setPlanForm({ ...planForm, maxGyms: Number(e.target.value) })} className="input-field mt-1 py-2! text-sm" /></label>
                  <input value={planForm.maxMembers} onChange={(e) => setPlanForm({ ...planForm, maxMembers: e.target.value })} aria-label="Max members" placeholder="Max members (blank = unlimited)" className="input-field py-2! text-sm" />
                  <input value={planForm.maxTrainers} onChange={(e) => setPlanForm({ ...planForm, maxTrainers: e.target.value })} aria-label="Max trainers" placeholder="Max trainers (blank = unlimited)" className="input-field py-2! text-sm" />
                  <input value={planForm.maxStaff} onChange={(e) => setPlanForm({ ...planForm, maxStaff: e.target.value })} aria-label="Max staff" placeholder="Max staff (blank = unlimited)" className="input-field py-2! text-sm" />
                  <input value={planForm.features} onChange={(e) => setPlanForm({ ...planForm, features: e.target.value })} aria-label="Plan features" placeholder="Other points for the pricing page (comma separated)" className="input-field py-2! text-sm md:col-span-2" />
                  <input value={planForm.description} onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })} aria-label="Plan description" placeholder="Description" className="input-field py-2! text-sm md:col-span-2" />
                </div>
                <fieldset className="mt-5">
                  <legend className="text-sm font-semibold">What this plan opens</legend>
                  <p className="mt-1 text-xs text-[var(--color-muted)]">Gyms on a plan without these can't use them. A change reaches gyms already on the plan within a minute.</p>
                  <div className="mt-3 flex flex-wrap gap-x-6 gap-y-3">
                    {Object.entries(PLAN_FEATURES).map(([code, label]) => (
                      <label key={code} className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={planForm.included.includes(code)}
                          onChange={(e) => setPlanForm({ ...planForm, included: e.target.checked ? [...planForm.included, code] : planForm.included.filter((f) => f !== code) })}
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                </fieldset>
                {savePlan.isError && <p role="alert" className="text-red-500 text-sm mt-3">{errorText(savePlan.error)}</p>}
                <button onClick={() => savePlan.mutate(planForm)} disabled={savePlan.isPending || !planForm.name || !planForm.code} className="mt-4 inline-flex items-center gap-2 bg-[var(--color-primary)] text-white text-sm font-bold px-4 py-2.5 rounded-lg hover:opacity-90 disabled:opacity-50">
                  <Plus className="w-4 h-4" /> {savePlan.isPending ? 'Saving…' : editingPlanId ? 'Save Plan' : 'Create Plan'}
                </button>
                {editingPlanId && <button type="button" onClick={() => { setEditingPlanId(null); setPlanForm(EMPTY_PLAN); }} className="btn-outline ml-3">Cancel</button>}
              </div>
            </Panel>

            <Panel title={`Gym Subscriptions (${subscriptions.length})`}>
              {subsLoading ? <div className="p-8 text-center text-gray-400">Loading…</div> : subscriptions.length === 0 ? (
                <EmptyState text="No subscriptions yet. Assign a plan to a gym below." />
              ) : (
                <div className="overflow-x-auto">
                  <div className="px-6 py-3">{subscriptionList.controls}</div>
                  {subscriptionList.noMatch}
                  <table className="table-stack w-full text-sm">
                    <thead className="bg-gray-50 dark:bg-white/5">
                      <tr>
                        {['Gym', 'Plan', 'Amount', 'Period', 'Status', 'Update', 'Invoice'].map((h) => (
                          <th scope="col" key={h} className="text-left px-6 py-3 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                      {subscriptionList.rows.map((s) => (
                        <tr key={s.id} className="hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">
                          <td data-label="Gym" className="px-6 py-4 font-semibold text-[var(--color-deepgray)] dark:text-white">{s.gym.name}<div className="text-xs text-gray-400 font-normal">{s.gym.city}</div></td>
                          <td data-label="Plan" className="px-6 py-4 text-gray-500 dark:text-gray-400">{s.plan.name} <span className="text-xs text-gray-400">(₹{s.plan.monthlyPrice.toLocaleString('en-IN')}/mo)</span></td>
                          <td data-label="Amount" className="px-6 py-4 font-semibold">₹{s.amount.toLocaleString('en-IN')}</td>
                          <td data-label="Period" className="px-6 py-4 text-gray-500 dark:text-gray-400 text-xs">{new Date(s.startDate).toLocaleDateString('en-IN')} → {new Date(s.endDate).toLocaleDateString('en-IN')}</td>
                          <td data-label="Status" className="px-6 py-4">
                            <span className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full ${s.status === 'ACTIVE' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' : s.status === 'SUSPENDED' ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400' : 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400'}`}>
                              <CreditCard className="w-3 h-3" /> {s.status}
                            </span>
                          </td>
                          <td data-label="Update" className="px-6 py-4">
                            <select aria-label={`Update status for ${s.gym.name}`} value={s.status} onChange={(e) => updateSubStatus.mutate({ id: s.id, status: e.target.value })} disabled={updateSubStatus.isPending} className="input-field py-1.5! text-xs bg-white! dark:bg-[#1a1a1a]!">
                              {['ACTIVE', 'PENDING', 'SUSPENDED', 'EXPIRED', 'CANCELLED'].map((st) => <option key={st} value={st}>{st}</option>)}
                            </select>
                            <select aria-label={`Extend the plan for ${s.gym.name}`} value="" onChange={(e) => extendSub.mutate({ id: s.id, days: Number(e.target.value) })} disabled={extendSub.isPending} className="input-field mt-2 py-1.5! text-xs bg-white! dark:bg-[#1a1a1a]!">
                              <option value="" disabled>Extend by…</option>
                              {[7, 14, 30, 90, 365].map((d) => <option key={d} value={d}>{d} days</option>)}
                            </select>
                            {['ACTIVE', 'TRIAL'].includes(s.status) && (
                              <select
                                aria-label={`Move ${s.gym.name} to another plan`}
                                value=""
                                disabled={changePlan.isPending}
                                onChange={(e) => {
                                  const planId = e.target.value;
                                  const next = saasPlans.find((p) => p.id === planId);
                                  setConfirmAction({
                                    title: `Move ${s.gym.name} to ${next?.name}?`,
                                    message: 'The new plan starts now and runs for 30 days, or until their current end date if that is later. The gym is told.',
                                    confirmLabel: 'Move plan',
                                    onConfirm: () => { changePlan.mutate({ sub: s, planId }); setConfirmAction(null); },
                                  });
                                }}
                                className="input-field mt-2 py-1.5! text-xs bg-white! dark:bg-[#1a1a1a]!"
                              >
                                <option value="" disabled>Change plan…</option>
                                {saasPlans.filter((p) => p.isActive && p.id !== s.plan.id).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                              </select>
                            )}
                            <GymExtras key={s.gym.extraFeatures.join()} gym={s.gym} planFeatures={s.plan.features} />
                          </td>
                          <td data-label="Invoice" className="px-6 py-4">
                            {s.amount > 0 ? (
                              <button
                                onClick={() => createInvoice.mutate(s.id)}
                                disabled={createInvoice.isPending}
                                aria-label={`Get invoice for ${s.gym.name}`}
                                className="btn-outline px-3 py-1.5 text-sm"
                              >
                                {createInvoice.isPending && createInvoice.variables === s.id ? 'Preparing…' : 'Get invoice'}
                              </button>
                            ) : <span className="text-xs text-[var(--color-muted)]">Free trial</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>

            <Panel title="Assign Plan to Gym">
              <div className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <select aria-label="Select gym" value={subForm.gymId} onChange={(e) => setSubForm({ ...subForm, gymId: e.target.value })} className="input-field py-2! text-sm bg-white! dark:bg-[#1a1a1a]!">
                    <option value="">Select gym…</option>
                    {gyms.map((g) => <option key={g.id} value={g.id}>{g.name} ({g.city})</option>)}
                  </select>
                  <select aria-label="Select plan" value={subForm.planId} onChange={(e) => setSubForm({ ...subForm, planId: e.target.value })} className="input-field py-2! text-sm bg-white! dark:bg-[#1a1a1a]!">
                    <option value="">Select plan…</option>
                    {saasPlans.filter((p) => p.isActive).map((p) => <option key={p.id} value={p.id}>{p.name} — ₹{p.monthlyPrice.toLocaleString('en-IN')}/mo</option>)}
                  </select>
                  <input type="date" aria-label="Subscription start date" value={subForm.startDate} onChange={(e) => setSubForm({ ...subForm, startDate: e.target.value })} className="input-field py-2! text-sm" />
                </div>
                {createSubscription.isError && <p className="text-red-500 text-sm mt-3">Failed to create subscription. Select a gym and an active plan.</p>}
                <button onClick={() => createSubscription.mutate(subForm)} disabled={createSubscription.isPending || !subForm.gymId || !subForm.planId} className="mt-4 inline-flex items-center gap-2 bg-[var(--color-primary)] text-white text-sm font-bold px-4 py-2.5 rounded-lg hover:opacity-90 disabled:opacity-50">
                  <Plus className="w-4 h-4" /> {createSubscription.isPending ? 'Assigning…' : 'Start Subscription'}
                </button>
              </div>
            </Panel>
          </div>
        )}

        {activeTab === 'website-requests' && <WebsiteRequestsPanel />}
        {/* AUDIT */}
        {activeTab === 'audit' && (
          <Panel title="Security & Activity Logs">
            {logsLoading ? <div className="p-8 text-center text-gray-400">Loading…</div> : logs.length === 0 ? (
              <EmptyState text="No audit events recorded yet." />
            ) : (
              <div className="overflow-x-auto">
                <div className="px-6 py-3">{logList.controls}</div>
                {logList.noMatch}
                <table className="table-stack w-full text-sm">
                  <thead className="bg-gray-50 dark:bg-white/5">
                    <tr>
                      {['Action', 'Entity', 'Details', 'Performed By', 'When'].map((h) => (
                        <th scope="col" key={h} className="text-left px-6 py-3 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                    {logList.rows.map((log) => (
                      <tr key={log.id} className="hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">
                        <td data-label="Action" className="px-6 py-4">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
                            <FileText className="w-3 h-3" /> {log.action}
                          </span>
                        </td>
                        <td data-label="Entity" className="px-6 py-4 text-gray-500 dark:text-gray-400">{log.entity}</td>
                        <td data-label="Details" className="px-6 py-4 text-gray-500 dark:text-gray-400 max-w-[300px] truncate">{log.details || log.entityId || '—'}</td>
                        <td data-label="Performed By" className="px-6 py-4 text-gray-500 dark:text-gray-400">{log.user ? `${log.user.username} (${log.user.email})` : 'System'}</td>
                        <td data-label="When" className="px-6 py-4 text-gray-500 dark:text-gray-400">{new Date(log.createdAt).toLocaleString('en-IN')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        )}
      </div>

      <ConfirmDialog
        open={!!confirmAction}
        title={confirmAction?.title ?? ''}
        message={confirmAction?.message ?? ''}
        confirmLabel={confirmAction?.confirmLabel}
        destructive={confirmAction?.destructive}
        onConfirm={() => confirmAction?.onConfirm()}
        onCancel={() => setConfirmAction(null)}
      />
    </>
  );
};

export default SuperAdminDashboard;
