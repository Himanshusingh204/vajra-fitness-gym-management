import axios from 'axios';
import { useAuthStore } from '../store/useAuthStore';
import { useNotificationStore } from '../store/useNotificationStore';
import { useGymStore } from '../store/useGymStore';
import { loginPageFor } from '../utils/routes';

const BASE_URL = import.meta.env.VITE_API_URL || '/api';

const DB_DOWN_MESSAGE = "Can't reach the database right now. Try again in a minute.";
const isDbDown = (err: any) => err?.response?.status === 503 && err.response.data?.code === 'DB_UNREACHABLE';

const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
  // Long enough for a cold database and a file upload on a slow phone connection.
  timeout: 60_000,
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  const gymId = useGymStore.getState().gymId;
  if (gymId && useAuthStore.getState().user?.role === 'MEMBER') config.headers['X-Gym-Id'] = gymId;
  return config;
});

// ---- 401 → silent refresh-token retry (keeps sessions alive) ----
const performRefresh = async (): Promise<string | null> => {
  try {
    const res = await axios.post(`${BASE_URL}/auth/refresh`, {}, { withCredentials: true });
    const token = res.data?.token;
    if (token) useAuthStore.getState().setToken(token);
    return token ?? null;
  } catch (err) {
    // The session is still fine when only the database is down, so callers
    // must not treat this like a rejected refresh token and log the user out.
    if (isDbDown(err)) {
      useNotificationStore.getState().addNotification('error', DB_DOWN_MESSAGE);
      throw err;
    }
    // Only an explicit authentication rejection establishes an expired session.
    // Network errors and server failures must not revoke a valid refresh cookie.
    if (axios.isAxiosError(err) && err.response?.status === 401) return null;
    useNotificationStore.getState().addNotification('error', 'Could not renew your session. Check your connection and try again.');
    throw err;
  }
};

// Single-flight refresh: concurrent callers share one in-flight request. The
// httpOnly refresh cookie is rotated on every call, so presenting it twice (a
// race between bootstrap and a 401 retry) triggers server-side reuse detection
// and revokes the whole token family. Sharing the promise prevents that.
let refreshPromise: Promise<string | null> | null = null;
export const refreshAccessToken = (): Promise<string | null> => {
  if (!refreshPromise) {
    refreshPromise = performRefresh().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
};

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    // Downloads ask for a blob, so their error message arrives as one too.
    if (err.response?.data instanceof Blob) {
      err.response.data = await err.response.data.text().then(JSON.parse).catch(() => null);
    }
    // Plan checks answer { error: { code, message } }; every screen reads error as text.
    const failure = err.response?.data?.error;
    if (failure && typeof failure === 'object') Object.assign(err.response.data, { code: failure.code, error: failure.message });
    const original = err.config;
    const isAuthCall = original?.url?.includes('/auth/');

    if (err.response?.status === 401 && original && !original._retry && !isAuthCall) {
      original._retry = true;
      let token: string | null;
      try {
        token = await refreshAccessToken();
      } catch {
        return Promise.reject(err);
      }
      if (token) return api(original);

      const role = useAuthStore.getState().user?.role ?? 'MEMBER';
      const redirect = encodeURIComponent(window.location.pathname + window.location.search);
      useAuthStore.getState().logout();
      window.location.href = `${loginPageFor(role)}?redirect=${redirect}`;
    } else {
      const isSilentAuthCheck = original?.url?.includes('/auth/refresh') || original?.url?.includes('/auth/me');
      // Do not pop up error notifications for expected 401s during background session checks
      // A member who has not joined a gym has no profile there; the dashboard handles it.
      const noGymYet = err.response?.status === 404 && original?.url === '/members/my-profile';
      // The sign-in form asks for the second step itself.
      const secondStep = err.response?.data?.code === 'TWO_FACTOR_REQUIRED';
      if (!noGymYet && !secondStep && !(err.response?.status === 401 && isSilentAuthCheck)) {
        // No HTTP response means a network-level failure (backend down, CORS, offline).
        const message = isDbDown(err)
          ? DB_DOWN_MESSAGE
          : err.response
          ? (err.response.data?.error?.message || err.response.data?.error || 'Something went wrong. Please try again.')
          : 'Unable to reach the server. Check that the backend is running and try again.';
        useNotificationStore.getState().addNotification('error', message);
      }
    }
    return Promise.reject(err);
  }
);

// Download a file (PDF or CSV) using the authenticated client
export const downloadFile = async (url: string, fallbackName: string) => {
  const res = await api.get(url, { responseType: 'blob' });
  const blob = new Blob([res.data], { type: String(res.headers['content-type'] ?? 'application/pdf') });
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = fallbackName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
};

// Opens the browser's print dialog on a PDF. Phones can't print a hidden frame, so they get the file.
export const printFile = async (url: string, fallbackName: string) => {
  if (window.matchMedia('(pointer: coarse)').matches) return downloadFile(url, fallbackName);
  const res = await api.get(url, { responseType: 'blob' });
  const objectUrl = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
  document.getElementById('print-frame')?.remove();
  const frame = document.createElement('iframe');
  frame.id = 'print-frame';
  frame.title = 'Print';
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0';
  frame.src = objectUrl;
  frame.onload = () => {
    try {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    } catch {
      window.open(objectUrl, '_blank');
    }
  };
  document.body.appendChild(frame);
};

export default api;
