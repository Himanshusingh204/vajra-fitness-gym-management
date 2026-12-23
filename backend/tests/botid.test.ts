import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';

const checkBotId = vi.fn();
vi.mock('botid/server', () => ({ checkBotId: (...a: unknown[]) => checkBotId(...a) }));

let botGuard: typeof import('../src/middlewares/botid.middleware').botGuard;

// Test files share one worker, so the middleware may already be loaded with the real package.
beforeAll(async () => {
  vi.resetModules();
  ({ botGuard } = await import('../src/middlewares/botid.middleware'));
});

const run = async () => {
  const res: any = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  const next = vi.fn();
  await botGuard({ method: 'POST', originalUrl: '/api/auth/login' } as any, res, next);
  return { res, next };
};

describe('botGuard', () => {
  beforeEach(() => {
    checkBotId.mockReset();
    process.env.VERCEL = '1';
  });
  afterEach(() => {
    delete process.env.VERCEL;
    delete process.env.BOTID_MODE;
  });

  it('does nothing when mode is off', async () => {
    const { next } = await run();
    expect(checkBotId).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalled();
  });

  it('does nothing off Vercel even when enforcing', async () => {
    delete process.env.VERCEL;
    process.env.BOTID_MODE = 'enforce';
    const { next } = await run();
    expect(checkBotId).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalled();
  });

  it('lets bots through in log mode', async () => {
    process.env.BOTID_MODE = 'log';
    checkBotId.mockResolvedValue({ isBot: true, isVerifiedBot: false });
    const { res, next } = await run();
    expect(res.status).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalled();
  });

  it('blocks bots with 403 in enforce mode', async () => {
    process.env.BOTID_MODE = 'enforce';
    checkBotId.mockResolvedValue({ isBot: true, isVerifiedBot: false });
    const { res, next } = await run();
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('allows verified bots and humans in enforce mode', async () => {
    process.env.BOTID_MODE = 'enforce';
    checkBotId.mockResolvedValue({ isBot: true, isVerifiedBot: true });
    expect((await run()).next).toHaveBeenCalled();
    checkBotId.mockResolvedValue({ isBot: false, isVerifiedBot: false });
    expect((await run()).next).toHaveBeenCalled();
  });

  it('fails open when the check throws', async () => {
    process.env.BOTID_MODE = 'enforce';
    checkBotId.mockRejectedValue(new Error('boom'));
    const { res, next } = await run();
    expect(res.status).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalled();
  });
});
