import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth.middleware';
import { Prisma } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { canAccessGym } from '../utils/tenant';
import { logAudit } from '../utils/audit';
import { tallyXml, type TallyVoucher } from '../utils/tally';
import { toCsv, type Cell } from '../utils/csv';
import { buildReport, sendPdf } from '../utils/pdf';
import { APP_TIMEZONE, endOfDayIn, formatDay, formatDayTime, startOfDayIn } from '../utils/time';

const MAX_ROWS = 50_000;

// A long PDF is slow to build and nobody prints it; the CSV always has every row.
const MAX_PDF_ROWS = 2_000;

type Report<T> = {
  /** File name without the date and extension. */
  name: string;
  title: string;
  /** Printed at the top of the PDF, normally the gym. */
  heading: string;
  period?: string;
  rows: T[];
  columns: {
    label: string;
    value: (row: T) => Cell | Prisma.Decimal;
    money?: boolean;
    /** Share of the PDF width. Columns without it are only in the CSV. */
    pdf?: number;
  }[];
  totals?: [string, number][];
  audit: { entity: string; entityId?: string };
};

const rupees = (n: number) => n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const label = (value: string | null | undefined) => (value ?? '').replace(/_/g, ' ');
const sum = <T>(rows: T[], amount: (row: T) => Prisma.Decimal) => rows.reduce((n, r) => n.plus(amount(r)), new Prisma.Decimal(0)).toNumber();

// The same rows as a spreadsheet or a printable page, by the extension asked for.
const sendReport = async <T>(req: AuthRequest, res: Response, report: Report<T>) => {
  const { name, columns, rows, audit } = report;
  const pdf = req.path.endsWith('.pdf');
  await logAudit({
    action: pdf ? 'EXPORT_PDF' : 'EXPORT_CSV',
    entity: audit.entity,
    entityId: audit.entityId ?? null,
    details: `${name}: ${rows.length} rows`,
    userId: req.user?.userId ?? null,
    ipAddress: req.ip ?? null,
  });
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: APP_TIMEZONE }).format(new Date());

  if (pdf) {
    const shown = columns.filter((c) => c.pdf);
    const width = shown.reduce((n, c) => n + c.pdf!, 0);
    const text = (c: (typeof columns)[number], row: T) => {
      const value = c.value(row);
      if (value === null || value === undefined || value === '') return '-';
      return c.money ? rupees(Number(value)) : String(value);
    };
    sendPdf(res, `${name}-${today}.pdf`, (doc) =>
      buildReport(doc, {
        heading: report.heading,
        title: report.title,
        about: [['Period', report.period ?? 'All dates'], ['Records', String(rows.length)]],
        totals: (report.totals ?? []).map(([k, v]) => [k, `Rs. ${rupees(v)}`]),
        columns: shown.map((c) => ({ label: c.money ? `${c.label} (Rs.)` : c.label, width: c.pdf! / width, align: c.money ? 'right' : 'left' })),
        rows: rows.slice(0, MAX_PDF_ROWS).map((row) => shown.map((c) => text(c, row))),
        note: rows.length > MAX_PDF_ROWS ? `Only the first ${MAX_PDF_ROWS} records are printed. Download the CSV for all ${rows.length}.` : undefined,
      }), shown.length > 6 ? 'landscape' : 'portrait');
    return;
  }

  res.set({
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="${name}-${today}.csv"`,
    'Cache-Control': 'no-store',
  });
  res.send(toCsv([
    columns.map((c) => c.label),
    ...rows.map((row) => columns.map((c) => {
      const value = c.value(row);
      return value instanceof Prisma.Decimal ? value.toFixed(2) : value;
    })),
  ]));
};

const str = (v: unknown) => (typeof v === 'string' && v ? v : undefined);

// ?from=&to= as a date range; null when either is not a date.
const dateRange = (req: AuthRequest) => {
  const from = str(req.query.from);
  const to = str(req.query.to);
  if ([from, to].some((d) => d && Number.isNaN(Date.parse(d)))) return null;
  const range: { gte?: Date; lte?: Date } = {};
  if (from) range.gte = startOfDayIn(new Date(from));
  if (to) range.lte = endOfDayIn(new Date(to));
  return range;
};

// Booking dates are YYYY-MM-DD text, so they compare as strings.
const dayStrings = (req: AuthRequest) => {
  const from = str(req.query.from)?.slice(0, 10);
  const to = str(req.query.to)?.slice(0, 10);
  return { ...(from && { gte: from }), ...(to && { lte: to }) };
};

// Owner exports share the gym check; null means the reply is already sent.
const gymExport = async (req: AuthRequest, res: Response) => {
  const gymId = req.params.gymId as string;
  const gym = await prisma.gym.findUnique({ where: { id: gymId }, select: { name: true } });
  if (!gym) {
    res.status(404).json({ error: 'Gym not found' });
    return null;
  }
  if (!(await canAccessGym(req.user, gymId))) {
    res.status(403).json({ error: 'Unauthorized' });
    return null;
  }
  const range = dateRange(req);
  if (!range) {
    res.status(400).json({ error: 'from and to must be dates' });
    return null;
  }
  const { gte, lte } = range;
  const period = gte && lte ? `${formatDay(gte)} to ${formatDay(lte)}` : gte ? `From ${formatDay(gte)}` : lte ? `Up to ${formatDay(lte)}` : undefined;
  return { gymId, range, hasRange: !!period, heading: gym.name, ...(period && { period }) };
};

export const exportMembers = async (req: AuthRequest, res: Response) => {
  const ctx = await gymExport(req, res);
  if (!ctx) return;
  const status = str(req.query.status);
  const members = await prisma.memberDetails.findMany({
    where: { gymId: ctx.gymId, ...(status && { status }) },
    include: { user: { select: { username: true, email: true, phone: true } }, membershipPlan: { select: { name: true } } },
    orderBy: { joiningDate: 'desc' },
    take: MAX_ROWS,
  });
  await sendReport(req, res, {
    name: 'members',
    title: 'Members',
    heading: ctx.heading,
    rows: members,
    columns: [
      { label: 'Name', value: (m) => m.user.username, pdf: 20 },
      { label: 'Email', value: (m) => m.user.email, pdf: 26 },
      { label: 'Phone', value: (m) => m.user.phone, pdf: 14 },
      { label: 'Status', value: (m) => m.status, pdf: 11 },
      { label: 'Plan', value: (m) => m.membershipPlan?.name, pdf: 16 },
      { label: 'Joined', value: (m) => formatDay(m.joiningDate), pdf: 13 },
      { label: 'Gender', value: (m) => m.gender },
      { label: 'Date of birth', value: (m) => m.dateOfBirth && formatDay(m.dateOfBirth) },
      { label: 'Address', value: (m) => m.address },
      { label: 'Emergency contact', value: (m) => m.emergencyContact },
    ],
    audit: { entity: 'Member', entityId: ctx.gymId },
  });
};

export const exportFees = async (req: AuthRequest, res: Response) => {
  const ctx = await gymExport(req, res);
  if (!ctx) return;
  const status = str(req.query.status);
  const fees = await prisma.fee.findMany({
    where: { gymId: ctx.gymId, ...(status && { status }), ...(ctx.hasRange && { paymentDate: ctx.range }) },
    include: { member: { include: { user: { select: { username: true, email: true } } } } },
    orderBy: { paymentDate: 'desc' },
    take: MAX_ROWS,
  });
  await sendReport(req, res, {
    ...ctx,
    name: 'payments',
    title: 'Fee Payments',
    rows: fees,
    columns: [
      { label: 'Paid on', value: (f) => (f.status === 'PAID' || f.status === 'PARTIAL' ? formatDay(f.paymentDate) : ''), pdf: 12 },
      { label: 'Member', value: (f) => f.member.user.username, pdf: 20 },
      { label: 'Email', value: (f) => f.member.user.email },
      { label: 'Due date', value: (f) => formatDay(f.dueDate), pdf: 12 },
      { label: 'Status', value: (f) => f.status, pdf: 11 },
      { label: 'Method', value: (f) => label(f.paymentMethod), pdf: 12 },
      { label: 'Transaction', value: (f) => f.transactionId, pdf: 18 },
      { label: 'Discount', value: (f) => f.discount, money: true },
      { label: 'Tax', value: (f) => f.tax, money: true },
      { label: 'Amount', value: (f) => f.amount, money: true, pdf: 15 },
      { label: 'Notes', value: (f) => f.notes },
    ],
    totals: [
      ['Collected', sum(fees.filter((f) => f.status === 'PAID'), (f) => f.amount)],
      ['Not paid yet', sum(fees.filter((f) => f.status !== 'PAID'), (f) => f.amount)],
    ],
    audit: { entity: 'Fee', entityId: ctx.gymId },
  });
};

const paise = (amount: { toString(): string }) => Math.round(Number(amount.toString()) * 100);
const expenseLedger = (category: string) => `Gym ${category.charAt(0)}${category.slice(1).toLowerCase()}`;

// Paid fees as Receipt vouchers and expenses as Payment vouchers, ready for
// Tally's Import Data screen. Expenses don't record how they were paid, so they go against Cash.
export const exportTally = async (req: AuthRequest, res: Response) => {
  const ctx = await gymExport(req, res);
  if (!ctx) return;
  const [fees, expenses] = await Promise.all([
    prisma.fee.findMany({
      where: { gymId: ctx.gymId, status: 'PAID', ...(ctx.hasRange && { paymentDate: ctx.range }) },
      include: { member: { include: { user: { select: { username: true } } } } },
      orderBy: { paymentDate: 'asc' },
      take: MAX_ROWS,
    }),
    prisma.expense.findMany({
      where: { gymId: ctx.gymId, ...(ctx.hasRange && { date: ctx.range }) },
      orderBy: { date: 'asc' },
      take: MAX_ROWS,
    }),
  ]);

  const vouchers: TallyVoucher[] = [
    ...fees.filter((f) => paise(f.amount) > 0).map((f): TallyVoucher => {
      const total = paise(f.amount);
      const tax = paise(f.tax);
      return {
        id: f.id,
        type: 'Receipt',
        date: f.paymentDate,
        narration: `Membership fee from ${f.member.user.username}${f.transactionId ? `, ref ${f.transactionId}` : ''}`,
        lines: [
          { ledger: !f.paymentMethod || f.paymentMethod === 'CASH' ? 'Cash' : 'Gym Bank Account', paise: total },
          { ledger: 'Gym Membership Fees', paise: tax - total },
          ...(tax > 0 ? [{ ledger: 'Output GST', paise: -tax }] : []),
        ],
      };
    }),
    ...expenses.filter((e) => paise(e.amount) > 0).map((e): TallyVoucher => ({
      id: e.id,
      type: 'Payment',
      date: e.date,
      narration: e.description,
      lines: [{ ledger: expenseLedger(e.category), paise: paise(e.amount) }, { ledger: 'Cash', paise: -paise(e.amount) }],
    })),
  ];
  const ledgers = {
    Cash: 'Cash-in-Hand',
    'Gym Bank Account': 'Bank Accounts',
    'Gym Membership Fees': 'Direct Incomes',
    'Output GST': 'Duties & Taxes',
    ...Object.fromEntries(expenses.map((e) => [expenseLedger(e.category), 'Indirect Expenses'])),
  };

  await logAudit({
    action: 'EXPORT_TALLY',
    entity: 'Gym',
    entityId: ctx.gymId,
    details: `${vouchers.length} vouchers`,
    userId: req.user?.userId ?? null,
    ipAddress: req.ip ?? null,
  });
  res.set({
    'Content-Type': 'application/xml; charset=utf-8',
    'Content-Disposition': `attachment; filename="tally-${new Date().toISOString().slice(0, 10)}.xml"`,
    'Cache-Control': 'no-store',
  });
  res.send(tallyXml(ledgers, vouchers));
};

export const exportAttendance = async (req: AuthRequest, res: Response) => {
  const ctx = await gymExport(req, res);
  if (!ctx) return;
  const rows = await prisma.attendance.findMany({
    where: { gymId: ctx.gymId, ...(ctx.hasRange && { checkIn: ctx.range }) },
    include: {
      member: { include: { user: { select: { username: true } } } },
      staff: { include: { user: { select: { username: true } } } },
    },
    orderBy: { checkIn: 'desc' },
    take: MAX_ROWS,
  });
  await sendReport(req, res, {
    ...ctx,
    name: 'attendance',
    title: 'Attendance',
    rows,
    columns: [
      { label: 'Name', value: (a) => a.member?.user.username ?? a.staff?.user.username, pdf: 30 },
      { label: 'Type', value: (a) => (a.member ? 'Member' : 'Staff'), pdf: 12 },
      { label: 'Check in', value: (a) => formatDayTime(a.checkIn), pdf: 22 },
      { label: 'Check out', value: (a) => a.checkOut && formatDayTime(a.checkOut), pdf: 22 },
      { label: 'Status', value: (a) => a.status, pdf: 14 },
      { label: 'Source', value: (a) => a.source },
    ],
    audit: { entity: 'Attendance', entityId: ctx.gymId },
  });
};

export const exportExpenses = async (req: AuthRequest, res: Response) => {
  const ctx = await gymExport(req, res);
  if (!ctx) return;
  const category = str(req.query.category);
  const expenses = await prisma.expense.findMany({
    where: { gymId: ctx.gymId, ...(category && { category }), ...(ctx.hasRange && { date: ctx.range }) },
    orderBy: { date: 'desc' },
    take: MAX_ROWS,
  });
  await sendReport(req, res, {
    ...ctx,
    name: 'expenses',
    title: 'Expenses',
    rows: expenses,
    columns: [
      { label: 'Date', value: (e) => formatDay(e.date), pdf: 15 },
      { label: 'Category', value: (e) => label(e.category), pdf: 18 },
      { label: 'Description', value: (e) => e.description, pdf: 47 },
      { label: 'Recurring', value: (e) => (e.isRecurring ? 'Yes' : 'No') },
      { label: 'Amount', value: (e) => e.amount, money: true, pdf: 20 },
      { label: 'Notes', value: (e) => e.notes },
    ],
    totals: [['Spent', sum(expenses, (e) => e.amount)]],
    audit: { entity: 'Expense', entityId: ctx.gymId },
  });
};

export const exportBookings = async (req: AuthRequest, res: Response) => {
  const ctx = await gymExport(req, res);
  if (!ctx) return;
  const status = str(req.query.status);
  const bookings = await prisma.booking.findMany({
    where: { gymId: ctx.gymId, ...(status && { status }), ...(ctx.hasRange && { date: dayStrings(req) }) },
    include: { user: { select: { username: true, email: true } }, trainer: { select: { username: true } } },
    orderBy: [{ date: 'desc' }, { time: 'desc' }],
    take: MAX_ROWS,
  });
  await sendReport(req, res, {
    ...ctx,
    name: 'bookings',
    title: 'Training Bookings',
    rows: bookings,
    columns: [
      { label: 'Date', value: (b) => b.date, pdf: 14 },
      { label: 'Time', value: (b) => b.time, pdf: 12 },
      { label: 'Member', value: (b) => b.user.username, pdf: 28 },
      { label: 'Email', value: (b) => b.user.email },
      { label: 'Trainer', value: (b) => b.trainer.username, pdf: 28 },
      { label: 'Status', value: (b) => b.status, pdf: 18 },
      { label: 'Notes', value: (b) => b.notes },
    ],
    audit: { entity: 'Booking', entityId: ctx.gymId },
  });
};

export const exportMemberships = async (req: AuthRequest, res: Response) => {
  const ctx = await gymExport(req, res);
  if (!ctx) return;
  const memberships = await prisma.membership.findMany({
    where: { gymId: ctx.gymId, ...(ctx.hasRange && { startDate: ctx.range }) },
    include: { member: { include: { user: { select: { username: true, email: true, phone: true } } } }, plan: { select: { name: true } } },
    orderBy: { startDate: 'desc' },
    take: MAX_ROWS,
  });
  await sendReport(req, res, {
    ...ctx,
    name: 'memberships',
    title: 'Memberships',
    rows: memberships,
    columns: [
      { label: 'Member', value: (m) => m.member.user.username, pdf: 20 },
      { label: 'Email', value: (m) => m.member.user.email },
      { label: 'Phone', value: (m) => m.member.user.phone, pdf: 14 },
      { label: 'Plan', value: (m) => m.plan?.name, pdf: 16 },
      { label: 'Starts', value: (m) => formatDay(m.startDate), pdf: 12 },
      { label: 'Ends', value: (m) => formatDay(m.endDate), pdf: 12 },
      { label: 'Status', value: (m) => m.status, pdf: 12 },
      { label: 'Payment', value: (m) => m.paymentStatus, pdf: 11 },
      { label: 'Discount', value: (m) => m.discount, money: true },
      { label: 'Amount', value: (m) => m.finalAmount, money: true, pdf: 14 },
    ],
    totals: [['Membership value', sum(memberships.filter((m) => m.status !== 'CANCELLED'), (m) => m.finalAmount)]],
    audit: { entity: 'Membership', entityId: ctx.gymId },
  });
};

export const exportEnquiries = async (req: AuthRequest, res: Response) => {
  const ctx = await gymExport(req, res);
  if (!ctx) return;
  const enquiries = await prisma.enquiry.findMany({
    where: { gymId: ctx.gymId, ...(ctx.hasRange && { date: ctx.range }) },
    orderBy: { date: 'desc' },
    take: MAX_ROWS,
  });
  await sendReport(req, res, {
    ...ctx,
    name: 'enquiries',
    title: 'Enquiries',
    rows: enquiries,
    columns: [
      { label: 'Date', value: (e) => formatDay(e.date), pdf: 14 },
      { label: 'Name', value: (e) => e.name, pdf: 24 },
      { label: 'Phone', value: (e) => e.phone, pdf: 17 },
      { label: 'Email', value: (e) => e.email },
      { label: 'Source', value: (e) => label(e.source), pdf: 15 },
      { label: 'Status', value: (e) => e.status, pdf: 15 },
      { label: 'Follow up', value: (e) => e.followUpDate && formatDay(e.followUpDate), pdf: 15 },
      { label: 'Notes', value: (e) => e.notes },
    ],
    audit: { entity: 'Enquiry', entityId: ctx.gymId },
  });
};

export const exportPayroll = async (req: AuthRequest, res: Response) => {
  const ctx = await gymExport(req, res);
  if (!ctx) return;
  const year = Number(str(req.query.year)) || undefined;
  const payslips = await prisma.payslip.findMany({
    where: { gymId: ctx.gymId, ...(year && { year }), ...(ctx.hasRange && { createdAt: ctx.range }) },
    include: { user: { select: { username: true, email: true } } },
    orderBy: [{ year: 'desc' }, { month: 'desc' }],
    take: MAX_ROWS,
  });
  await sendReport(req, res, {
    ...ctx,
    ...(year && !ctx.period && { period: String(year) }),
    name: 'payroll',
    title: 'Payroll',
    rows: payslips,
    columns: [
      { label: 'Period', value: (p) => `${p.year}-${String(p.month).padStart(2, '0')}`, pdf: 11 },
      { label: 'Employee', value: (p) => p.user.username, pdf: 24 },
      { label: 'Email', value: (p) => p.user.email },
      { label: 'Basic', value: (p) => p.basicSalary, money: true, pdf: 15 },
      { label: 'Bonuses', value: (p) => p.bonuses, money: true, pdf: 15 },
      { label: 'Deductions', value: (p) => p.deductions, money: true, pdf: 16 },
      { label: 'Net pay', value: (p) => p.netPay, money: true, pdf: 15 },
      { label: 'Status', value: (p) => p.status, pdf: 11 },
      { label: 'Paid on', value: (p) => p.paidAt && formatDay(p.paidAt) },
    ],
    totals: [
      ['Paid', sum(payslips.filter((p) => p.status === 'PAID'), (p) => p.netPay)],
      ['Still to pay', sum(payslips.filter((p) => p.status !== 'PAID'), (p) => p.netPay)],
    ],
    audit: { entity: 'Payslip', entityId: ctx.gymId },
  });
};

export const exportSales = async (req: AuthRequest, res: Response) => {
  const ctx = await gymExport(req, res);
  if (!ctx) return;
  const sales = await prisma.sale.findMany({
    where: { gymId: ctx.gymId, ...(ctx.hasRange && { createdAt: ctx.range }) },
    include: { items: { include: { product: { select: { name: true } } } } },
    orderBy: { createdAt: 'desc' },
    take: MAX_ROWS,
  });
  await sendReport(req, res, {
    ...ctx,
    name: 'sales',
    title: 'Product Sales',
    rows: sales,
    columns: [
      { label: 'Date', value: (s) => formatDayTime(s.createdAt), pdf: 20 },
      { label: 'Items', value: (s) => s.items.map((i) => `${i.product.name} x${i.quantity}`).join(', '), pdf: 45 },
      { label: 'Method', value: (s) => label(s.paymentMethod), pdf: 15 },
      { label: 'Discount', value: (s) => s.discount, money: true },
      { label: 'Tax', value: (s) => s.tax, money: true },
      { label: 'Amount', value: (s) => s.finalAmount, money: true, pdf: 20 },
      { label: 'Status', value: (s) => s.status },
    ],
    totals: [['Sold', sum(sales.filter((s) => s.status !== 'REFUNDED'), (s) => s.finalAmount)]],
    audit: { entity: 'Sale', entityId: ctx.gymId },
  });
};

export const exportStock = async (req: AuthRequest, res: Response) => {
  const ctx = await gymExport(req, res);
  if (!ctx) return;
  const products = await prisma.product.findMany({
    where: { gymId: ctx.gymId, isActive: true },
    include: { category: { select: { name: true } } },
    orderBy: { name: 'asc' },
    take: MAX_ROWS,
  });
  await sendReport(req, res, {
    name: 'stock',
    title: 'Stock List',
    heading: ctx.heading,
    rows: products,
    columns: [
      { label: 'Product', value: (p) => p.name, pdf: 30 },
      { label: 'SKU', value: (p) => p.sku, pdf: 15 },
      { label: 'Category', value: (p) => p.category?.name, pdf: 19 },
      { label: 'Stock', value: (p) => p.stock, pdf: 9 },
      { label: 'Minimum', value: (p) => p.minimumStock, pdf: 11 },
      { label: 'Purchase price', value: (p) => p.purchasePrice, money: true },
      { label: 'Selling price', value: (p) => p.sellingPrice, money: true, pdf: 20 },
      { label: 'Expiry', value: (p) => p.expiryDate && formatDay(p.expiryDate) },
    ],
    totals: [['Stock at cost', sum(products, (p) => p.purchasePrice.times(p.stock))]],
    audit: { entity: 'Product', entityId: ctx.gymId },
  });
};

export const exportEquipment = async (req: AuthRequest, res: Response) => {
  const ctx = await gymExport(req, res);
  if (!ctx) return;
  const equipment = await prisma.equipment.findMany({ where: { gymId: ctx.gymId }, orderBy: { name: 'asc' }, take: MAX_ROWS });
  await sendReport(req, res, {
    name: 'equipment',
    title: 'Equipment',
    heading: ctx.heading,
    rows: equipment,
    columns: [
      { label: 'Name', value: (e) => e.name, pdf: 28 },
      { label: 'Serial number', value: (e) => e.serialNumber, pdf: 17 },
      { label: 'Location', value: (e) => e.location, pdf: 14 },
      { label: 'Condition', value: (e) => e.condition, pdf: 15 },
      { label: 'Bought', value: (e) => e.purchaseDate && formatDay(e.purchaseDate) },
      { label: 'Warranty until', value: (e) => e.warrantyExpiry && formatDay(e.warrantyExpiry), pdf: 14 },
      { label: 'Cost', value: (e) => e.purchaseCost, money: true, pdf: 15 },
      { label: 'Notes', value: (e) => e.notes },
    ],
    totals: [['Purchase cost', sum(equipment.filter((e) => e.purchaseCost), (e) => e.purchaseCost!)]],
    audit: { entity: 'Equipment', entityId: ctx.gymId },
  });
};

export const exportUsers = async (req: AuthRequest, res: Response) => {
  const role = str(req.query.role);
  const users = await prisma.user.findMany({
    where: role ? { role } : {},
    select: { username: true, email: true, phone: true, role: true, isActive: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
    take: MAX_ROWS,
  });
  await sendReport(req, res, {
    name: 'users',
    title: 'Users',
    heading: 'Kavach Fitness',
    rows: users,
    columns: [
      { label: 'Name', value: (u) => u.username, pdf: 23 },
      { label: 'Email', value: (u) => u.email, pdf: 30 },
      { label: 'Phone', value: (u) => u.phone, pdf: 15 },
      { label: 'Role', value: (u) => label(u.role), pdf: 13 },
      { label: 'Active', value: (u) => (u.isActive ? 'Yes' : 'No'), pdf: 7 },
      { label: 'Joined', value: (u) => formatDay(u.createdAt), pdf: 12 },
    ],
    audit: { entity: 'User' },
  });
};

export const exportGyms = async (req: AuthRequest, res: Response) => {
  const status = str(req.query.status);
  const gyms = await prisma.gym.findMany({
    where: status ? { status } : {},
    orderBy: { createdAt: 'desc' },
    take: MAX_ROWS,
  });
  await sendReport(req, res, {
    name: 'gyms',
    title: 'Gyms',
    heading: 'Kavach Fitness',
    rows: gyms,
    columns: [
      { label: 'Name', value: (g) => g.name, pdf: 22 },
      { label: 'City', value: (g) => g.city, pdf: 13 },
      { label: 'State', value: (g) => g.state },
      { label: 'Status', value: (g) => label(g.status), pdf: 13 },
      { label: 'Phone', value: (g) => g.phone, pdf: 15 },
      { label: 'Email', value: (g) => g.email, pdf: 25 },
      { label: 'GST number', value: (g) => g.gstNumber },
      { label: 'Created', value: (g) => formatDay(g.createdAt), pdf: 12 },
    ],
    audit: { entity: 'Gym' },
  });
};
