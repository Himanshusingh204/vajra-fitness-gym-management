import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApiClient } from '../api/client';
import { ApiError, networkError } from '../api/errors';
import { createCopies } from './copies';
import type { Disk } from './disk';
import { createOutbox, type OutboxItem } from './outbox';

const memoryDisk = () => {
  const files = new Map<string, string>();
  const disk: Disk = {
    read: async (n) => files.get(n) ?? null,
    write: async (n, v) => void (v === null ? files.delete(n) : files.set(n, v)),
  };
  return { files, disk };
};
const item = (id: string, over: Partial<OutboxItem> = {}): OutboxItem => ({ id, kind: 'checkIn', label: id, path: '/x', body: {}, at: '2026-12-24T10:00:00.000Z', ...over });

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('saved copies', () => {
  const setup = (disk: Disk) => {
    const copies = createCopies(disk);
    const net = { fetch: async (): Promise<Response> => new Response(JSON.stringify(['Asha'])) };
    const reach: boolean[] = [];
    const tokens = { getAccess: () => 'a', setAccess: () => {}, getRefresh: async () => null, setRefresh: async () => {} };
    const api = createApiClient({ baseUrl: 'https://x/api', tokens, copies, onReach: (r) => reach.push(r), fetchImpl: () => net.fetch() });
    return { copies, net, api, reach };
  };
  const down = async () => { throw new TypeError('offline'); };

  it('answers from the last copy after a restart without internet', async () => {
    const { disk } = memoryDisk();
    const first = setup(disk);
    await first.api.get('/members');
    await vi.advanceTimersByTimeAsync(2000);

    const second = setup(disk);
    await second.copies.load();
    second.net.fetch = down;
    expect(await second.api.get('/members')).toEqual(['Asha']);
    expect(second.reach).toEqual([false]);
    await expect(second.api.get('/fees')).rejects.toMatchObject({ code: 'NETWORK' });
    await expect(second.api.request('GET', '/members', { copy: false })).rejects.toMatchObject({ code: 'NETWORK' });
    await expect(second.api.post('/members', {})).rejects.toMatchObject({ code: 'NETWORK' });
  });

  it('does not hide a refusal behind an old copy', async () => {
    const { api, net } = setup(memoryDisk().disk);
    await api.get('/members');
    net.fetch = async () => new Response('{"error":"Unauthorized"}', { status: 403 });
    await expect(api.get('/members')).rejects.toMatchObject({ status: 403 });
  });

  it('keeps nothing after sign-out, including an answer that arrives late', async () => {
    const { disk, files } = memoryDisk();
    const { api, net, copies } = setup(disk);
    await api.get('/members');
    let arrive!: (r: Response) => void;
    net.fetch = () => new Promise((resolve) => { arrive = resolve; });
    const late = api.get('/fees');
    copies.clear();
    arrive(new Response('[1]'));
    await late;
    await vi.advanceTimersByTimeAsync(5000);
    expect(files.size).toBe(0);
    expect(copies.get(' https://x/api/fees')).toBeUndefined();
  });
});

describe('outbox', () => {
  it('sends in order, stops while offline and survives a restart', async () => {
    const { disk } = memoryDisk();
    const box = createOutbox(disk);
    await box.open('u1');
    await box.add(item('a'));
    await box.add(item('b'));
    const sent: string[] = [];
    expect(await box.flush(async (i) => { if (i.id === 'b') throw networkError(); sent.push(i.id); })).toBe(1);

    const again = createOutbox(disk);
    await again.open('u1');
    expect(again.items().map((i) => i.id)).toEqual(['b']);
    expect(await again.flush(async (i) => sent.push(i.id))).toBe(1);
    expect(sent).toEqual(['a', 'b']);
    expect(again.items()).toEqual([]);
  });

  it('keeps refused changes with the reason, and sends the rest', async () => {
    const box = createOutbox(memoryDisk().disk);
    await box.open('u1');
    await box.add(item('refused', { kind: 'expense' }));
    await box.add(item('already in'));
    const send = vi.fn(async (i: OutboxItem) => { throw i.kind === 'expense' ? new ApiError(400, 'Bad category') : new ApiError(409, 'Already'); });
    await box.flush(send);
    expect(box.items()).toMatchObject([{ id: 'refused', error: 'Bad category' }]);
    await box.flush(send);
    expect(send).toHaveBeenCalledTimes(2);
    await box.retry('refused');
    expect(await box.flush(async () => {})).toBe(1);
  });

  it('keeps everything through a server error or a lapsed sign-in', async () => {
    const box = createOutbox(memoryDisk().disk);
    await box.open('u1');
    await box.add(item('a'));
    for (const status of [500, 503, 429, 401]) await box.flush(async () => { throw new ApiError(status, 'x'); });
    expect(box.items()).toMatchObject([{ id: 'a' }]);
    expect(box.items()[0]!.error).toBeUndefined();
  });

  it('never shows one person the changes of another', async () => {
    const box = createOutbox(memoryDisk().disk);
    await box.open('u1');
    await box.add(item('a'));
    box.close();
    await box.open('u2');
    expect(box.items()).toEqual([]);
    box.close();
    await box.open('u1');
    expect(box.items()).toHaveLength(1);
  });
});
