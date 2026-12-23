import { Request, Response } from 'express';
import { AuthRequest } from '../middlewares/auth.middleware';
import { prisma } from '../utils/prisma';
import { canAccessGym } from '../utils/tenant';
import { getOrSetJSON } from '../utils/cache';
import { notifyGymOwner } from '../services/notification.service';

// Get enquiries for a gym
export const getEnquiries = async (req: AuthRequest, res: Response) => {
  try {
    const gymId = req.params.gymId as string;
    
    const gym = await prisma.gym.findUnique({ where: { id: gymId } });
    if (!gym || !(await canAccessGym(req.user, gym.id))) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    // Frontend polls this every 30s — cache briefly so repeat polls hit
    // Redis instead of the DB (same pattern as gym-stats).
    const enquiries = await getOrSetJSON(`enquiries:${gymId}`, 15, () =>
      prisma.enquiry.findMany({
        where: { gymId },
        orderBy: { date: 'desc' }
      }),
    );
    res.json(enquiries);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch enquiries' });
  }
};

// Create a new enquiry (Walk-in or online)
export const createEnquiry = async (req: AuthRequest, res: Response) => {
  try {
    const gymId = req.params.gymId as string;
    const { name, phone, email, notes } = req.body;

    // Only accept enquiries for gyms that actually exist and are approved.
    const gym = await prisma.gym.findUnique({ where: { id: gymId } });
    if (!gym || gym.status !== 'APPROVED') {
      return res.status(404).json({ error: 'Gym not found' });
    }

    const enquiry = await prisma.enquiry.create({
      data: {
        gymId,
        name,
        phone,
        email,
        notes,
        status: 'PENDING',
        date: new Date()
      }
    });
    await notifyGymOwner({ gymId, type: 'INFO', title: 'New enquiry', message: `${name} sent an enquiry from your gym page.`, link: '/owner/enquiries' });
    res.status(201).json(enquiry);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create enquiry' });
  }
};

// Update an enquiry status (e.g. CONVERTED)
export const updateEnquiry = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    const { status, notes } = req.body;

    if (status && !['PENDING', 'CONVERTED', 'CLOSED'].includes(status)) {
      return res.status(400).json({ error: 'Invalid enquiry status' });
    }

    const enquiry = await prisma.enquiry.findUnique({ where: { id } });
    if (!enquiry) return res.status(404).json({ error: 'Enquiry not found' });
    if (!(await canAccessGym(req.user, enquiry.gymId))) return res.status(403).json({ error: 'Unauthorized' });

    const updated = await prisma.enquiry.update({
      where: { id },
      data: { status, notes }
    });
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update enquiry' });
  }
};

export const handleContactForm = async (req: Request, res: Response) => {
  try {
    const { name, phone, email, subject, message } = req.body;
    if (!name || !email || !message) {
      return res.status(400).json({ error: 'Name, email and message are required.' });
    }

    // Contact-form messages are addressed to the platform, NOT to a specific
    // gym. Store them in the dedicated non-tenant PlatformMessage model so an
    // anonymous submission can never pollute a tenant's enquiry pipeline.
    await prisma.platformMessage.create({
      data: {
        name,
        phone: phone || null,
        email,
        subject: subject || null,
        message,
        status: 'NEW',
      },
    });
    res.status(201).json({ message: 'Message received. We will get back to you soon.' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to send message.' });
  }
};
