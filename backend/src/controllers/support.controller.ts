import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth.middleware';
import { logAudit } from '../utils/audit';
import { prisma } from '../utils/prisma';

export const createTicket = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    const { subject, message, priority } = req.body;

    if (!subject || !message) {
      return res.status(400).json({ error: 'Subject and message are required' });
    }

    const ticket = await prisma.supportTicket.create({
      data: {
        subject,
        message,
        priority: priority || 'MEDIUM',
        status: 'OPEN',
        userId: userId!,
      },
    });

    await logAudit({
      action: 'SUPPORT_TICKET_CREATED',
      entity: 'SupportTicket',
      entityId: ticket.id,
      details: JSON.stringify({ subject }),
      userId: userId ?? null,
    });

    res.status(201).json(ticket);
  } catch {
    res.status(500).json({ error: 'Failed to create support ticket' });
  }
};

export const getMyTickets = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const tickets = await prisma.supportTicket.findMany({
      where: { userId },
      include: { messages: { select: { id: true, body: true, fromTeam: true, createdAt: true }, orderBy: { createdAt: 'asc' } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    res.json(tickets);
  } catch {
    res.status(500).json({ error: 'Failed to fetch tickets' });
  }
};

// The person who raised the ticket answers. That puts it back in the team's queue.
export const replyToTicket = async (req: AuthRequest, res: Response) => {
  const userId = req.user!.userId;
  const ticket = await prisma.supportTicket.findFirst({ where: { id: req.params.id as string, userId } });
  if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
  if (ticket.status === 'CLOSED') return res.status(409).json({ error: 'This ticket is closed. Please raise a new one.' });
  const [message] = await prisma.$transaction([
    prisma.ticketMessage.create({ data: { ticketId: ticket.id, userId, body: req.body.body }, select: { id: true, body: true, fromTeam: true, createdAt: true } }),
    prisma.supportTicket.update({ where: { id: ticket.id }, data: { status: 'OPEN' } }),
  ]);
  res.status(201).json(message);
};
