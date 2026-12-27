import { z } from 'zod';
import { dayKeyIn, endOfDayIn, startOfDayIn } from './time';
export { z };

// ---- Indian mobile number validation ----
// Accepts "XXXXXXXXXX" (10 digits) or "+91XXXXXXXXXX". Rejects:
//  - too short / too long / 20+ digit inputs
//  - alphabetic / special characters
//  - leading digits not valid for Indian mobile numbering (2-9)
//  - obviously fake repeated/sequential numbers
const INDIAN_MOBILE_RE = /^(\+?91[\s-]?)?([6-9]\d{9})$/;
const REJECT_PATTERNS = [/^(\d)\1{9}$/, /^(0123456789|1234567890|9876543210)$/];

const normalizeIndianMobile = (value: string): string | null => {
  const trimmed = value.replace(/[\s-]/g, '');
  const match = trimmed.match(INDIAN_MOBILE_RE);
  if (!match) return null;
  const local = match[2]!;
  if (REJECT_PATTERNS.some((re) => re.test(local))) return null;
  return local;
};

const indianPhone = (field = 'phone') =>
  z
    .string({ message: `${field} must be a string` })
    .trim()
    .min(10, `${field} must be a 10-digit Indian mobile number`)
    .max(16, `${field} must be a valid Indian mobile number`)
    .refine((v) => normalizeIndianMobile(v) !== null, {
      message: `${field} must be a valid Indian mobile number (10 digits, starting 6-9, +91 optional)`,
    });

const optionalIndianPhone = (field = 'phone') =>
  z
    .union([indianPhone(field), z.literal(''), z.literal(null)])
    .optional()
    .transform((v) => (v ? normalizeIndianMobile(v) : undefined));

// ---- Common field helpers ----
const email = z.string().trim().toLowerCase().email('A valid email is required').max(254);
const username = z
  .string()
  .trim()
  .min(2, 'Name must be at least 2 characters')
  .max(60, 'Name must be at most 60 characters')
  .regex(/^[^<>{}[\]\\^`;]*$/, 'Name contains invalid characters');
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128)
  .refine((p) => /[a-zA-Z]/.test(p) && /[0-9]/.test(p), {
    message: 'Password must contain at least one letter and one number',
  });
// ---- Date validators ----
// Basic validity: must parse to a real date.
const dateStr = z
  .string()
  .trim()
  .refine((s) => !Number.isNaN(Date.parse(s)), { message: 'Invalid date' });

// Past-or-today date (for paymentDate, startDate, DOB, etc.) — rejects future dates.
const pastOrTodayDate = z
  .string()
  .trim()
  .refine((s) => !Number.isNaN(Date.parse(s)), { message: 'Invalid date' })
  .refine((s) => {
    return new Date(s) <= endOfDayIn(new Date());
  }, { message: 'Date cannot be in the future' });

// Future date (for dueDate, membership end dates, expiry, etc.).
const futureDate = z
  .string()
  .trim()
  .refine((s) => !Number.isNaN(Date.parse(s)), { message: 'Invalid date' })
  .refine((s) => {
    return new Date(s) >= startOfDayIn(new Date());
  }, { message: 'Date must be today or in the future' });
const uuid = z.string().uuid('A valid id is required');

// zod's url() accepts any scheme, so javascript: and data: links would pass.
export const httpUrl = z
  .string()
  .trim()
  .url('A valid URL is required')
  .max(1000)
  .refine((v) => /^https?:\/\//i.test(v), { message: 'URL must start with http:// or https://' });

// Gym photos: an http(s) URL, or a path to an image we ship in frontend/public.
// Uploaded gallery photos are served from /api/images/<document id>.
export const imageRef = z.union([httpUrl, z.string().trim().regex(/^\/[\w-]+(\/[\w-]+)*\.(jpe?g|png|webp|avif)$/i), z.string().regex(/^\/api\/images\/[0-9a-f-]{36}$/)], {
  message: 'Image must be an http(s) URL',
});

// Pincode: exactly 6 digits, numeric only (India).
const pincode = z
  .string()
  .trim()
  .regex(/^[1-9][0-9]{5}$/, 'Pincode must be exactly 6 digits');

// Strips HTML/script content from free-text fields. This is a sanitization
// layer on top of zod; combined with React's escaping on the client it
// prevents stored-XSS via user-supplied names, addresses and notes.
const sanitize = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Must be at most ${max} characters`)
    .transform((v) => {
      // Repeat until stable: one pass turns "<<b>script>" into "<script>".
      let out = v;
      let prev: string;
      do {
        prev = out;
        out = out.replace(/<[^>]*>/g, '');
      } while (out !== prev);
      return out.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
    });

// ---- Re-usable schemas ----

// ---- URL param validators (used with validate(schema, ['params'])) ----
export const idParams = z.object({ id: uuid });
export const gymIdParams = z.object({ gymId: uuid });
// A gym's public address: its id, or a readable one ending in the first 8 characters of the id.
export const publicGymParams = z.object({ gymId: z.union([uuid, z.string().regex(/^[a-z0-9-]{1,120}-[0-9a-f]{8}$/, 'Unknown gym')]) });
export const memberIdParams = z.object({ memberId: uuid });
export const classIdParams = z.object({ classId: uuid });
export const productIdParams = z.object({ id: uuid });
export const userIdParams = z.object({ id: uuid });
export const faqIdParams = z.object({ id: uuid });
export const testimonialIdParams = z.object({ id: uuid });

// ---- Query string validators ----
export const dateRangeQuery = z
  .object({
    from: dateStr.optional(),
    to: dateStr.optional(),
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to, { message: 'from must be on or before to' });

export const statusQuery = z.object({
  status: z.enum(['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'ACTIVE', 'INACTIVE', 'EXPIRED', 'SUSPENDED', 'PAID', 'OVERDUE', 'PARTIAL']).optional(),
});

// Blocks the most common disposable/throwaway email providers at signup —
// doesn't stop a determined bad actor, but removes the near-zero-effort path
// (10-minute-mail-style services) that most scripted fake signups actually use.
const DISPOSABLE_EMAIL_DOMAINS = new Set([
  'mailinator.com', 'guerrillamail.com', 'guerrillamail.info', '10minutemail.com',
  'tempmail.com', 'temp-mail.org', 'throwawaymail.com', 'yopmail.com', 'trashmail.com',
  'fakeinbox.com', 'getnada.com', 'maildrop.cc', 'sharklasers.com', 'dispostable.com',
  'mintemail.com', 'mailnesia.com', 'discard.email', 'moakt.com', 'tempinbox.com',
]);

const registrationEmail = email.refine(
  (v) => !DISPOSABLE_EMAIL_DOMAINS.has(v.split('@')[1] ?? ''),
  { message: 'Disposable email addresses are not allowed — please use a permanent email address' },
);

// Indian GST number format: 2-digit state code, 10-char PAN, entity number,
// literal 'Z', checksum char — rejects obviously fake/garbage input rather
// than accepting any string up to 40 characters.
const gstNumber = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/, 'Enter a valid 15-character GST number')
  .optional()
  .nullable();

const RESERVED_HANDLES = ['admin', 'administrator', 'support', 'help', 'kavach', 'kavachfitness', 'official', 'owner', 'staff', 'system'];
// Unique username. Lower-cased so Asha and asha are the same person.
const handle = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z][a-z0-9_]{2,19}$/, 'Use 3 to 20 letters, numbers or _, starting with a letter')
  .refine((v) => !RESERVED_HANDLES.includes(v), 'This username is not available');

export const registerVendorSchema = z.object({
  username,
  handle: handle.optional(),
  email: registrationEmail,
  password,
  gymName: sanitize(120).pipe(z.string().min(2, 'Gym name must be at least 2 characters')),
  address: sanitize(300).pipe(z.string().min(3, 'Address must be at least 3 characters')),
  city: sanitize(80).pipe(z.string().min(2, 'City must be at least 2 characters')),
  state: sanitize(80).pipe(z.string().min(2, 'State must be at least 2 characters')),
  pincode: pincode.optional().nullable(),
  location: sanitize(300).optional().nullable(),
  gstNumber: z.union([gstNumber, z.literal('')]).optional().nullable(),
  phone: indianPhone().optional().or(z.literal('').transform(() => undefined)),
});

export const registerMemberSchema = z.object({
  username,
  handle: handle.optional(),
  email: registrationEmail,
  password,
  phone: optionalIndianPhone(),
  // Optional: a member can create an account without picking a gym yet and
  // join one later from their dashboard (see enrollMember).
  gymId: uuid.optional().nullable(),
  planId: uuid.optional().nullable(),
  preferredPaymentMethod: z.enum(['CASH', 'UPI', 'CARD', 'BANK_TRANSFER', 'OTHER']).optional().nullable(),
  referralCode: z.string().trim().max(40).optional(),
});

export const trainerInviteSchema = z.object({
  email,
  name: username.optional(),
});

export const acceptInviteSchema = z.object({
  token: z.string().min(16).max(200),
  name: username,
  password,
});

export const registerTrainerSchema = z.object({
  username,
  handle: handle.optional(),
  email: registrationEmail,
  password,
  phone: indianPhone().transform((v) => normalizeIndianMobile(v)!),
  gymId: uuid,
  specialization: sanitize(80).optional().nullable(),
  experienceYears: z.number().int().min(0).max(60).optional().nullable(),
  city: sanitize(80).optional().nullable(),
  bio: sanitize(600).optional().nullable(),
});

// Only the fields a user may change about themselves. strict() turns any
// extra key (role, email, isActive...) into a 400 instead of silently dropping it.
// Blank text is stored as null.
const optionalText = (max: number) => sanitize(max).transform((v) => v || null).nullable();

export const updateProfileSchema = z
  .object({
    username: username.optional(),
    // Accepted only while the account has none.
    handle: handle.optional(),
    // An empty string or null clears the number.
    phone: z
      .union([
        indianPhone().transform((v) => normalizeIndianMobile(v)!),
        z.literal('').transform(() => null),
        z.null(),
      ])
      .optional(),
    personal: z
      .object({
        gender: z.enum(['MALE', 'FEMALE', 'OTHER']).nullable(),
        dateOfBirth: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date of birth')
          .refine((v) => {
            const age = (Date.now() - new Date(v).getTime()) / (365.25 * 24 * 60 * 60 * 1000);
            return age >= 10 && age <= 110;
          }, 'Enter a valid date of birth')
          .transform((v) => new Date(v))
          .nullable(),
      })
      .partial()
      .strict()
      .optional(),
    trainer: z
      .object({
        specialization: optionalText(120),
        bio: optionalText(1000),
        city: optionalText(80),
        experienceYears: z.number().int().min(0).max(60).nullable(),
      })
      .partial()
      .strict()
      .optional(),
  })
  .strict()
  .refine((v) => Object.values(v).some((x) => x !== undefined), { message: 'Nothing to update' });

export const emailChangeSchema = z.object({
  email: registrationEmail,
  password: z.string().min(1, 'Enter your password').max(128),
});

export const loginSchema = z.object({
  // An email or a username.
  email: z.string().trim().toLowerCase().min(1, 'Enter your email or username').max(254),
  password: z.string().min(1).max(128),
  rememberMe: z.boolean().optional(),
  // Second step: an authenticator code or a recovery code.
  code: z.string().trim().min(6).max(20).optional(),
});

export const verifyEmailSchema = z.object({ token: z.string().min(16).max(200) });
export const twoFactorSetupSchema = z.object({ password: z.string().min(1, 'Enter your password').max(128) });
export const twoFactorCodeSchema = z.object({ code: z.string().trim().min(6, 'Enter the 6-digit code').max(20) });
export const twoFactorDisableSchema = twoFactorSetupSchema.extend(twoFactorCodeSchema.shape);

export const activateAccountSchema = z.object({
  token: z.string().trim().min(10).max(256),
  password,
});

export const forgotPasswordSchema = z.object({
  email: email,
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(10).max(256),
  newPassword: password,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: password,
});

export const planSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional().nullable(),
  duration: z.number().int().positive().max(3650),
  price: z.number().positive().max(1e7),
  gymId: uuid,
});

export const updatePlanSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional().nullable(),
  duration: z.number().int().positive().max(3650),
  price: z.number().positive().max(1e7),
  isActive: z.boolean().optional(),
});

const memberStatus = z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED', 'PENDING', 'EXPIRED', 'FROZEN']);

export const memberAddSchema = z.object({
  username,
  email,
  phone: optionalIndianPhone(),
  planId: uuid.optional().nullable(),
  status: memberStatus.optional(),
  branchId: uuid.optional().nullable(),
});

// Bulk CSV member import: raw CSV text with a username,email[,phone] header row.
export const memberImportSchema = z.object({
  csv: z.string().trim().min(1, 'CSV content is required'),
  planId: uuid.optional().nullable(),
});

export const updateMemberSchema = z.object({
  status: memberStatus.optional(),
  planId: uuid.optional().nullable(),
  branchId: uuid.optional().nullable(),
});

export const enrollSchema = z.object({
  gymId: uuid,
  planId: uuid.optional().nullable(),
  preferredPaymentMethod: z.enum(['CASH', 'UPI', 'CARD', 'BANK_TRANSFER', 'OTHER']).optional().nullable(),
});

// Staff marks attendance for either a member or a fellow staff member (one required).
export const markAttendanceSchema = z
  .object({
    memberId: uuid.optional(),
    staffId: uuid.optional(),
    // When they came in, for a check-in made without internet and sent later.
    checkIn: z.iso.datetime().optional(),
  })
  .refine((v) => v.memberId || v.staffId, { message: 'memberId or staffId is required' });

// Gym owners purchase a SaaS plan for their gym. Super Admins may pass gymId for another gym.
export const subscriptionPurchaseSchema = z.object({
  planId: uuid,
  billingCycle: z.enum(['MONTHLY', 'YEARLY']).optional(),
  paymentMethod: z.enum(['CASH', 'UPI', 'CARD', 'BANK_TRANSFER', 'OTHER']).optional(),
  gymId: uuid.optional(),
});

export const extendSubscriptionSchema = z.object({
  days: z.number().int().positive().max(3650),
});

export const cancelSubscriptionSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});

export const subscriptionChangePlanSchema = z.object({
  planId: uuid,
  gymId: uuid.optional(),
});

export const generateInvoiceSchema = z.object({
  subscriptionId: uuid,
});

const paymentMethod = z.enum(['CASH', 'UPI', 'CARD', 'BANK_TRANSFER', 'OTHER']).optional().nullable();

export const recordFeeSchema = z.object({
  memberId: uuid,
  amount: z.number().positive().max(1e8),
  paymentDate: pastOrTodayDate.optional(),
  dueDate: futureDate,
  status: z.enum(['PAID', 'PENDING', 'OVERDUE', 'PARTIAL']).optional(),
  paymentMethod,
  transactionId: z.string().trim().max(120).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  membershipId: uuid.optional().nullable(),
});

export const updateFeeStatusSchema = z.object({
  status: z.enum(['PAID', 'PENDING', 'OVERDUE', 'PARTIAL']),
  paymentMethod,
  transactionId: z.string().trim().max(120).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

// ---- Razorpay online payments ----
const razorpayId = z.string().trim().min(6).max(64).regex(/^[a-zA-Z0-9_]+$/);

export const checkoutSchema = z.object({
  feeId: uuid,
});

export const createOrderSchema = z.object({
  planId: uuid,
  gymId: uuid,
});

export const verifyPaymentSchema = z.object({
  orderId: razorpayId,
  paymentId: razorpayId,
  signature: z.string().trim().length(64),
});

export const refundPaymentSchema = z.object({
  feeId: uuid,
  amount: z.number().positive().finite().optional(),
  reason: z.string().trim().max(300).optional(),
});

export const createMembershipSchema = z.object({
  memberId: uuid,
  planId: uuid.optional().nullable(),
  startDate: pastOrTodayDate.optional(),
  discount: z.number().min(0).max(1e7).optional(),
  paymentStatus: z.enum(['PENDING', 'PAID', 'PARTIAL']).optional(),
  paymentMethod,
  transactionId: z.string().trim().max(120).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const renewMembershipSchema = z.object({
  membershipId: uuid,
  planId: uuid.optional().nullable(),
  discount: z.number().min(0).max(1e7).optional(),
  paymentStatus: z.enum(['PENDING', 'PAID', 'PARTIAL']).optional(),
  paymentMethod,
  transactionId: z.string().trim().max(120).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const staffAddSchema = z.object({
  username,
  email,
  phone: indianPhone('phone').optional().or(z.literal('').transform(() => undefined)),
  roleType: z.enum(['TRAINER', 'STAFF']),
  roleSpecifics: sanitize(80).pipe(z.string().min(2, 'Role specifics must be at least 2 characters')),
  branchId: uuid.optional().nullable(),
});

const money = z.number().min(0).max(1e7);
export const staffUpdateSchema = z
  .object({
    username: username.optional(),
    phone: indianPhone('phone').optional().or(z.literal('').transform(() => null)),
    // Position for staff, specialization for a trainer.
    roleSpecifics: sanitize(80).pipe(z.string().min(2, 'Enter at least 2 characters')).optional(),
    branchId: uuid.optional().nullable(),
    salary: money.optional().nullable(),
    hourlyRate: money.optional().nullable(),
  })
  .strict();

export const freezeSchema = z.object({ reason: sanitize(200).optional().nullable() });

// Whole hours between 6 am and 9 pm, up to three stretches a day. An empty list means every slot is open.
const openHour = z.number().int().min(6 * 60).max(21 * 60).multipleOf(60);
export const availabilitySchema = z.object({
  hours: z
    .array(z.object({ weekday: z.number().int().min(0).max(6), startMinute: openHour, endMinute: openHour }).refine((h) => h.startMinute < h.endMinute, { message: 'Closing time must be after opening time' }))
    .max(21),
});

export const ticketReplySchema = z.object({ body: sanitize(3000).pipe(z.string().min(2, 'Write a reply first')) });

export const supplierSchema = z.object({
  name: sanitize(120).pipe(z.string().min(2, 'Enter the supplier name')),
  phone: sanitize(20).optional().nullable(),
  email: email.optional().nullable().or(z.literal('').transform(() => null)),
  address: sanitize(300).optional().nullable(),
});

export const commissionSchema = z.object({ gymId: uuid.nullable(), percent: z.number().min(0).max(50) });

export const cancelPlanSchema = z.object({ reason: sanitize(500).optional().nullable() });

export const workoutSlipSchema = z.object({
  title: z.string().trim().max(120).optional().nullable(),
  exercises: z.string().trim().min(1).max(5000),
  validUntil: futureDate.optional().nullable(),
  trainerId: uuid.optional().nullable(),
});

export const enquirySchema = z.object({
  name: sanitize(100).pipe(z.string().min(2, 'Name must be at least 2 characters')),
  phone: indianPhone(),
  email: email.optional().nullable(),
  notes: sanitize(2000).optional().nullable(),
});

export const contactSchema = z.object({
  name: sanitize(100).pipe(z.string().min(2, 'Name must be at least 2 characters')),
  phone: optionalIndianPhone(),
  email,
  subject: sanitize(200).optional().nullable(),
  // Max 1000 words AND a hard 6000-char server-side cap (belt and braces).
  message: sanitize(6000).pipe(
    z
      .string()
      .min(5, 'Message must be at least 5 characters')
      .refine((v) => v.split(/\s+/).filter(Boolean).length <= 1000, {
        message: 'Message must not exceed 1000 words',
      }),
  ),
});

export const updateEnquirySchema = z.object({
  status: z.enum(['PENDING', 'CONVERTED', 'CLOSED']).optional(),
  notes: sanitize(2000).optional().nullable(),
});

export const ticketSchema = z.object({
  subject: sanitize(200).pipe(z.string().min(3, 'Subject must be at least 3 characters')),
  message: sanitize(3000).pipe(z.string().min(5, 'Message must be at least 5 characters')),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
});

export const ticketAdminSchema = z.object({
  status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
});

export const gymUpdateSchema = z.object({
  name: sanitize(120).pipe(z.string().min(2, 'Name must be at least 2 characters')).optional(),
  address: sanitize(300).pipe(z.string().min(3, 'Address must be at least 3 characters')).optional(),
  city: sanitize(80).pipe(z.string().min(2, 'City must be at least 2 characters')).optional(),
  state: sanitize(80).pipe(z.string().min(2, 'State must be at least 2 characters')).optional(),
  pincode: pincode.optional().nullable(),
  location: sanitize(300).optional().nullable(),
  gstNumber: z.string().trim().max(40).optional().nullable(),
  logoUrl: imageRef.optional().nullable(),
  imageUrl: imageRef.optional().nullable(),
  galleryUrls: z.array(imageRef).max(12, 'Up to 12 gallery photos').optional(),
  facilities: z.array(sanitize(60)).max(40).optional(),
  description: sanitize(2000).optional().nullable(),
  openingHours: sanitize(200).optional().nullable(),
  lat: z.number().finite().min(-90).max(90).optional().nullable(),
  lng: z.number().finite().min(-180).max(180).optional().nullable(),
  parking: sanitize(200).optional().nullable(),
  accessibility: sanitize(200).optional().nullable(),
  rules: sanitize(2000).optional().nullable(),
  phone: z
    .string()
    .trim()
    .regex(/^(\+?\d[\d\s-]{6,18}\d)?$/, 'Enter a valid phone number')
    .optional()
    .nullable(),
  email: z.union([email, z.literal('')]).optional().nullable(),
  // White-label branding
  brandColor: z
    .string()
    .trim()
    .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Brand color must be a hex value like #800020')
    .optional()
    .nullable(),
  tagline: sanitize(160).optional().nullable(),
  subdomain: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]([a-z0-9-]{1,28}[a-z0-9])?$/, 'Subdomain must be 3-30 characters: lowercase letters, numbers and hyphens')
    .optional()
    .nullable(),
  customDomain: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^(?=.{4,253}$)([a-z0-9-]+\.)+[a-z]{2,}$/, 'Custom domain must be a valid domain like gym.example.com')
    .optional()
    .nullable(),
}).refine((v) => (v.lat === undefined && v.lng === undefined) || (v.lat == null && v.lng == null && v.lat !== undefined && v.lng !== undefined) || (typeof v.lat === 'number' && typeof v.lng === 'number'), { message: 'Provide both latitude and longitude, or clear both', path: ['lat'] });

export const trainerApplicationsQuery = z.object({
  status: z.enum(['PENDING', 'REJECTED']).optional(),
});

export const trainerRejectSchema = z
  .object({
    reason: sanitize(500).optional().nullable(),
  })
  .default({});

export const userStatusSchema = z.object({
  isActive: z.boolean(),
});

// ---- Branches (multi-location support) ----
export const branchCreateSchema = z.object({
  name: sanitize(120).pipe(z.string().min(2, 'Branch name must be at least 2 characters')),
  address: sanitize(300).pipe(z.string().min(3, 'Address must be at least 3 characters')),
  city: sanitize(80).pipe(z.string().min(2, 'City must be at least 2 characters')),
  state: sanitize(80).pipe(z.string().min(2, 'State must be at least 2 characters')),
  phone: optionalIndianPhone(),
});

export const branchUpdateSchema = z.object({
  name: sanitize(120).pipe(z.string().min(2, 'Branch name must be at least 2 characters')).optional(),
  address: sanitize(300).pipe(z.string().min(3, 'Address must be at least 3 characters')).optional(),
  city: sanitize(80).pipe(z.string().min(2, 'City must be at least 2 characters')).optional(),
  state: sanitize(80).pipe(z.string().min(2, 'State must be at least 2 characters')).optional(),
  phone: optionalIndianPhone(),
  isActive: z.boolean().optional(),
});

export const branchRejectSchema = z.object({
  reason: sanitize(500).pipe(z.string().min(3, 'Please provide a reason')).optional(),
});

export const faqSchema = z.object({
  question: sanitize(300).pipe(z.string().min(3, 'Question must be at least 3 characters')),
  answer: sanitize(2000).pipe(z.string().min(3, 'Answer must be at least 3 characters')),
  category: sanitize(50).optional().nullable(),
  isActive: z.boolean().optional(),
  order: z.number().int().min(0).max(1000).optional(),
});

export const noticeSchema = z.object({
  title: sanitize(150).pipe(z.string().min(2, 'Title must be at least 2 characters')),
  content: sanitize(3000).pipe(z.string().min(2, 'Content must be at least 2 characters')),
});

const DAYS_90_MS = 90 * 24 * 60 * 60 * 1000;

export const reviewSchema = z.object({
  rating: z.number().int().min(1, 'Pick 1 to 5 stars').max(5, 'Pick 1 to 5 stars'),
  comment: sanitize(1000).optional().nullable(),
});
// An empty reply removes it.
export const reviewReplySchema = z.object({ reply: sanitize(1000) });
export const reviewPageQuery = z.object({ page: z.coerce.number().int().min(1).max(10000).default(1) });

export const reminderSchema = z
  .object({
    title: sanitize(100).pipe(z.string().min(2, 'Title must be at least 2 characters')),
    message: sanitize(1000).pipe(z.string().min(2, 'Message must be at least 2 characters')),
    audience: z.enum(['ALL', 'EXPIRING', 'FEES_DUE', 'SELECTED']),
    memberIds: z.array(uuid).max(500, 'Pick up to 500 members').default([]),
    sendEmail: z.boolean().default(false),
    sendWhatsApp: z.boolean().default(false),
    // Left out: send now.
    sendAt: z
      .string()
      .datetime({ offset: true })
      .refine((v) => Date.parse(v) > Date.now(), 'Pick a time in the future')
      .refine((v) => Date.parse(v) < Date.now() + DAYS_90_MS, 'Pick a time within the next 90 days')
      .optional()
      .nullable(),
  })
  .refine((v) => v.audience !== 'SELECTED' || v.memberIds.length > 0, { message: 'Pick at least one member', path: ['memberIds'] });

export const pushTokenSchema = z.object({
  token: z.string().max(200).regex(/^Expo(nent)?PushToken\[[^\]]+\]$/, 'Not an Expo push token'),
  platform: z.enum(['ios', 'android']),
});

export const removePushTokenSchema = pushTokenSchema.pick({ token: true });

export const deleteAccountSchema = z.object({ password: z.string().min(1, 'Enter your password').max(128) });

export const updateNoticeSchema = noticeSchema.partial();

export const updateFaqSchema = faqSchema.partial();

export const testimonialSchema = z.object({
  name: sanitize(100).pipe(z.string().min(2, 'Name must be at least 2 characters')),
  role: sanitize(100).pipe(z.string().min(2, 'Role must be at least 2 characters')),
  content: sanitize(1000).pipe(z.string().min(3, 'Content must be at least 3 characters')),
  imageUrl: httpUrl.optional().nullable(),
  gymName: sanitize(120).optional().nullable(),
  rating: z.number().int().min(1).max(5).optional(),
  featured: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export const updateTestimonialSchema = testimonialSchema.partial();

// ---- CMS: Site Content ----
export const siteContentSchema = z.object({
  key: z
    .string()
    .trim()
    .min(1, 'Key is required')
    .max(120, 'Key must be at most 120 characters')
    .regex(/^[a-z0-9_]+$/, 'Key must contain only lowercase letters, numbers, and underscores'),
  value: sanitize(5000),
  section: sanitize(50).optional().nullable(),
  isActive: z.boolean().optional(),
});

export const updateSiteContentSchema = siteContentSchema.partial();

// ---- Personal trainer bookings ----
const bookingTime = z
  .string()
  .regex(/^(0[6-9]|1\d|20):00$/, 'Choose an available hourly slot between 06:00 and 20:00');
const bookingDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date (YYYY-MM-DD)')
  .refine((s) => {
    const date = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === s;
  }, { message: 'Invalid date' });

export const createBookingSchema = z.object({
  trainerId: uuid,
  date: bookingDate,
  time: bookingTime,
  notes: z.string().trim().max(500).optional().nullable(),
});

export const rescheduleBookingSchema = z.object({ date: bookingDate, time: bookingTime });

export const slotsQuery = z.object({ trainerId: uuid, date: bookingDate });

export const updateBookingSchema = z.object({
  status: z.enum(['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED']),
});

// ---- Progress logging ----
export const progressSchema = z.object({
  weight: z.number().positive().max(500),
  height: z.number().positive().max(300).optional().nullable(),
  bodyFat: z.number().positive().max(100).optional().nullable(),
});

// ---- Daily tracker ----
export const dailyLogSchema = z.object({
  date: bookingDate.refine((s) => s <= dayKeyIn(new Date()), 'Date cannot be in the future'),
  // Fields left out keep what was saved before.
  steps: z.number().int().min(0).max(100_000).optional(),
  waterMl: z.number().int().min(0).max(20_000).optional(),
  sleepMinutes: z.number().int().min(0).max(1440).optional(),
  activeMinutes: z.number().int().min(0).max(1440).optional(),
});

export const trackerQuery = z.object({ days: z.coerce.number().int().min(1).max(90).optional() });

// ---- Nutrition plans ----
export const nutritionPlanSchema = z.object({
  title: z.string().trim().min(2).max(120),
  calories: z.number().int().positive().max(10000).optional().nullable(),
  meals: z
    .string()
    .max(8000)
    .refine((s) => {
      try {
        const v = JSON.parse(s);
        return Array.isArray(v);
      } catch {
        return false;
      }
    }, { message: 'meals must be a JSON array string' })
    .optional()
    .default('[]'),
});

// ---- Kavach SaaS plans (sold to gym owners) ----
export const saasPlanSchema = z.object({
  name: sanitize(100).pipe(z.string().min(2, 'Name must be at least 2 characters')),
  code: z
    .string()
    .trim()
    .min(2, 'Code must be at least 2 characters')
    .max(40)
    .regex(/^[A-Z0-9_]+$/, 'Code may only contain uppercase letters, digits and underscores'),
  description: sanitize(500).optional().nullable(),
  monthlyPrice: z.number().nonnegative().max(1e7).default(0),
  quarterlyPrice: z.number().nonnegative().max(1e7).default(0),
  halfYearlyPrice: z.number().nonnegative().max(1e7).default(0),
  yearlyPrice: z.number().nonnegative().max(1e7).default(0),
  currency: z.string().trim().min(3).max(3).default('INR'),
  maxGyms: z.number().int().nonnegative().max(1000).optional(),
  maxMembers: z.number().int().nonnegative().max(1e7).optional().nullable(),
  maxTrainers: z.number().int().nonnegative().max(1e6).optional().nullable(),
  maxStaff: z.number().int().nonnegative().max(1e6).optional().nullable(),
  maxBranches: z.number().int().nonnegative().max(1000).optional(),
  maxClasses: z.number().int().nonnegative().max(1e6).optional().nullable(),
  maxStorageMB: z.number().int().nonnegative().max(1e6).optional().nullable(),
  advancedReports: z.boolean().optional(),
  features: z.array(z.string().trim().min(1).max(200)).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(100000).optional(),
});

export const saasPlanUpdateSchema = saasPlanSchema.partial();

export const subscriptionSchema = z.object({
  gymId: uuid,
  planId: uuid,
  startDate: pastOrTodayDate.optional(),
});

export const subscriptionStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'PENDING', 'EXPIRED', 'SUSPENDED', 'CANCELLED']),
});

export const websiteRequestSchema = z.object({
  desiredSlug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]([a-z0-9-]{1,28}[a-z0-9])?$/, 'Use 3-30 lowercase letters, numbers or hyphens'),
  note: z.string().trim().max(500).optional(),
});

// ---- Referrals (gym admin) ----
export const referralCreateSchema = z.object({
  userId: uuid,
  referredUserId: uuid,
  rewardType: z.enum(['CREDIT', 'DISCOUNT', 'FREE_MONTH', 'FREE_DAYS', 'PT_SESSION']),
  rewardValue: z.coerce.number().nonnegative().max(1e7),
});

export const referralStatusSchema = z.object({
  status: z.enum(['PENDING', 'COMPLETED', 'REWARDED']),
});

// ---- Payroll ----
export const payslipCreateSchema = z.object({
  userId: uuid,
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
  basicSalary: z.coerce.number().nonnegative().max(1e8),
  bonuses: z.coerce.number().nonnegative().max(1e8).optional(),
  deductions: z.coerce.number().nonnegative().max(1e8).optional(),
  paymentMethod: paymentMethod,
  notes: sanitize(1000).optional().nullable(),
});

export const payslipStatusSchema = z.object({
  status: z.enum(['PENDING', 'PAID']),
  paymentMethod,
  transactionId: z.string().trim().max(120).optional().nullable(),
});

// ---- Gym onboarding ----
// Drafts save whatever the owner has typed so far; blanks are stored as null.
// The full checks run on submit (onboardingSubmitSchema).
const draftText = (max: number) => sanitize(max).transform((v) => v || null).optional().nullable();

export const onboardingPlanSchema = z.object({
  id: uuid.optional(),
  name: sanitize(100).pipe(z.string().min(2, 'Plan name must be at least 2 characters')),
  duration: z.number().int().positive().max(3650),
  price: z.number().positive().max(1e7),
  description: draftText(500),
});

export const onboardingDraftSchema = z.object({
  name: sanitize(120).optional(),
  category: draftText(60),
  description: draftText(2000),
  establishedYear: z.number().int().min(1900).max(new Date().getFullYear()).optional().nullable(),
  phone: z.union([indianPhone(), z.literal('').transform(() => null)]).optional().nullable(),
  email: z.union([email, z.literal('').transform(() => null)]).optional().nullable(),
  gstNumber: z.union([gstNumber, z.literal('').transform(() => null)]).optional().nullable(),
  address: sanitize(300).optional(),
  city: sanitize(80).optional(),
  state: sanitize(80).optional(),
  postalCode: z.union([pincode, z.literal('').transform(() => null)]).optional().nullable(),
  location: draftText(300),
  lat: z.number().min(-90).max(90).optional().nullable(),
  lng: z.number().min(-180).max(180).optional().nullable(),
  facilities: z.array(sanitize(60)).max(40).optional(),
  openingHours: draftText(200),
  parking: draftText(200),
  accessibility: draftText(200),
  rules: draftText(2000),
  imageUrl: imageRef.optional().nullable(),
  galleryUrls: z.array(imageRef).max(12, 'Up to 12 gallery photos').optional(),
  plans: z.array(onboardingPlanSchema).max(20, 'Up to 20 plans').optional(),
  details: z
    .object({
      ownerName: draftText(60),
      ownerRole: draftText(60),
      ownerPhone: z.union([indianPhone('Owner phone'), z.literal('').transform(() => null)]).optional().nullable(),
      businessName: draftText(120),
      businessType: draftText(60),
      website: z.union([httpUrl, z.literal('').transform(() => null)]).optional().nullable(),
      instagram: draftText(60),
      audience: z.enum(['EVERYONE', 'WOMEN_ONLY', 'MEN_ONLY', 'SEPARATE_HOURS']).optional().nullable(),
      areaSqft: z.number().int().min(50, 'Floor area must be at least 50 sq ft').max(1_000_000).optional().nullable(),
      capacity: z.number().int().min(1).max(10_000).optional().nullable(),
      trainerCount: z.number().int().min(0).max(500).optional().nullable(),
      safety: z.array(sanitize(60)).max(20).optional(),
    })
    .strict()
    .optional(),
});

export const onboardingSubmitSchema = z.object({
  name: z.string().trim().min(2, 'Add your gym name'),
  phone: z.string({ message: 'Add a phone number' }).refine((v) => normalizeIndianMobile(v) !== null, 'Enter a valid 10-digit mobile number'),
  address: z.string().trim().min(3, 'Add the street address'),
  city: z.string().trim().min(2, 'Add the city'),
  state: z.string().trim().min(2, 'Add the state'),
  postalCode: z.string({ message: 'Add the pincode' }).regex(/^[1-9][0-9]{5}$/, 'Pincode must be exactly 6 digits'),
  category: z.string({ message: 'Choose the type of gym' }).min(1, 'Choose the type of gym'),
  description: z.string({ message: 'Write a few lines about your gym' }).trim().min(30, 'Write at least 30 characters about your gym'),
  openingHours: z.string({ message: 'Add your opening hours' }).trim().min(3, 'Add your opening hours'),
  facilities: z.array(z.string()).min(1, 'Pick at least one facility'),
  galleryUrls: z.array(z.string()).min(3, 'Add at least 3 photos'),
  details: z.object({
    ownerName: z.string({ message: "Add the owner's full name" }),
    ownerRole: z.string({ message: 'Say what your role at the gym is' }),
    ownerPhone: z.string({ message: "Add the owner's phone number" }),
    businessType: z.string({ message: 'Choose the type of business' }),
    audience: z.string({ message: 'Say who the gym is for' }),
    areaSqft: z.number({ message: 'Add the floor area' }),
    capacity: z.number({ message: 'Add how many people fit at one time' }),
  }),
  plans: z.array(z.unknown()).min(1, 'Add at least one membership plan'),
});
