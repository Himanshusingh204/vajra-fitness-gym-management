import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth.middleware';
import { prisma } from '../utils/prisma';
import { canAccessGym } from '../utils/tenant';
import { logAudit } from '../utils/audit';
import { assertGymCapacity } from '../services/entitlements.service';
import { createNotification } from '../services/notification.service';

// =====================================================================
// CLASS / GROUP FITNESS CONTROLLER
// Routes: class.routes.ts
// Responsibilities: class CRUD, member booking with capacity + waitlist,
// booking cancellation (promotes the next waitlisted member).
// Tenant safety: gym ownership is verified on every read/write.
// =====================================================================

// List classes for a gym (public).
export const getClasses = async (req: AuthRequest, res: Response) => {
  try {
    const gymId = req.params.gymId as string;
    const { day, branchId } = req.query as { day?: string; branchId?: string };

    const gym = await prisma.gym.findUnique({ where: { id: gymId } });
    if (!gym) return res.status(404).json({ error: 'Gym not found' });

    if (branchId) {
      const branch = await prisma.branch.findFirst({ where: { id: branchId, gymId } });
      if (!branch) return res.status(400).json({ error: 'Branch does not belong to this gym' });
    }

    const where: any = { gymId, isActive: true };
    if (day) where.dayOfWeek = day;
    if (branchId) where.branchId = branchId;

    const classes = await prisma.gymClass.findMany({
      where,
      include: {
        trainer: { select: { id: true, user: { select: { id: true, username: true } } } },
        branch: { select: { id: true, name: true } },
        _count: { select: { bookings: { where: { status: 'BOOKED' } } } },
      },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });

    res.json(classes);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch classes' });
  }
};

// Create a class (gym owner / super admin).
export const createClass = async (req: AuthRequest, res: Response) => {
  try {
    const gymId = req.params.gymId as string;
    const { name, description, capacity, duration, dayOfWeek, startTime, endTime, location, trainerId, branchId, imageUrl } = req.body;

    const gym = await prisma.gym.findUnique({ where: { id: gymId } });
    if (!gym) return res.status(404).json({ error: 'Gym not found' });
    if (!(await canAccessGym(req.user, gymId))) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    // Validate trainer/branch belong to this gym (prevents cross-tenant references).
    if (trainerId) {
      const trainer = await prisma.trainerDetails.findFirst({ where: { id: trainerId, gymId, status: 'ACTIVE' } });
      if (!trainer) return res.status(400).json({ error: 'Trainer does not belong to this gym' });
    }
    if (branchId) {
      const branch = await prisma.branch.findFirst({ where: { id: branchId, gymId } });
      if (!branch) return res.status(400).json({ error: 'Branch does not belong to this gym' });
    }

    // Enforce class limit (unless super admin).
    if (req.user?.role !== 'SUPER_ADMIN') {
      try {
        await assertGymCapacity(gymId, { addClasses: 1 });
      } catch (err: any) {
        if (err?.name === 'EntitlementError') return res.status(402).json({ error: err.message.split(':')[2] });
        throw err;
      }
    }

    const gymClass = await prisma.gymClass.create({
      data: {
        gymId,
        name,
        description: description ?? null,
        capacity: capacity ?? 20,
        duration: duration ?? 60,
        dayOfWeek: dayOfWeek ?? null,
        startTime: startTime ?? null,
        endTime: endTime ?? null,
        location: location ?? null,
        trainerId: trainerId ?? null,
        branchId: branchId ?? null,
        imageUrl: imageUrl ?? null,
      },
      include: {
        trainer: { select: { id: true, user: { select: { id: true, username: true } } } },
      },
    });

    await logAudit({
      action: 'CLASS_CREATED',
      entity: 'GymClass',
      entityId: gymClass.id,
      details: JSON.stringify({ name, dayOfWeek }),
      userId: req.user?.userId ?? null,
    });

    res.status(201).json(gymClass);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create class' });
  }
};

// POST /api/classes/:classId/book — member books a class.
// If the class is full the member is placed on the waitlist (WAITLISTED).
export const bookClass = async (req: AuthRequest, res: Response) => {
  try {
    const classId = req.params.classId as string;
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const gymClass = await prisma.gymClass.findUnique({ where: { id: classId } });
    if (!gymClass || !gymClass.isActive) return res.status(404).json({ error: 'Class not found' });

    const member = await prisma.memberDetails.findUnique({ where: { userId_gymId: { userId, gymId: gymClass.gymId } } });
    if (!member) return res.status(403).json({ error: 'You can only book classes at your gym' });
    if (member.status !== 'ACTIVE') return res.status(403).json({ error: 'Only active members can book classes' });

    const result = await prisma.$transaction(async (tx) => {
      // Per-class lock: the count and the insert must see the same seats, or a burst overbooks.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`class:${classId}`}))`;
      const existing = await tx.classBooking.findUnique({
        where: { memberId_classId: { memberId: member.id, classId } },
      });
      if (existing && (existing.status === 'BOOKED' || existing.status === 'WAITLISTED')) return { existing };

      const currentBookings = await tx.classBooking.count({ where: { classId, status: 'BOOKED' } });
      // If capacity is reached, place the member on the waitlist instead of rejecting.
      const status = currentBookings >= gymClass.capacity ? 'WAITLISTED' : 'BOOKED';
      const booking = await tx.classBooking.upsert({
        where: { memberId_classId: { memberId: member.id, classId } },
        // Booking again joins the back of the waitlist.
        update: { status, createdAt: new Date() },
        create: { memberId: member.id, classId, status },
      });
      return { booking, position: currentBookings - gymClass.capacity + 1 };
    });

    if ('existing' in result) {
      const { existing } = result;
      return res.status(409).json({
        error: existing.status === 'BOOKED' ? 'You already have a booking for this class' : 'You are already on the waitlist for this class',
        waitlist: existing.status === 'WAITLISTED',
      });
    }
    const { booking, position } = result;
    if (booking.status === 'WAITLISTED') return res.status(201).json({ ...booking, waitlist: true, position });

    res.status(201).json(booking);
  } catch (error) {
    res.status(500).json({ error: 'Failed to book class' });
  }
};

// Cancel a class booking (self / gym owner / super admin).
// When a confirmed slot frees, the earliest waitlisted member is promoted.
// GET /api/classes/my-bookings: the member's open class bookings, across their gyms.
export const getMyClassBookings = async (req: AuthRequest, res: Response) => {
  const bookings = await prisma.classBooking.findMany({
    where: { member: { userId: req.user!.userId }, status: { in: ['BOOKED', 'WAITLISTED'] }, gymClass: { isActive: true } },
    select: { id: true, classId: true, status: true },
  });
  res.json(bookings);
};

export const cancelClassBooking = async (req: AuthRequest, res: Response) => {
  try {
    const bookingId = req.params.id as string;
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const booking = await prisma.classBooking.findUnique({
      where: { id: bookingId },
      include: { member: { select: { userId: true } }, gymClass: { select: { gymId: true, name: true } } },
    });
    if (!booking) return res.status(404).json({ error: 'Booking not found' });

    const isSelf = booking.member.userId === userId;
    const isGymOwner = await canAccessGym(req.user, booking.gymClass.gymId);

    if (!isSelf && !isGymOwner) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    // Cancel the booking; if it was a confirmed slot, promote the next waitlisted member.
    const { cancelled, promoted } = await prisma.$transaction(async (tx) => {
      // Same lock as bookClass, so a new booking can't take the seat being handed to the waitlist.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`class:${booking.classId}`}))`;
      const current = await tx.classBooking.findUniqueOrThrow({ where: { id: bookingId } });
      const cancelled = await tx.classBooking.update({ where: { id: bookingId }, data: { status: 'CANCELLED' } });

      // Only a confirmed seat frees capacity; cancelling a waitlist entry must not promote anyone.
      if (current.status === 'BOOKED') {
        const nextWaitlisted = await tx.classBooking.findFirst({
          where: { classId: booking.classId, status: 'WAITLISTED' },
          orderBy: { createdAt: 'asc' },
        });
        if (nextWaitlisted) {
          const promoted = await tx.classBooking.update({
            where: { id: nextWaitlisted.id },
            data: { status: 'BOOKED' },
            select: { member: { select: { userId: true } } },
          });
          return { cancelled, promoted };
        }
      }
      return { cancelled, promoted: null };
    });

    if (promoted) {
      await createNotification({
        userId: promoted.member.userId,
        type: 'SUCCESS',
        title: 'You have a spot',
        message: `A place opened up in ${booking.gymClass.name}. You are off the waitlist and booked in.`,
        link: '/dashboard/classes',
      });
    }

    res.json(cancelled);
  } catch (error) {
    res.status(500).json({ error: 'Failed to cancel booking' });
  }
};

// Update class (gym owner / super admin). Also validates trainer/branch belong to gym.
export const updateClass = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    const gymClass = await prisma.gymClass.findUnique({
      where: { id },
      include: { gym: { select: { ownerId: true } } },
    });
    if (!gymClass) return res.status(404).json({ error: 'Class not found' });
    if (!(await canAccessGym(req.user, gymClass.gymId))) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    const { name, description, capacity, duration, dayOfWeek, startTime, endTime, location, trainerId, branchId, isActive, imageUrl } = req.body;

    if (trainerId && trainerId !== gymClass.trainerId) {
      const trainer = await prisma.trainerDetails.findFirst({ where: { id: trainerId, gymId: gymClass.gymId, status: 'ACTIVE' } });
      if (!trainer) return res.status(400).json({ error: 'Trainer does not belong to this gym' });
    }
    if (branchId) {
      const branch = await prisma.branch.findFirst({ where: { id: branchId, gymId: gymClass.gymId } });
      if (!branch) return res.status(400).json({ error: 'Branch does not belong to this gym' });
    }

    const updated = await prisma.gymClass.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(description !== undefined ? { description } : {}),
        ...(capacity !== undefined ? { capacity } : {}),
        ...(duration !== undefined ? { duration } : {}),
        ...(dayOfWeek !== undefined ? { dayOfWeek } : {}),
        ...(startTime !== undefined ? { startTime } : {}),
        ...(endTime !== undefined ? { endTime } : {}),
        ...(location !== undefined ? { location } : {}),
        ...(trainerId !== undefined ? { trainerId } : {}),
        ...(branchId !== undefined ? { branchId } : {}),
        ...(isActive !== undefined ? { isActive } : {}),
        ...(imageUrl !== undefined ? { imageUrl } : {}),
      },
    });

    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update class' });
  }
};

// Delete class (gym owner / super admin).
export const deleteClass = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    const gymClass = await prisma.gymClass.findUnique({
      where: { id },
      include: { gym: { select: { ownerId: true } } },
    });
    if (!gymClass) return res.status(404).json({ error: 'Class not found' });
    if (!(await canAccessGym(req.user, gymClass.gymId))) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    await prisma.gymClass.delete({ where: { id } });
    res.json({ message: 'Class deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete class' });
  }
};

// GET /api/classes/:classId/bookings — list bookings for a class (gym owner / super admin).
export const getClassBookings = async (req: AuthRequest, res: Response) => {
  try {
    const classId = req.params.classId as string;

    // Tenant isolation: verify the caller owns the class's gym.
    const gymClass = await prisma.gymClass.findUnique({
      where: { id: classId },
      select: { id: true, gymId: true },
    });
    if (!gymClass) return res.status(404).json({ error: 'Class not found' });
    if (!(await canAccessGym(req.user, gymClass.gymId))) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    const bookings = await prisma.classBooking.findMany({
      where: { classId },
      include: { member: { include: { user: { select: { id: true, username: true, email: true, phone: true } } } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json(bookings);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch bookings' });
  }
};
