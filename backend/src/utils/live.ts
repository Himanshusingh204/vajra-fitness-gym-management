import type { Server } from 'node:http';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { Client } from 'pg';
import { WebSocket, WebSocketServer } from 'ws';
import { JWT_SECRET } from './env';
import { logger } from './logger';
import { prisma } from './prisma';

/**
 * Live updates. The API may run on servers that can't hold a WebSocket open (Vercel), so a change is announced
 * through Postgres NOTIFY and the always-on server passes it to the browsers and apps connected to it.
 * A message only says "something changed"; clients then ask the API again, which checks access as always.
 */
const CHANNEL = 'kavach_live';
const LOGIN_MS = 10_000;
const PING_MS = 30_000;
const MAX_PER_USER = 10;

type Change = { gymId?: string; userId?: string };

export const announce = async (change: Change) => {
  try {
    await prisma.$executeRaw`SELECT pg_notify(${CHANNEL}, ${JSON.stringify(change)})`;
  } catch {
    // Screens also refresh on a timer, so a lost message only means a short delay.
  }
};

const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0;

/** After a successful change, tells everyone who works at that gym, and the person who made it. */
export const announceChanges = (req: Request & { user?: { userId: string } }, res: Response, next: NextFunction) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const json = res.json.bind(res);
  res.json = (body?: unknown) => {
    if (res.statusCode >= 400) return json(body);
    const row = (body ?? {}) as { gymId?: unknown; memberDetails?: { gymId?: unknown } };
    const gymId = [req.params?.gymId, row.gymId, row.memberDetails?.gymId].find(isId);
    if (!gymId && !req.user) return json(body);
    // Awaited before answering, because a serverless function stops once it has answered.
    void announce({ ...(gymId ? { gymId } : {}), ...(req.user ? { userId: req.user.userId } : {}) }).finally(() => json(body));
    return res;
  };
  next();
};

type Person = { userId: string; gymIds: string[]; expiresAt: number };

const identify = async (token: unknown): Promise<Person | null> => {
  if (typeof token !== 'string') return null;
  try {
    const { userId, tokenVersion, exp } = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }) as { userId: string; tokenVersion: number; exp?: number };
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        isActive: true,
        tokenVersion: true,
        ownedGyms: { select: { id: true } },
        staffDetails: { select: { gymId: true } },
        trainerDetails: { select: { gymId: true, status: true } },
      },
    });
    if (!user?.isActive || user.tokenVersion !== tokenVersion) return null;
    const gymIds = [
      ...user.ownedGyms.map((g) => g.id),
      user.staffDetails?.gymId,
      user.trainerDetails?.status === 'ACTIVE' ? user.trainerDetails.gymId : undefined,
    ].filter(isId);
    return { userId, gymIds, expiresAt: (exp ?? 0) * 1000 };
  } catch {
    return null;
  }
};

export const startLive = (server: Server, databaseUrl = process.env.DIRECT_URL || process.env.DATABASE_URL) => {
  const people = new Map<WebSocket, Person>();
  const alive = new WeakSet<WebSocket>();
  const wss = new WebSocketServer({ server, path: '/api/live', maxPayload: 4096 });

  wss.on('connection', (socket) => {
    alive.add(socket);
    socket.on('pong', () => alive.add(socket));
    socket.on('error', () => socket.terminate());
    const late = setTimeout(() => socket.close(4401), LOGIN_MS);
    // The token comes as the first message: an address with a token in it ends up in server logs.
    socket.once('message', async (data) => {
      let token: unknown;
      try {
        token = (JSON.parse(data.toString()) as { token?: unknown })?.token;
      } catch {
        // Handled below as no token.
      }
      const person = await identify(token);
      clearTimeout(late);
      if (!person) return socket.close(4401);
      if ([...people.values()].filter((p) => p.userId === person.userId).length >= MAX_PER_USER) return socket.close(4429);
      if (socket.readyState !== WebSocket.OPEN) return;
      people.set(socket, person);
      socket.send('{"type":"ready"}');
    });
    socket.on('close', () => {
      clearTimeout(late);
      people.delete(socket);
    });
  });

  const heartbeat = setInterval(() => {
    for (const socket of wss.clients) {
      if (!alive.has(socket)) {
        socket.terminate();
        continue;
      }
      alive.delete(socket);
      // The client comes back with a fresh token, so a blocked account can't stay connected.
      const person = people.get(socket);
      if (person && person.expiresAt < Date.now()) socket.close(4401);
      else socket.ping();
    }
  }, PING_MS);

  let stopped = false;
  let listener: Client | undefined;
  let again: ReturnType<typeof setTimeout> | undefined;
  const listen = async () => {
    // Prisma's address carries settings the pg driver doesn't know.
    const url = new URL(databaseUrl!);
    for (const name of ['schema', 'connect_timeout', 'pgbouncer', 'connection_limit', 'pool_timeout']) url.searchParams.delete(name);
    const client = new Client({ connectionString: url.toString(), keepAlive: true });
    listener = client;
    let ended = false;
    const retry = () => {
      if (ended) return;
      ended = true;
      client.end().catch(() => {});
      if (!stopped) again = setTimeout(listen, 5000);
    };
    client.on('error', retry);
    client.on('end', retry);
    client.on('notification', ({ payload }) => {
      let change: Change;
      try {
        change = JSON.parse(payload ?? '') as Change;
      } catch {
        return;
      }
      for (const [socket, person] of people) {
        const theirs = person.userId === change.userId || (!!change.gymId && person.gymIds.includes(change.gymId));
        if (theirs && socket.readyState === WebSocket.OPEN) socket.send('{"type":"changed"}');
      }
    });
    try {
      await client.connect();
      await client.query(`LISTEN ${CHANNEL}`);
      logger.info('live updates ready', { path: '/api/live' });
    } catch (err) {
      logger.errorWith('live updates could not listen to the database', err);
      retry();
    }
  };
  const ready = listen();

  return {
    ready,
    stop: async () => {
      stopped = true;
      clearInterval(heartbeat);
      clearTimeout(again);
      for (const socket of wss.clients) socket.terminate();
      wss.close();
      await listener?.end().catch(() => {});
    },
  };
};
