import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import app from '../src/app';
import { startLive } from '../src/utils/live';
import { dayKeyIn } from '../src/utils/time';
import { authGet, authPost, authToken, seedAdmin, seedMember, seedSubscription } from './helpers';

let server: Server;
let live: ReturnType<typeof startLive>;
let address: string;

beforeAll(async () => {
  server = createServer(app);
  live = startLive(server);
  await live.ready;
  await new Promise<void>((done) => server.listen(0, done));
  address = `ws://127.0.0.1:${(server.address() as AddressInfo).port}/api/live`;
});
afterAll(async () => {
  await live.stop();
  server.close();
});

const connect = async (token: unknown) => {
  const socket = new WebSocket(address);
  const got: string[] = [];
  const closed = new Promise<number>((done) => socket.on('close', done));
  socket.on('message', (m) => got.push(JSON.parse(m.toString()).type));
  await new Promise((done) => socket.on('open', done));
  socket.send(JSON.stringify({ token }));
  return { socket, got, closed };
};
const until = async (check: () => boolean) => {
  for (let i = 0; i < 60 && !check(); i++) await new Promise((r) => setTimeout(r, 50));
  return check();
};

describe('Live updates', () => {
  it('tells the people at one gym about a change, and nobody else', async () => {
    const [a, b] = [await seedAdmin(), await seedAdmin()];
    await seedSubscription(a.gym.id, 50, 50, 50);
    const { user: memberUser, details } = await seedMember(a.gym.id);
    const { user: otherMember } = await seedMember(a.gym.id);
    const token = await authToken(a.user);
    const [owner, stranger, member, bystander] = await Promise.all([token, authToken(b.user), authToken(memberUser), authToken(otherMember)].map(async (t) => connect(await t)));
    const all = [owner!, stranger!, member!, bystander!];
    expect(await until(() => all.every((c) => c.got.includes('ready')))).toBe(true);

    await authGet(token, `/api/members/gym/${a.gym.id}`);
    expect((await authPost(token, `/api/attendance/gym/${a.gym.id}`, { memberId: details.id })).status).toBe(201);
    expect(await until(() => owner!.got.includes('changed'))).toBe(true);

    // A new fee also notifies that member.
    const dueDate = dayKeyIn(new Date());
    await authPost(token, `/api/fees/gym/${a.gym.id}`, { memberId: details.id, amount: 100, dueDate, status: 'PENDING' });
    expect(await until(() => member!.got.includes('changed'))).toBe(true);
    await new Promise((r) => setTimeout(r, 200));
    expect(stranger!.got).toEqual(['ready']);
    expect(bystander!.got).toEqual(['ready']);
    all.forEach((c) => c.socket.close());
  });

  it('closes a connection without a valid sign-in', async () => {
    for (const token of ['nonsense', null, 42]) expect(await (await connect(token)).closed).toBe(4401);
  });
});
