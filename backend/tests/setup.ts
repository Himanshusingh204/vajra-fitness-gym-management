// Runs in every test worker before the suite files. Resets the database before
// each test so suites are isolated from one another. Env vars are injected by
// vitest.config.ts (test.env) before this file runs.
import { prisma } from '../src/utils/prisma';

const TABLES = [
  'PaymentEvent',
  'ReconciliationIssue',
  'Job',
  'Document',
  'NutritionPlan',
  'ProgressLog',
  'Booking',
  'AuditLog',
  'SupportTicket',
  'Testimonial',
  'FAQ',
  'SiteContent',
  'Notice',
  'Enquiry',
  'Attendance',
  'WorkoutSlip',
  'GymSubscription',
  'SaaSPlan',
  'RefreshToken',
  'PasswordResetToken',
  'ActivationToken',
  'Notification',
  'Membership',
  'Fee',
  'StaffDetails',
  'TrainerDetails',
  'MemberDetails',
  'MembershipPlan',
  'Facility',
  'ApprovalEvent',
  'ApprovalRequest',
  'Gym',
  'User',
];

beforeEach(async () => {
  // One statement for all tables: a TRUNCATE per table took most of the suite's time.
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${TABLES.map((t) => `"${t}"`).join(', ')} CASCADE`);
});

afterAll(async () => {
  await prisma.$disconnect();
});
