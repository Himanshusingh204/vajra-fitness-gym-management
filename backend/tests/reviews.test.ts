import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import { prisma } from '../src/utils/prisma';
import { seedAdmin, seedMember, seedSuperAdmin, authToken, authGet, authPost, authPut, authDelete, PASSWORD } from './helpers';

const publicReviews = (gymId: string, query = '') => request(app).get(`/api/reviews/gym/${gymId}${query}`);

describe('Gym reviews', () => {
  it('lets a member review once, edit it, and shows the rating in public', async () => {
    const { user: owner, gym } = await seedAdmin();
    const member = await seedMember(gym.id);
    await prisma.user.update({ where: { id: member.user.id }, data: { username: 'Radhika Menon' } });
    const other = await seedMember(gym.id);
    const token = await authToken(member.user);
    const path = `/api/reviews/gym/${gym.id}`;

    expect((await request(app).get(`/api/public/gyms/${gym.id}`)).body).toMatchObject({ ratingAvg: 0, ratingCount: 0 });
    expect((await authPut(token, path, { rating: 2, comment: 'Crowded' })).status).toBe(201);
    expect((await authPut(token, path, { rating: 4, comment: 'Better now' })).status).toBe(200);
    expect((await authPut(await authToken(other.user), path, { rating: 5 })).status).toBe(201);

    const res = await publicReviews(gym.id);
    expect(res.body).toMatchObject({ ratingAvg: 4.5, ratingCount: 2, stars: { 4: 1, 5: 1 }, pages: 1 });
    const mine = res.body.items.find((r: { rating: number }) => r.rating === 4);
    expect(mine).toMatchObject({ name: 'Radhika M.', comment: 'Better now' });
    expect(JSON.stringify(res.body)).not.toContain(member.user.email);
    expect(JSON.stringify(res.body)).not.toContain(member.user.id);

    expect((await request(app).get(`/api/public/gyms/${gym.id}`)).body).toMatchObject({ ratingAvg: 4.5, ratingCount: 2 });
    // One alert per review, not one per edit.
    expect(await prisma.notification.count({ where: { userId: owner.id, title: 'New review' } })).toBe(2);
  });

  it('refuses people who never trained there, and bad input', async () => {
    const { gym } = await seedAdmin();
    const { user: rival, gym: rivalGym } = await seedAdmin();
    const pending = await seedMember(gym.id, { status: 'PENDING' });
    const outsider = await seedMember(rivalGym.id);
    const member = await seedMember(gym.id);
    const path = `/api/reviews/gym/${gym.id}`;
    for (const u of [pending.user, outsider.user, rival]) {
      expect((await authPut(await authToken(u), path, { rating: 1 })).status).toBe(403);
    }
    const token = await authToken(member.user);
    for (const rating of [0, 6, 3.5]) expect((await authPut(token, path, { rating })).status).toBe(400);
    expect((await request(app).put(path).send({ rating: 5 })).status).toBe(401);
    expect((await publicReviews(gym.id, '?page=0')).status).toBe(400);
    expect(await prisma.gymReview.count()).toBe(0);
  });

  it('lets only this gym reply, and only the author or platform admin delete', async () => {
    const { user: owner, gym } = await seedAdmin();
    const { user: rival } = await seedAdmin();
    const member = await seedMember(gym.id);
    const token = await authToken(member.user);
    const { id } = (await authPut(token, `/api/reviews/gym/${gym.id}`, { rating: 1, comment: 'Broken treadmill' })).body;

    expect((await authPut(await authToken(rival), `/api/reviews/${id}/reply`, { reply: 'Hi' })).status).toBe(403);
    expect((await authPut(await authToken(owner), `/api/reviews/${id}/reply`, { reply: 'Fixed today.' })).status).toBe(200);
    expect((await publicReviews(gym.id)).body.items[0].reply).toBe('Fixed today.');
    expect(await prisma.notification.count({ where: { userId: member.user.id } })).toBe(1);

    expect((await authDelete(await authToken(owner), `/api/reviews/${id}`)).status).toBe(403);
    const admin = await seedSuperAdmin();
    expect((await authDelete(await authToken(admin), `/api/reviews/${id}`)).status).toBe(200);
    expect(await prisma.auditLog.count({ where: { action: 'REVIEW_REMOVED' } })).toBe(1);
    expect((await publicReviews(gym.id)).body.ratingCount).toBe(0);
  });

  it('saves gyms per person and clears reviews and saves with the account', async () => {
    const { gym } = await seedAdmin();
    const { gym: hidden } = await seedAdmin({ approved: false });
    const member = await seedMember(gym.id);
    const token = await authToken(member.user);
    expect((await authPut(token, `/api/saved-gyms/${gym.id}`, {})).status).toBe(200);
    expect((await authPut(token, `/api/saved-gyms/${gym.id}`, {})).status).toBe(200);
    expect((await authPut(token, `/api/saved-gyms/${hidden.id}`, {})).status).toBe(404);
    expect((await authGet(token, '/api/saved-gyms')).body.map((g: { id: string }) => g.id)).toEqual([gym.id]);
    expect((await authDelete(token, `/api/saved-gyms/${gym.id}`)).body).toEqual({ saved: false });

    await authPut(token, `/api/saved-gyms/${gym.id}`, {});
    await authPut(token, `/api/reviews/gym/${gym.id}`, { rating: 5 });
    expect((await authPost(token, '/api/auth/delete-account', { password: PASSWORD })).status).toBe(200);
    expect(await prisma.gymReview.count()).toBe(0);
    expect(await prisma.savedGym.count()).toBe(0);
  });

  it('keeps the gym list and gym page up when ratings cannot be read', async () => {
    const { gym } = await seedAdmin();
    const broken = vi.spyOn(prisma.gymReview, 'groupBy').mockRejectedValue(new Error('no such table') as never);
    const list = await request(app).get('/api/gym?paged=1&limit=12');
    const page = await request(app).get(`/api/public/gyms/${gym.id}`);
    expect(broken).toHaveBeenCalled();
    broken.mockRestore();
    expect(list.status).toBe(200);
    expect(list.body.items[0]).toMatchObject({ id: gym.id, ratingCount: 0 });
    expect(page.status).toBe(200);
  });
});
