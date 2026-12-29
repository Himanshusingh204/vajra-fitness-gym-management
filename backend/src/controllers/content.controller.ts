import { Request, Response } from 'express';
import { gymRatings } from '../services/review.service';
import { prisma } from '../utils/prisma';
import { FRONTEND_URL } from '../utils/env';
import { getOrSetJSON } from '../utils/cache';

export const getPublicFaqs = async (_req: Request, res: Response) => {
  try {
    const faqs = await prisma.fAQ.findMany({
      where: { isActive: true },
      orderBy: { order: 'asc' },
    });
    res.json(faqs);
  } catch {
    res.status(500).json({ error: 'Failed to fetch FAQs' });
  }
};

export const getPublicTestimonials = async (_req: Request, res: Response) => {
  try {
    const testimonials = await prisma.testimonial.findMany({
      where: { isActive: true },
      orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }],
      take: 12,
    });
    res.json(testimonials);
  } catch {
    res.status(500).json({ error: 'Failed to fetch testimonials' });
  }
};

export const getPublicSiteContent = async (_req: Request, res: Response) => {
  try {
    const entries = await prisma.siteContent.findMany({
      where: { isActive: true },
      orderBy: { key: 'asc' },
    });
    // Maintenance switches come this way, so an old answer must not be handed out for long.
    res.set('Cache-Control', 'public, max-age=0, s-maxage=30');
    res.json(entries);
  } catch {
    res.status(500).json({ error: 'Failed to fetch site content' });
  }
};

// Public, unauthenticated aggregate platform stats for marketing pages (home/about).
// Only safe aggregate counts are returned — no PII, no per-gym or per-user data.
export const getPublicStats = async (_req: Request, res: Response) => {
  try {
    const [gyms, members, trainers, allGymCities] = await Promise.all([
      prisma.gym.count({ where: { status: 'APPROVED' } }).catch(() => 0),
      prisma.memberDetails.count({ where: { status: 'ACTIVE', gym: { status: 'APPROVED' } } }).catch(() => 0),
      prisma.user.count({
        where: { role: 'TRAINER', isActive: true, trainerDetails: { status: 'ACTIVE', gym: { status: 'APPROVED' } } },
      }).catch(() => 0),
      prisma.gym.findMany({
        where: { status: 'APPROVED' },
        select: { city: true },
      }).catch(() => []),
    ]);

    const uniqueCities = new Set(allGymCities.map((g) => g.city?.trim()).filter(Boolean));

    res.json({
      gyms: gyms || 0,
      members: members || 0,
      trainers: trainers || 0,
      cities: uniqueCities.size || 0,
    });
  } catch (err) {
    console.error('Failed to fetch public stats:', err);
    res.json({ gyms: 0, members: 0, trainers: 0, cities: 0 });
  }
};

// Public gym page payload. Approved gyms only, and only what a visitor should see:
// no owner details, no GSTIN, no trainer contact details.
const fetchPublicGym = (where: { id: string } | { subdomain: string }) => {
  const key = 'id' in where ? where.id : `site:${where.subdomain}`;
  return getOrSetJSON(`public-gym:${key}`, 60, async () => {
    const row = await prisma.gym.findFirst({
      where: { ...where, status: 'APPROVED' },
      select: {
        id: true,
        name: true,
        tagline: true,
        address: true,
        city: true,
        state: true,
        location: true,
        lat: true,
        lng: true,
        parking: true,
        accessibility: true,
        rules: true,
        facilities: true,
        brandColor: true,
        imageUrl: true,
        logoUrl: true,
        galleryUrls: true,
        description: true,
        openingHours: true,
        phone: true,
        email: true,
        membershipPlans: {
          where: { isActive: true },
          orderBy: { price: 'asc' },
          select: { id: true, name: true, description: true, price: true, duration: true },
        },
        trainers: {
          where: { status: 'ACTIVE', user: { isActive: true } },
          orderBy: { joiningDate: 'asc' },
          select: { specialization: true, experienceYears: true, user: { select: { username: true } } },
        },
        branches: {
          where: { status: 'APPROVED', isActive: true },
          orderBy: { name: 'asc' },
          select: { id: true, name: true, address: true, city: true, phone: true },
        },
        classes: {
          where: { isActive: true },
          orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
          select: { id: true, name: true, dayOfWeek: true, startTime: true, endTime: true, duration: true, location: true },
        },
      },
    });
    if (!row) return null;

    const { membershipPlans, trainers, ...rest } = row;
    return {
      ...rest,
      ...(await gymRatings([row.id])).get(row.id)!,
      plans: membershipPlans.map((p) => ({ ...p, price: Number(p.price) })),
      trainerCount: trainers.length,
      trainers: trainers.map((t) => ({
        name: t.user.username,
        specialization: t.specialization,
        experienceYears: t.experienceYears,
      })),
    };
  });
};

export const getPublicGym = async (req: Request, res: Response) => {
  try {
    let id: string | undefined = req.params.gymId as string;
    // Readable address (iron-valley-gym-indore-7b986b86): only the id part counts, so old links survive a rename.
    const short = /-([0-9a-f]{8})$/.exec(id)?.[1];
    if (short) id = (await prisma.gym.findFirst({ where: { id: { startsWith: `${short}-` } }, select: { id: true } }))?.id;
    const gym = id ? await fetchPublicGym({ id }) : null;
    if (!gym) return res.status(404).json({ error: 'Gym not found' });
    res.json(gym);
  } catch {
    res.status(500).json({ error: 'Failed to fetch gym' });
  }
};

// GET /api/public/sites/:slug: same payload, looked up by approved subdomain.
export const getPublicSite = async (req: Request, res: Response) => {
  try {
    const gym = await fetchPublicGym({ subdomain: String(req.params.slug).toLowerCase() });
    if (!gym) return res.status(404).json({ error: 'Gym not found' });
    res.json(gym);
  } catch {
    res.status(500).json({ error: 'Failed to fetch gym' });
  }
};

const SITEMAP_PAGES = [
  '/',
  '/about',
  '/gyms',
  '/membership',
  '/subscription',
  '/contact',
  '/help',
  '/guide',
  '/docs',
  '/docs/what-is-kavach',
  '/docs/accounts-and-roles',
  '/docs/glossary',
  '/docs/joining-a-gym',
  '/docs/payments-and-receipts',
  '/docs/classes-and-training',
  '/docs/daily-tracker',
  '/docs/listing-a-gym',
  '/docs/managing-members',
  '/docs/fees-and-reports',
  '/docs/team',
  '/docs/subscriptions',
  '/docs/apps-and-offline',
  '/docs/security',
  '/docs/your-data',
  '/docs/how-it-works',
  '/download',
  '/list-your-gym',
  '/terms',
  '/privacy',
  '/refund',
  '/cookies',
  '/delete-account',
];

// Same as gymPath in frontend/src/utils/routes.ts.
const gymPath = (g: { id: string; name: string; city: string }) => {
  const words = `${g.name} ${g.city}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 100);
  return `/gyms/${words ? `${words}-${g.id.slice(0, 8)}` : g.id}`;
};

const escapeXml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

export const getSitemap = async (_req: Request, res: Response) => {
  try {
    const base = (process.env.PUBLIC_SITE_URL || 'https://vajra-fitness-gym-management.vercel.app').replace(/\/+$/, '');
    const gyms = await prisma.gym.findMany({
      where: { status: 'APPROVED' },
      select: { id: true, name: true, city: true, updatedAt: true },
      orderBy: { createdAt: 'asc' },
    });

    const urls = [
      ...SITEMAP_PAGES.map((path) => `  <url><loc>${escapeXml(base + path)}</loc></url>`),
      ...gyms.map(
        (g) => `  <url><loc>${escapeXml(base + gymPath(g))}</loc><lastmod>${g.updatedAt.toISOString()}</lastmod></url>`,
      ),
    ];
    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...urls,
      '</urlset>',
      '',
    ].join('\n');

    res.set('Content-Type', 'application/xml; charset=utf-8');
    res.set('Cache-Control', 'public, max-age=3600');
    res.send(xml);
  } catch {
    res.status(500).json({ error: 'Failed to build sitemap' });
  }
};

// Public white-label branding lookup. Resolves a gym by:
//   1. ?subdomain=<sub>   (e.g. ?subdomain=andheri)
//   2. ?domain=<host>     (exact customDomain match)
//   3. the request Host header (subdomain of FRONTEND_URL's host, or customDomain)
// Returns only branding-safe fields so a white-label portal can skin itself.
export const getGymBranding = async (req: Request, res: Response) => {
  try {
    const sub = String(req.query.subdomain || '').trim().toLowerCase();
    const domain = String(req.query.domain || '').trim().toLowerCase();
    const host = String(req.headers.host || '').split(':')[0]!.toLowerCase();

    const base = (() => {
      try { return new URL(FRONTEND_URL).hostname.toLowerCase(); } catch { return ''; }
    })();

    let where: { subdomain: string } | { customDomain: string } | undefined;
    if (sub) {
      where = { subdomain: sub };
    } else if (domain) {
      where = { customDomain: domain };
    } else if (host && base && host.endsWith(`.${base}`)) {
      const derived = host.slice(0, host.length - base.length - 1);
      if (derived && !derived.includes('.')) where = { subdomain: derived };
    } else if (host && base && host !== base) {
      // Exact custom-domain match (e.g. https://gym.example.com hits this API).
      where = { customDomain: host };
    }

    if (!where) return res.status(404).json({ error: 'No branding configured for this host' });

    const gym = await prisma.gym.findFirst({ where: { ...where, status: { not: 'SUSPENDED' } } });
    if (!gym) return res.status(404).json({ error: 'No branding configured for this host' });

    res.json({
      id: gym.id,
      name: gym.name,
      tagline: gym.tagline,
      logoUrl: gym.logoUrl,
      imageUrl: gym.imageUrl,
      brandColor: gym.brandColor,
      city: gym.city,
      state: gym.state,
      address: gym.address,
      facilities: gym.facilities,
      isApproved: gym.isApproved,
      subdomain: gym.subdomain,
      customDomain: gym.customDomain,
    });
  } catch {
    res.status(500).json({ error: 'Failed to fetch branding' });
  }
};
