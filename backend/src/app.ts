import crypto from 'crypto';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import { Prisma } from '@prisma/client';
import { CDN_CACHE } from './utils/cache';
import { announceChanges } from './utils/live';
import { prisma } from './utils/prisma';
import { logger } from './utils/logger';
import { botGuard } from './middlewares/botid.middleware';
import { requestContextMiddleware } from './middlewares/requestContext.middleware';
import { metricsMiddleware, metricsHandler } from './utils/metrics';
import { requireFeatureArea, requireValidSubscription, requireWriteAccess } from './middlewares/subscription.middleware';
import { RedisRateLimitStore } from './utils/redisRateLimitStore';
import { redis, isRedisAvailable } from './utils/redis';
import { tenantWriteLimiter } from './middlewares/rateLimit.middleware';
import { runScheduledJobs } from './jobs/scheduler';

export const app = express();

// The API has its own host in local Docker/dev setups. Browsers opened at that
// host should land on the actual frontend instead of the JSON 404 handler.
const frontendOrigin = process.env.FRONTEND_URL?.replace(/\/+$/, '');
const fallbackFavicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#800020"/><path d="M36 6 17 35h14l-4 23 21-32H34z" fill="#fbbf24"/></svg>`;

// Allowed browser origins for CORS
const allowedOrigins = Array.from(
  new Set([
    ...(process.env.FRONTEND_URL ? [process.env.FRONTEND_URL] : []),
    ...(process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean) : []),
    'http://localhost:5173',
    'http://localhost:5174',
    'http://localhost:4173',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:5174',
    'http://127.0.0.1:4173',
  ]),
);

import authRoutes from './routes/auth.routes';
import membershipPlanRoutes from './routes/membershipPlan.routes';
import memberRoutes, { memberSelfRoutes } from './routes/member.routes';
import staffRoutes from './routes/staff.routes';
import trainerRoutes from './routes/trainer.routes';
import feeRoutes from './routes/fee.routes';
import attendanceRoutes from './routes/attendance.routes';
import workoutRoutes from './routes/workout.routes';
import enquiryRoutes from './routes/enquiry.routes';
import adminRoutes from './routes/admin.routes';
import gymRoutes from './routes/gym.routes';
import { listPublicGyms, listGymCities, listGymFilters } from './controllers/gym.controller';
import websiteRequestRoutes from './routes/websiteRequest.routes';
import publicRoutes from './routes/public.routes';
import supportRoutes from './routes/support.routes';
import bookingRoutes from './routes/booking.routes';
import progressRoutes from './routes/progress.routes';
import trackerRoutes from './routes/tracker.routes';
import nutritionRoutes from './routes/nutrition.routes';
import membershipRoutes from './routes/membership.routes';
import notificationRoutes from './routes/notification.routes';
import saasRoutes from './routes/saas.routes';
import reportsRoutes from './routes/reports.routes';
import noticeRoutes from './routes/notice.routes';
import reminderRoutes from './routes/reminder.routes';
import reviewRoutes from './routes/review.routes';
import savedGymRoutes from './routes/savedGym.routes';
import paymentRoutes from './routes/payment.routes';
import orderRoutes from './routes/order.routes';
import expenseRoutes from './routes/expense.routes';
import inventoryRoutes from './routes/inventory.routes';
import equipmentRoutes from './routes/equipment.routes';
import classRoutes from './routes/class.routes';
import payslipRoutes from './routes/payslip.routes';
import referralRoutes from './routes/referral.routes';
import branchRoutes from './routes/branch.routes';
import uploadRoutes from './routes/upload.routes';
import onboardingRoutes from './routes/onboarding.routes';
import exportRoutes from './routes/export.routes';
import { serveFile, servePublicImage } from './controllers/upload.controller';

// /api/v1/* is the same API as /api/*. The shipped mobile app keeps using /api.
app.use((req, _res, next) => {
  if (req.url === '/api/v1' || req.url.startsWith('/api/v1/') || req.url.startsWith('/api/v1?')) {
    req.url = `/api${req.url.slice('/api/v1'.length)}`;
  }
  next();
});

// Behind a reverse proxy
const trustProxyHops = Number(process.env.TRUST_PROXY);
if (!Number.isNaN(trustProxyHops) && trustProxyHops > 0) {
  app.set('trust proxy', trustProxyHops);
}

app.use(compression());
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", 'https://checkout.razorpay.com'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
      connectSrc: ["'self'", 'https://api.razorpay.com', 'https://checkout.razorpay.com'],
      frameSrc: ["'self'", 'https://checkout.razorpay.com', 'https://api.razorpay.com'],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      frameAncestors: ["'none'"],
      formAction: ["'self'"],
    },
  },
  hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  crossOriginOpenerPolicy: { policy: 'same-origin' },
  crossOriginEmbedderPolicy: false,
}));

app.use((_req, res, next) => {
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self), usb=(), payment=()');
  next();
});

// Correlation-id + structured request logging (must run before everything).
app.use(requestContextMiddleware);

const DB_CHECK_TIMEOUT_MS = 2000;

const checkDatabase = async (): Promise<'up' | 'down'> => {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), DB_CHECK_TIMEOUT_MS);
  });
  try {
    await Promise.race([prisma.$queryRaw`SELECT 1`, timeout]);
    return 'up';
  } catch (error) {
    logger.warn('database health probe failed', {
      error: error instanceof Error ? { name: error.name, message: error.message } : String(error),
    });
    return 'down';
  } finally {
    clearTimeout(timer);
  }
};

const DB_UNREACHABLE = { error: 'Database unreachable', code: 'DB_UNREACHABLE' };
// Prisma codes for "can't reach / lost the database server".
const DB_DOWN_CODES = ['P1001', 'P1002', 'P1008', 'P1017'];

// Controllers answer their own failures with a 500. When the database is the
// cause, send a 503 the clients can tell apart from a bug.
app.use((_req, res, next) => {
  const json = res.json.bind(res);
  res.json = (body?: unknown) => {
    if (res.statusCode !== 500) return json(body);
    void checkDatabase().then((database) => {
      if (database === 'down') res.status(503);
      json(database === 'down' ? DB_UNREACHABLE : body);
    });
    return res;
  };
  next();
});

app.use(announceChanges);

// Prometheus request metrics (route + status labels).
app.use(metricsMiddleware);

app.use(cookieParser());

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Client', 'X-Gym-Id', 'Idempotency-Key'],
}));

// Razorpay webhooks must receive the RAW body so the signature can be verified
// against the exact bytes that were signed. This must be mounted BEFORE the
// JSON parser, otherwise the body is consumed and signature validation fails.
app.use('/api/payments/webhook', express.raw({ type: '*/*' }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// CSRF: browsers always send Origin on cross-site writes, so reject any write from an unlisted origin.
app.use((req, res, next) => {
  const origin = req.get('origin');
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || !origin || allowedOrigins.includes(origin)) return next();
  res.status(403).json({ error: 'Cross-site request blocked', code: 'CSRF_ORIGIN' });
});

const isTest = process.env.NODE_ENV === 'test';

// Redis-backed so the limit is shared across serverless invocations/instances
// instead of resetting every cold start (the default in-memory store would
// make this a no-op in production and leave the API with no real DDoS floor).
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  // Dashboards poll every 30s across several panels, so 200 ran out in normal use.
  max: process.env.NODE_ENV === 'production' ? 1000 : 10000,
  standardHeaders: true,
  legacyHeaders: false,
  store: new RedisRateLimitStore('global'),
  message: { error: 'Too many requests, please try again later.' },
});

app.use('/api', isTest ? (_req, _res, next) => next() : limiter);

// PUBLIC ROUTES (no subscription check)

// Keep this list in step with `protect` in frontend/src/utils/botid.ts.
app.post(
  [
    '/api/auth/login',
    '/api/auth/register/vendor',
    '/api/auth/register/member',
    '/api/auth/register/trainer',
    '/api/auth/forgot-password',
    '/api/orders',
  ],
  botGuard,
);
app.use('/api/auth', authRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/payments', paymentRoutes);
// /api/orders and /api/owner/earnings. Marketplace sales don't depend on the gym's SaaS plan.
app.use('/api', orderRoutes);

// 'memory' means no REDIS_URL, so rate limits and cache live in this instance.
const cacheStatus = () => (redis === null ? 'memory' : isRedisAvailable() ? 'up' : 'down');

app.get('/api/health', async (_req, res) => {
  const database = await checkDatabase();
  res.status(database === 'up' ? 200 : 503).json({
    status: database === 'up' ? 'OK' : 'DEGRADED',
    timestamp: new Date().toISOString(),
    version: '2.0.0',
    dependencies: { database, cache: cacheStatus() },
  });
});

// Readiness endpoint for deployment orchestration
app.use('/api/ready', async (_req, res) => {
  try {
    // Verify database connectivity
    await prisma.$queryRaw`SELECT 1`;
    res.json({ ready: true, timestamp: new Date().toISOString() });
  } catch (e) {
    res.status(503).json({ ready: false, error: 'Database not available' });
  }
});

// Constant-time check of an "Authorization: Bearer <secret>" header. Hashing
// first keeps the comparison length-independent.
const hasBearer = (header: string | undefined, secret: string) => {
  const given = crypto.createHash('sha256').update(header ?? '').digest();
  const expected = crypto.createHash('sha256').update(`Bearer ${secret}`).digest();
  return crypto.timingSafeEqual(given, expected);
};

// Prometheus metrics for scraping (Grafana/Prometheus). Bearer-token protected
// via METRICS_TOKEN; in production it stays closed until a token is set.
app.use('/metrics', async (req, res) => {
  const token = process.env.METRICS_TOKEN;
  const open = !token && process.env.NODE_ENV !== 'production';
  if (!open && (!token || !hasBearer(req.headers.authorization, token))) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  return metricsHandler(req, res);
});

// Scheduled jobs for hosts without a long-running process. Vercel Cron sends
// a GET with "Authorization: Bearer $CRON_SECRET".
const runCron = async (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || !hasBearer(req.headers.authorization, secret)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    const result = await runScheduledJobs();
    res.json({ ok: true, result });
  } catch (err) {
    next(err);
  }
};
app.get('/api/internal/cron', runCron);
app.post('/api/internal/cron', runCron);

// PLATFORM ADMIN ROUTES (Super Admin only, no subscription check)

app.use('/api/admin', adminRoutes);
app.use('/api/saas', saasRoutes);

// Private documents and photos. Files are only reachable through short-lived signed links.
app.use('/api/uploads', uploadRoutes);
// A gym owner's application. Not subscription-checked: the gym isn't live yet.
app.use('/api/onboarding', onboardingRoutes);
app.get('/api/files/:token', serveFile);
app.get('/api/images/:id', servePublicImage);

// TENANT ROUTES (subscription-checked)

// Apply subscription check to all tenant routes. Super Admins bypass it.
// requireWriteAccess blocks mutations once a subscription is read-only
// (expired, suspended or no plan) while still letting GETs render the dashboard.
const tenant = [requireValidSubscription, tenantWriteLimiter, requireWriteAccess];
// A read-only gym can still dismiss notifications and contact support.
const tenantAlwaysWritable = [requireValidSubscription, tenantWriteLimiter];

app.use('/api/members', memberSelfRoutes);
app.use('/api/members', ...tenant, memberRoutes);
app.use('/api/plans', ...tenant, membershipPlanRoutes);
app.use('/api/staff', ...tenant, staffRoutes);
app.use('/api/trainers', ...tenant, trainerRoutes);
app.use('/api/fees', ...tenant, feeRoutes);
app.use('/api/attendance', ...tenant, attendanceRoutes);
app.use('/api/workouts', ...tenant, workoutRoutes);
app.use('/api/enquiries', ...tenant, enquiryRoutes);
// Public discovery must stay available to every visitor, including a signed-in
// owner whose own subscription is suspended. Private gym routes remain gated.
app.get(['/api/gym', '/api/gym/cities', '/api/gym/filters'], (_req, res, next) => {
  res.set('Cache-Control', CDN_CACHE);
  next();
});
app.get('/api/gym', listPublicGyms);
app.get('/api/gym/cities', listGymCities);
app.get('/api/gym/filters', listGymFilters);
// Where to open the live-updates WebSocket (utils/live.ts). Not set: screens only refresh on their timer.
app.get('/api/live', (_req, res) => res.json({ url: process.env.LIVE_URL || null }));
app.use('/api/gym', ...tenant, gymRoutes);
app.use('/api/website-requests', ...tenant, websiteRequestRoutes);
app.use('/api/support', ...tenantAlwaysWritable, supportRoutes);
app.use('/api/bookings', ...tenant, bookingRoutes);
// A member's own logs, diet plans and saved gyms are theirs, whatever happens to the gym's plan.
app.use('/api/progress', tenantWriteLimiter, progressRoutes);
app.use('/api/tracker', tenantWriteLimiter, trackerRoutes);
app.use('/api/nutrition', tenantWriteLimiter, nutritionRoutes);
app.use('/api/memberships', ...tenant, membershipRoutes);
app.use('/api/notifications', ...tenantAlwaysWritable, notificationRoutes);
app.use('/api/reviews', ...tenantAlwaysWritable, reviewRoutes);
app.use('/api/saved-gyms', tenantWriteLimiter, savedGymRoutes);
app.use('/api/reports', ...tenant, reportsRoutes);
app.use('/api/notices', ...tenant, noticeRoutes);
app.use('/api/reminders', ...tenant, requireFeatureArea('reminders'), reminderRoutes);
app.use('/api/expenses', ...tenant, requireFeatureArea('expenses'), expenseRoutes);
app.use('/api/inventory', ...tenant, requireFeatureArea('inventory'), inventoryRoutes);
app.use('/api/equipment', ...tenant, requireFeatureArea('equipment'), equipmentRoutes);
app.use('/api/classes', ...tenant, requireFeatureArea('classes'), classRoutes);
app.use('/api/payslips', ...tenant, requireFeatureArea('payroll'), payslipRoutes);
app.use('/api/referrals', ...tenant, requireFeatureArea('referrals'), referralRoutes);
app.use('/api/branches', ...tenant, branchRoutes);
app.use('/api/exports', ...tenant, exportRoutes);

// Browser-friendly entry points for direct visits to the API origin.
app.get('/', (_req, res) => {
  if (frontendOrigin) return res.redirect(302, frontendOrigin);
  return res.json({ name: 'Kavach Fitness API', status: 'OK', health: '/api/health' });
});
app.get('/favicon.ico', (_req, res) => {
  if (frontendOrigin) return res.redirect(302, `${frontendOrigin}/favicon.svg`);
  return res.type('image/svg+xml').send(fallbackFavicon);
});
app.get('/favicon.svg', (_req, res) => res.type('image/svg+xml').send(fallbackFavicon));

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Global error handler
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (
    err instanceof Prisma.PrismaClientInitializationError ||
    (err instanceof Prisma.PrismaClientKnownRequestError && DB_DOWN_CODES.includes(err.code))
  ) {
    return res.status(503).json(DB_UNREACHABLE);
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2025') return res.status(404).json({ error: 'Resource not found' });
    if (err.code === 'P2002') return res.status(409).json({ error: 'A record with that value already exists' });
    if (err.code === 'P2023') return res.status(400).json({ error: 'Invalid identifier' });
    return res.status(400).json({ error: 'Bad request' });
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body is too large', code: 'PAYLOAD_TOO_LARGE' });
  }
  if (err?.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    return res.status(400).json({ error: 'Invalid JSON payload' });
  }
  if (err?.message === 'Not allowed by CORS') {
    return res.status(403).json({ error: 'Not allowed by CORS' });
  }
  logger.errorWith('unhandled error', err);
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Internal server error' });
});

export default app;
