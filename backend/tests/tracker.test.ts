import request from 'supertest';
import app from '../src/app';
import { prisma } from '../src/utils/prisma';
import { dayKeyIn } from '../src/utils/time';
import { authGet, authPost, authPut, PASSWORD, registerMember } from './helpers';

const today = () => dayKeyIn(new Date());
const newMember = async () => (await registerMember()).body.token as string;

describe('daily tracker', () => {
  it('keeps one row per day and leaves out fields alone', async () => {
    const token = await newMember();
    expect((await authPut(token, '/api/tracker', { date: today(), steps: 4000, waterMl: 250 })).status).toBe(200);
    const second = await authPut(token, '/api/tracker', { date: today(), waterMl: 500 });
    expect(second.body).toEqual({ date: today(), steps: 4000, waterMl: 500, sleepMinutes: 0, activeMinutes: 0 });
    expect(await prisma.dailyLog.count()).toBe(1);

    const { days } = (await authGet(token, '/api/tracker')).body;
    expect(days).toHaveLength(7);
    expect(days[6]).toEqual(second.body);
    expect(days[5].steps).toBe(0);
  });

  it('refuses values and dates that cannot be right', async () => {
    const token = await newMember();
    const tomorrow = dayKeyIn(new Date(Date.now() + 24 * 60 * 60 * 1000));
    for (const bad of [{ steps: -1 }, { steps: 1.5 }, { steps: 100001 }, { waterMl: 20001 }, { sleepMinutes: 1441 }, { activeMinutes: '30' }, { date: tomorrow }, { date: '2026-02-31' }, { date: '2026-13-01' }]) {
      expect((await authPut(token, '/api/tracker', { date: today(), ...bad })).status, JSON.stringify(bad)).toBe(400);
    }
    expect((await authGet(token, '/api/tracker?days=91')).status).toBe(400);
    expect(await prisma.dailyLog.count()).toBe(0);
  });

  it('is private to each member and needs a sign-in', async () => {
    const [first, second] = [await newMember(), await newMember()];
    await authPut(first, '/api/tracker', { date: today(), steps: 9000 });
    const { days } = (await authGet(second, '/api/tracker')).body;
    expect(days.every((d: { steps: number }) => d.steps === 0)).toBe(true);
    await authPut(second, '/api/tracker', { date: today(), steps: 10 });
    expect((await authGet(first, '/api/tracker')).body.days[6].steps).toBe(9000);

    expect((await request(app).get('/api/tracker')).status).toBe(401);
    expect((await request(app).put('/api/tracker').send({ date: today(), steps: 1 })).status).toBe(401);
  });

  it('is wiped when the member deletes their account', async () => {
    const token = await newMember();
    await authPut(token, '/api/tracker', { date: today(), steps: 100 });
    expect((await authPost(token, '/api/auth/delete-account', { password: PASSWORD })).status).toBe(200);
    expect(await prisma.dailyLog.count()).toBe(0);
  });
});
