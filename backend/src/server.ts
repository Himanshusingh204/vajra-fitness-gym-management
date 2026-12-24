import { app } from './app';
import { prisma } from './utils/prisma';
import { startLive } from './utils/live';
import { logger } from './utils/logger';
import { redis } from './utils/redis';
import { runScheduledJobs, JOB_INTERVAL_MS } from './jobs/scheduler';
import { runJobs, BATCH_SIZE } from './jobs/queue';

const PORT = process.env.PORT || 5000;

let stopping = false;

const server = app.listen(PORT, () => {
  // Redis's own connect()/ready/error handlers (utils/redis.ts) log the actual
  // outcome once it's known — reporting a status here would race the async
  // handshake and be wrong more often than not, especially over TLS.
  logger.info('server started', { service: 'vajra-fitness-backend', port: PORT, nodeEnv: process.env.NODE_ENV });

  // Background jobs: run once at boot, then hourly. All jobs are idempotent.
  // See backend/src/jobs/scheduler.ts for job definitions (expiry sync, reminders).
  runScheduledJobs()
    .then((r) => logger.info('background jobs completed', {
      expiredMemberships: r.expired,
      expiryReminders: r.expiryNudges,
      feeReminders: r.feeNudges,
      expiredSubscriptions: r.subscriptionLifecycle.expired,
      gracePeriodSubscriptions: r.subscriptionLifecycle.gracePeriod,
      failedPaymentOrders: r.paymentReconciliation.failedOrders,
      escalatedFees: r.paymentReconciliation.escalatedFees,
      dunningReminders: r.dunning.dunningReminders,
      dunningEscalated: r.dunning.escalatedToPastDue,
      queuedJobsDone: r.jobQueue.done,
    }))
    .catch((err) => logger.errorWith('background jobs boot run failed', err));
  setInterval(() => {
    runScheduledJobs().catch((err) => logger.errorWith('background jobs interval run failed', err));
  }, JOB_INTERVAL_MS);

  // Queued work (scheduled reminders and their emails) runs every minute, not hourly.
  // Keep going while batches come back full, so a reminder to a big gym isn't sent 20 a minute.
  const drainQueue = async () => {
    try {
      while (!stopping && (await runJobs()).picked === BATCH_SIZE);
    } catch (err) {
      logger.errorWith('job queue run failed', err);
    }
    if (!stopping) setTimeout(drainQueue, 60 * 1000);
  };
  setTimeout(drainQueue, 60 * 1000);

  // Neon (and similar serverless Postgres) auto-suspends the compute after a
  // few minutes idle; the next query then pays a multi-second cold-start
  // tax on top of normal query time — this is the dominant cause of
  // "randomly slow" requests observed in testing, far more than any single
  // query's own cost. A cheap keep-alive ping well inside that idle window
  // keeps the compute warm during active use. This only runs in this
  // always-on process — it does nothing for the Vercel serverless
  // deployment (api/index.ts), which has no persistent process to host an
  // interval; that path should rely on a paid Neon tier with autosuspend
  // disabled, or accept the cold-start cost as inherent to serverless.
  setInterval(() => {
    prisma.$queryRaw`SELECT 1`.catch(() => {
      // Best-effort — a failed ping just means the next real query pays
      // the cold-start cost, same as if this didn't exist.
    });
  }, 4 * 60 * 1000);
});

// Stay open longer than the proxy in front of us keeps idle connections. With Node's
// 5 second default the proxy can reuse a socket we just closed, which shows up as a 502.
server.keepAliveTimeout = 120_000;
server.headersTimeout = 125_000;

const live = startLive(server);

const shutdown = () => {
  if (stopping) return;
  stopping = true;
  // A request that never finishes must not hold up the deploy.
  setTimeout(() => process.exit(1), 25_000).unref();
  void live.stop();
  server.close(async () => {
    await redis?.quit().catch(() => undefined);
    await prisma.$disconnect();
    process.exit(0);
  });
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

export default app;
