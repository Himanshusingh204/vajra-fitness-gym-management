import { describe, expect, it } from 'vitest';
import { prisma } from '../src/utils/prisma';
import { authGet as get, authPost, authPut, authToken, seedAdmin, seedMember, seedSubscription } from './helpers';

describe('Plan features', () => {
  it('keeps workout slips, training sessions and analytics to plans that list them', async () => {
    const { user, gym } = await seedAdmin();
    const { user: member, details } = await seedMember(gym.id);
    await seedSubscription(gym.id, 10, 10, 10);
    const owner = await authToken(user);
    const slip = { title: 'Push day', exercises: 'Bench press 3x10' };

    const refused = [
      await authPost(owner, `/api/workouts/member/${details.id}`, slip),
      await authPost(await authToken(member), '/api/bookings', {}),
      await get(owner, `/api/reports/gym/${gym.id}/analytics`),
    ];
    for (const res of refused) {
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FEATURE_NOT_ENTITLED');
    }
    // Looking back at old work, and everything else, stays open.
    expect((await get(owner, `/api/workouts/gym/${gym.id}`)).status).toBe(200);
    expect((await get(owner, `/api/reports/gym/${gym.id}/stats`)).status).toBe(200);

    const { gym: paidGym, user: paidUser } = await seedAdmin();
    const { details: paidMember } = await seedMember(paidGym.id);
    const paid = await seedSubscription(paidGym.id, 10, 10, 10);
    await prisma.saaSPlan.update({ where: { id: paid.planId }, data: { features: JSON.stringify(['workout-slips']) } });
    const paidOwner = await authToken(paidUser);
    expect((await authPost(paidOwner, `/api/workouts/member/${paidMember.id}`, slip)).status).toBe(201);
    expect((await get(paidOwner, `/api/reports/gym/${paidGym.id}/analytics`)).status).toBe(403);
  });

  it('saves the condition when equipment is added and changed', async () => {
    const { user, gym } = await seedAdmin();
    const token = await authToken(user);
    const added = await authPost(token, `/api/equipment/gym/${gym.id}`, { name: 'Rower', condition: 'DAMAGED' });
    expect(added.body.condition).toBe('DAMAGED');
    const changed = await authPut(token, `/api/equipment/${added.body.id}`, { condition: 'OPERATIONAL', purchaseDate: '' });
    expect(changed.body).toMatchObject({ name: 'Rower', condition: 'OPERATIONAL', purchaseDate: null });
  });
});
