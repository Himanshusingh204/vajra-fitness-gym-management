import { prisma } from '../utils/prisma';
import { logger } from '../utils/logger';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const CHUNK = 100; // Expo's limit per request

type Ticket = { status: 'ok' | 'error'; details?: { error?: string } };

// Best effort: the in-app notification is already saved, so a push failure is only logged.
export const sendPush = async (userIds: string[], content: { title: string; body: string; link?: string | null }) => {
  try {
    const tokens = await prisma.pushToken.findMany({ where: { userId: { in: userIds } }, select: { token: true } });
    for (let i = 0; i < tokens.length; i += CHUNK) {
      const chunk = tokens.slice(i, i + CHUNK);
      const res = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(
          chunk.map(({ token }) => ({
            to: token,
            title: content.title,
            body: content.body,
            sound: 'default',
            channelId: 'default',
            data: { link: content.link ?? null },
          })),
        ),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error(`Expo push replied ${res.status}`);
      const { data } = (await res.json()) as { data: Ticket[] };
      // The app was uninstalled or notifications were turned off.
      const gone = chunk.filter((_, n) => data[n]?.details?.error === 'DeviceNotRegistered').map((t) => t.token);
      if (gone.length) await prisma.pushToken.deleteMany({ where: { token: { in: gone } } });
    }
  } catch (err) {
    logger.errorWith('push notification failed', err);
  }
};
