import { Router, Request, Response, NextFunction } from 'express';
import {
  getPublicFaqs,
  getPublicTestimonials,
  getGymBranding,
  getPublicSiteContent,
  getPublicStats,
  getPublicGym,
  getPublicSite,
  getSitemap,
} from '../controllers/content.controller';
import { validate } from '../middlewares/validate.middleware';
import { prisma } from '../utils/prisma';
import { CDN_CACHE } from '../utils/cache';
import { publicGymParams } from '../utils/validators';

const router = Router();

const asyncHandler = (fn: Function) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

router.use((req, res, next) => {
  if (req.method === 'GET') res.set('Cache-Control', CDN_CACHE);
  next();
});

router.get('/faqs', asyncHandler(getPublicFaqs));
router.get('/testimonials', asyncHandler(getPublicTestimonials));
router.get('/gym-branding', asyncHandler(getGymBranding));
router.get('/site-content', asyncHandler(getPublicSiteContent));
router.get('/stats', asyncHandler(getPublicStats));
router.get('/gyms/:gymId', validate(publicGymParams, ['params']), asyncHandler(getPublicGym));
router.get('/sites/:slug', asyncHandler(getPublicSite));
// The platform facility list the gym application offers.
router.get('/facilities', asyncHandler(async (_req: Request, res: Response) => {
  res.json(await prisma.facility.findMany({ orderBy: { name: 'asc' }, select: { name: true, icon: true } }));
}));
// Served to crawlers as /sitemap.xml through a rewrite in vercel.json.
router.get('/sitemap.xml', asyncHandler(getSitemap));

export default router;
