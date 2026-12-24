import { describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { prisma } from '../src/utils/prisma';
import { authPost, authToken, seedAdmin, seedMember, seedSubscription } from './helpers';

const DAY = 24 * 60 * 60 * 1000;

const setup = async () => {
  const { user, gym } = await seedAdmin();
  await seedSubscription(gym.id, 50, 50, 50);
  const { details } = await seedMember(gym.id);
  return { gym, owner: await authToken(user), member: details };
};

describe('Entries made without internet and sent later', () => {
  it('keeps the time of the check-in, once per day', async () => {
    const { gym, owner, member } = await setup();
    const send = (body: object) => authPost(owner, `/api/attendance/gym/${gym.id}`, { memberId: member.id, ...body });
    const earlier = new Date(Date.now() - 2 * DAY).toISOString();

    const late = await send({ checkIn: earlier });
    expect(late.status).toBe(201);
    expect(late.body.checkIn).toBe(earlier);
    expect((await send({ checkIn: earlier })).status).toBe(409);
    expect((await send({})).status).toBe(201);
    // An older check-in still goes in after today's.
    expect((await send({ checkIn: new Date(Date.now() - 3 * DAY).toISOString() })).status).toBe(201);
    expect((await send({ checkIn: new Date(Date.now() - 8 * DAY).toISOString() })).status).toBe(400);
    expect((await send({ checkIn: 'yesterday' })).status).toBe(400);
  });

  it('does not accept a check-in from the future', async () => {
    const { gym, owner, member } = await setup();
    const res = await authPost(owner, `/api/attendance/gym/${gym.id}`, { memberId: member.id, checkIn: new Date(Date.now() + DAY).toISOString() });
    expect(new Date(res.body.checkIn).getTime()).toBeLessThanOrEqual(Date.now());
  });

  it('records an expense once when it is sent twice', async () => {
    const { gym, owner } = await setup();
    const other = await setup();
    const body = { id: randomUUID(), category: 'RENT', description: 'December rent', amount: 25000 };
    expect((await authPost(owner, `/api/expenses/gym/${gym.id}`, body)).status).toBe(201);
    expect((await authPost(owner, `/api/expenses/gym/${gym.id}`, body)).status).toBe(200);
    expect(await prisma.expense.count({ where: { gymId: gym.id } })).toBe(1);
    // Another gym gets nothing back for that id.
    const foreign = await authPost(other.owner, `/api/expenses/gym/${other.gym.id}`, body);
    expect(foreign.status).toBe(409);
    expect(foreign.body.description).toBeUndefined();
  });
});
