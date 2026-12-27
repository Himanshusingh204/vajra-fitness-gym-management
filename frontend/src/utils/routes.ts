export const ROUTES = {
  login: '/login',
  adminLogin: '/admin/login',
  forgotPassword: '/forgot-password',
  register: '/register',
  memberRegister: '/register/member',
  partnerLogin: '/partner/login',
  partnerRegister: '/partner/register',
  listYourGym: '/list-your-gym',
  partnerApply: '/partner/apply/owner',
  partnerApplication: '/partner/application',
  trainerLogin: '/trainer/login',
  trainerRegister: '/trainer/register',
} as const;

// Readable gym address. The server finds the gym by the last 8 characters, so a renamed gym keeps its old links.
export const gymPath = (g: { id: string; name: string; city: string }) => {
  const words = `${g.name} ${g.city}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 100);
  return `/gyms/${words ? `${words}-${g.id.slice(0, 8)}` : g.id}`;
};

export type LoginRole = 'SUPER_ADMIN' | 'GYM_ADMIN' | 'MEMBER' | 'TRAINER' | 'STAFF';

const HOME: Record<string, string> = {
  SUPER_ADMIN: '/admin',
  GYM_ADMIN: '/owner',
  MEMBER: '/dashboard',
  TRAINER: '/trainer',
  STAFF: '/staff',
};

export const dashboardFor = (role: string) => HOME[role] ?? '/';

export const loginPageFor = (role: string) =>
  role === 'SUPER_ADMIN'
    ? ROUTES.adminLogin
    : role === 'GYM_ADMIN'
      ? ROUTES.partnerLogin
      : role === 'TRAINER'
        ? ROUTES.trainerLogin
        : ROUTES.login;
