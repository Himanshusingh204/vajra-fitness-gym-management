import PDFDocument from 'pdfkit';
import { Response } from 'express';
import { formatDay, formatDayTime } from './time';

const INK = '#111827';
const MUTED = '#6B7280';
const BRAND = '#800020';
const LINE = '#E5E7EB';
const STRIPE = '#F9FAFB';

export const sendPdf = (res: Response, filename: string, build: (doc: PDFKit.PDFDocument) => void, layout: 'portrait' | 'landscape' = 'portrait') => {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Cache-Control', 'no-store');
  // bufferPages lets us stamp "Page X of Y" once the page count is known.
  const doc = new PDFDocument({ size: 'A4', layout, margins: { top: 48, bottom: 60, left: 48, right: 48 }, bufferPages: true });
  doc.pipe(res);
  try {
    build(doc);
    addFooters(doc);
    doc.end();
  } catch {
    doc.destroy();
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to generate PDF' });
    }
  }
};

const addFooters = (doc: PDFKit.PDFDocument) => {
  const { start, count } = doc.bufferedPageRange();
  for (let i = start; i < start + count; i++) {
    doc.switchToPage(i);
    const { left, right, bottom } = doc.page.margins;
    const width = doc.page.width - left - right;
    const y = doc.page.height - bottom + 20;
    // the footer sits inside the bottom margin, which pdfkit would treat as overflow
    doc.page.margins.bottom = 0;
    doc.moveTo(left, y - 8).lineTo(left + width, y - 8).lineWidth(0.5).strokeColor(LINE).stroke();
    doc.font('Helvetica').fontSize(8).fillColor(MUTED);
    doc.text('Kavach Fitness · computer-generated document, no signature required', left, y, { width, lineBreak: false });
    doc.text(`Page ${i - start + 1} of ${count}`, left, y, { width, align: 'right', lineBreak: false });
    doc.page.margins.bottom = bottom;
  }
};

// Helvetica has no ₹ glyph, so amounts use "Rs."
const money = (n: number) =>
  `Rs. ${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fmtDate = (d: Date | null | undefined) => (d ? formatDay(d) : '-');

const contentWidth = (doc: PDFKit.PDFDocument) => doc.page.width - doc.page.margins.left - doc.page.margins.right;
const pageBottom = (doc: PDFKit.PDFDocument) => doc.page.height - doc.page.margins.bottom;

const drawHeader = (doc: PDFKit.PDFDocument, gymName: string, title: string) => {
  const left = doc.page.margins.left;
  const top = doc.page.margins.top;
  const width = contentWidth(doc);

  doc.font('Helvetica-Bold').fontSize(9).fillColor(BRAND).text('KAVACH FITNESS', left, top, { characterSpacing: 1.5 });
  doc.font('Helvetica-Bold').fontSize(18).fillColor(INK).text(gymName, left, top + 14, { width: width * 0.6 });
  const nameBottom = doc.y;

  doc.font('Helvetica-Bold').fontSize(14).fillColor(INK).text(title, left, top + 14, { width, align: 'right' });
  doc.font('Helvetica').fontSize(9).fillColor(MUTED)
    .text(`Generated ${formatDayTime(new Date())}`, left, doc.y + 2, { width, align: 'right' });

  const y = Math.max(nameBottom, doc.y) + 10;
  doc.rect(left, y, width, 2).fill(BRAND);
  doc.x = left;
  doc.y = y + 18;
};

type Field = [string, string];

const fieldBlock = (doc: PDFKit.PDFDocument, heading: string, fields: Field[], x: number, y: number, width: number) => {
  doc.font('Helvetica-Bold').fontSize(8).fillColor(MUTED).text(heading.toUpperCase(), x, y, { width, characterSpacing: 1 });
  doc.y += 4;
  for (const [label, value] of fields) {
    const rowY = doc.y;
    doc.font('Helvetica').fontSize(9).fillColor(MUTED).text(label, x, rowY, { width: 85 });
    const labelBottom = doc.y;
    doc.font('Helvetica').fontSize(10).fillColor(INK).text(value, x + 85, rowY, { width: width - 85 });
    doc.y = Math.max(doc.y, labelBottom) + 3;
  }
  return doc.y;
};

// Side-by-side blocks of labelled fields, e.g. "Billed to" next to "Receipt details".
const fieldColumns = (doc: PDFKit.PDFDocument, blocks: Array<{ heading: string; fields: Field[] }>) => {
  const left = doc.page.margins.left;
  const gap = 24;
  const colWidth = (contentWidth(doc) - gap * (blocks.length - 1)) / blocks.length;
  const top = doc.y;
  const bottom = Math.max(...blocks.map((b, i) => fieldBlock(doc, b.heading, b.fields, left + i * (colWidth + gap), top, colWidth)));
  doc.x = left;
  doc.y = bottom + 16;
};

// width is a fraction of the content width
export type Column = { label: string; width: number; align?: 'left' | 'right' | 'center' };

const drawTable = (doc: PDFKit.PDFDocument, columns: Column[], rows: string[][], total?: [string, string]) => {
  const left = doc.page.margins.left;
  const width = contentWidth(doc);
  const pad = 6;
  const widths = columns.map((c) => c.width * width);

  const rowHeight = (cells: string[], font: string) => {
    doc.font(font).fontSize(9);
    return Math.max(...cells.map((c, i) => doc.heightOfString(c, { width: widths[i]! - pad * 2 }))) + pad * 2;
  };

  const drawRow = (cells: string[], font: string, color: string, fill?: string) => {
    const h = rowHeight(cells, font);
    const y = doc.y;
    if (fill) doc.rect(left, y, width, h).fill(fill);
    let x = left;
    cells.forEach((cell, i) => {
      doc.font(font).fontSize(9).fillColor(color)
        .text(cell, x + pad, y + pad, { width: widths[i]! - pad * 2, align: columns[i]!.align ?? 'left' });
      x += widths[i]!;
    });
    doc.y = y + h;
  };

  const drawHead = () => drawRow(columns.map((c) => c.label), 'Helvetica-Bold', '#FFFFFF', INK);

  drawHead();
  rows.forEach((cells, i) => {
    if (doc.y + rowHeight(cells, 'Helvetica') > pageBottom(doc)) {
      doc.addPage();
      drawHead();
    }
    drawRow(cells, 'Helvetica', INK, i % 2 ? STRIPE : undefined);
    doc.moveTo(left, doc.y).lineTo(left + width, doc.y).lineWidth(0.5).strokeColor(LINE).stroke();
  });

  if (total) {
    // label goes in the second-to-last column, amount in the last
    const cells = columns.map((_, i) => (i === columns.length - 2 ? total[0] : i === columns.length - 1 ? total[1] : ''));
    if (doc.y + rowHeight(cells, 'Helvetica-Bold') > pageBottom(doc)) doc.addPage();
    doc.rect(left, doc.y, width, 1).fill(INK);
    drawRow(cells, 'Helvetica-Bold', INK, '#F3F4F6');
  }
  doc.x = left;
  doc.y += 16;
};

const note = (doc: PDFKit.PDFDocument, text: string) => {
  doc.font('Helvetica').fontSize(9).fillColor(MUTED).text(text, doc.page.margins.left, doc.y, { width: contentWidth(doc) });
};

export const parseExercises = (raw: string): string[] => {
  const trimmed = (raw || '').trim();
  if (!trimmed) return [];
  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      return parsed.map((item) =>
        typeof item === 'string' ? item : typeof item?.exercise === 'string' ? item.exercise : JSON.stringify(item)
      );
    }
  } catch {
    // fall through to text parsing
  }
  return trimmed
    .split(/\r?\n|,/)
    .map((s) => s.trim())
    .filter(Boolean);
};

type ReceiptData = {
  feeId: string;
  amount: number;
  paymentDate: Date;
  dueDate: Date;
  status: string;
  paymentMethod?: string | null;
  transactionId?: string | null;
  notes?: string | null;
  gymName: string;
  gymAddress?: string | null;
  gymGst?: string | null;
  memberName: string;
  memberEmail?: string | null;
  memberPhone?: string | null;
};

export const buildFeeReceipt = (doc: PDFKit.PDFDocument, data: ReceiptData) => {
  drawHeader(doc, data.gymName, 'Fee Receipt');

  const member: Field[] = [['Name', data.memberName]];
  if (data.memberEmail) member.push(['Email', data.memberEmail]);
  if (data.memberPhone) member.push(['Phone', data.memberPhone]);

  const receipt: Field[] = [
    ['Receipt No.', data.feeId.slice(0, 8).toUpperCase()],
    ['Status', data.status],
  ];
  if (data.transactionId) receipt.push(['Transaction ID', data.transactionId]);
  if (data.gymAddress) receipt.push(['Gym address', data.gymAddress]);
  if (data.gymGst) receipt.push(['GSTIN', data.gymGst]);

  fieldColumns(doc, [
    { heading: 'Billed to', fields: member },
    { heading: 'Receipt details', fields: receipt },
  ]);

  const paid = data.status === 'PAID';
  drawTable(
    doc,
    [
      { label: 'Description', width: 0.36 },
      { label: 'Due date', width: 0.15 },
      { label: 'Paid on', width: 0.15 },
      { label: 'Method', width: 0.14 },
      { label: 'Amount', width: 0.2, align: 'right' },
    ],
    [[data.notes || 'Membership fee', fmtDate(data.dueDate), paid ? fmtDate(data.paymentDate) : '-', data.paymentMethod || '-', money(data.amount)]],
    [paid ? 'Total paid' : 'Amount due', money(data.amount)]
  );

  note(doc, 'Thank you for training with us. Please keep this receipt for your records.');
};

type SaleReceipt = {
  id: string;
  soldAt: Date;
  refunded: boolean;
  gym: { name: string; address: string | null; gstNumber: string | null };
  items: { name: string; quantity: number; unitPrice: number; total: number }[];
  discount: number;
  tax: number;
  finalAmount: number;
  paymentMethod: string | null;
};

export const buildSaleReceipt = (doc: PDFKit.PDFDocument, sale: SaleReceipt) => {
  drawHeader(doc, sale.gym.name, sale.refunded ? 'Refunded Sale' : 'Sale Receipt');
  const shop: Field[] = [['Name', sale.gym.name]];
  if (sale.gym.address) shop.push(['Address', sale.gym.address]);
  if (sale.gym.gstNumber) shop.push(['GSTIN', sale.gym.gstNumber]);
  fieldColumns(doc, [
    { heading: 'Sold by', fields: shop },
    {
      heading: 'Receipt details',
      fields: [
        ['Receipt No.', sale.id.slice(0, 8).toUpperCase()],
        ['Date', formatDayTime(sale.soldAt)],
        ['Paid by', sale.paymentMethod?.replace('_', ' ') ?? '-'],
        ['Status', sale.refunded ? 'REFUNDED' : 'PAID'],
      ],
    },
  ]);
  const rows = sale.items.map((i) => [i.name, String(i.quantity), money(i.unitPrice), money(i.total)]);
  if (sale.discount) rows.push(['Discount', '', '', `- ${money(sale.discount)}`]);
  if (sale.tax) rows.push(['Tax', '', '', money(sale.tax)]);
  drawTable(
    doc,
    [
      { label: 'Item', width: 0.46 },
      { label: 'Qty', width: 0.12, align: 'right' },
      { label: 'Price', width: 0.2, align: 'right' },
      { label: 'Amount', width: 0.22, align: 'right' },
    ],
    rows,
    [sale.refunded ? 'Amount returned' : 'Total paid', money(sale.finalAmount)],
  );
  note(doc, sale.refunded ? 'The money for this sale was returned and the items went back into stock.' : 'Thank you. Please keep this receipt for returns.');
};

type SlipData = {
  slipId: string;
  title?: string | null;
  exercises: string;
  assignedDate: Date;
  validUntil?: Date | null;
  gymName: string;
  memberName: string;
  trainerName?: string | null;
};

export const buildWorkoutSlip = (doc: PDFKit.PDFDocument, data: SlipData) => {
  drawHeader(doc, data.gymName, 'Workout Slip');

  const plan: Field[] = [
    ['Plan', data.title || 'Personalized Workout Plan'],
    ['Slip No.', data.slipId.slice(0, 8).toUpperCase()],
    ['Assigned', fmtDate(data.assignedDate)],
  ];
  if (data.validUntil) plan.push(['Valid until', fmtDate(data.validUntil)]);

  const people: Field[] = [['Member', data.memberName]];
  if (data.trainerName) people.push(['Trainer', data.trainerName]);

  fieldColumns(doc, [
    { heading: 'Plan', fields: plan },
    { heading: 'Assigned to', fields: people },
  ]);

  const exercises = parseExercises(data.exercises);
  if (exercises.length === 0) {
    note(doc, 'No exercises listed.');
    doc.moveDown(1);
  } else {
    drawTable(
      doc,
      [
        { label: '#', width: 0.08, align: 'center' },
        { label: 'Exercise', width: 0.92 },
      ],
      exercises.map((ex, i) => [String(i + 1), ex])
    );
  }

  note(doc, 'Please warm up before exercising and consult a trainer for correct form.');
};

// A list as a printable table: what it covers and its totals on top, rows below.
export const buildReport = (
  doc: PDFKit.PDFDocument,
  data: { heading: string; title: string; about: Field[]; totals: Field[]; columns: Column[]; rows: string[][]; note?: string | undefined },
) => {
  drawHeader(doc, data.heading, data.title);
  fieldColumns(doc, [
    { heading: 'Report', fields: data.about },
    ...(data.totals.length ? [{ heading: 'Totals', fields: data.totals }] : []),
  ]);
  if (data.rows.length) drawTable(doc, data.columns, data.rows);
  else note(doc, 'No records for this period.');
  if (data.note) note(doc, data.note);
};

type PayslipData = {
  payslipId: string;
  gymName: string;
  gymAddress?: string | null;
  employeeName: string;
  employeeEmail: string;
  role: string;
  month: number;
  year: number;
  basicSalary: number;
  bonuses: number;
  deductions: number;
  netPay: number;
  status: string;
  paidAt?: Date | null;
  paymentMethod?: string | null;
  notes?: string | null;
};

export const buildPayslip = (doc: PDFKit.PDFDocument, data: PayslipData) => {
  drawHeader(doc, data.gymName, 'Payslip');
  const slip: Field[] = [
    ['Payslip No.', data.payslipId.slice(0, 8).toUpperCase()],
    ['Pay period', new Date(Date.UTC(data.year, data.month - 1, 15)).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })],
    ['Status', data.status],
    ['Paid on', data.status === 'PAID' ? fmtDate(data.paidAt) : '-'],
  ];
  if (data.paymentMethod) slip.push(['Paid by', data.paymentMethod.replace(/_/g, ' ')]);
  const employee: Field[] = [['Name', data.employeeName], ['Email', data.employeeEmail], ['Role', data.role]];
  if (data.gymAddress) employee.push(['Gym address', data.gymAddress]);
  fieldColumns(doc, [
    { heading: 'Employee', fields: employee },
    { heading: 'Payslip details', fields: slip },
  ]);
  drawTable(
    doc,
    [
      { label: 'Description', width: 0.4 },
      { label: 'Earnings', width: 0.3, align: 'right' },
      { label: 'Deductions', width: 0.3, align: 'right' },
    ],
    [
      ['Basic salary', money(data.basicSalary), ''],
      ['Bonuses', money(data.bonuses), ''],
      ['Deductions', '', money(data.deductions)],
    ],
    ['Net pay', money(data.netPay)],
  );
  if (data.notes) note(doc, `Notes: ${data.notes}`);
};

type InvoiceData = {
  invoiceNumber: string;
  gymName: string;
  ownerName: string;
  billingAddress?: string | null;
  gstin?: string | null;
  planName: string;
  billingPeriod: string;
  subtotal: number;
  taxRate: number;
  cgst: number;
  sgst: number;
  igst: number;
  discount: number;
  total: number;
  status: string;
  transactionId?: string | null;
  issueDate: Date;
  dueDate: Date;
};

export const buildSubscriptionInvoice = (doc: PDFKit.PDFDocument, data: InvoiceData) => {
  drawHeader(doc, 'Kavach Fitness', 'Subscription Invoice');
  const billed: Field[] = [['Gym', data.gymName], ['Owner', data.ownerName]];
  if (data.billingAddress) billed.push(['Address', data.billingAddress]);
  if (data.gstin) billed.push(['GSTIN', data.gstin]);
  const details: Field[] = [
    ['Invoice No.', data.invoiceNumber],
    ['Issued', fmtDate(data.issueDate)],
    ['Due', fmtDate(data.dueDate)],
    ['Status', data.status],
  ];
  if (data.transactionId) details.push(['Transaction ID', data.transactionId]);
  fieldColumns(doc, [
    { heading: 'Billed to', fields: billed },
    { heading: 'Invoice details', fields: details },
  ]);
  const half = data.taxRate / 2;
  const rows = [[`${data.planName} plan, ${data.billingPeriod}`, money(data.subtotal)]];
  if (data.discount) rows.push(['Discount', `- ${money(data.discount)}`]);
  if (data.cgst) rows.push([`CGST ${half}%`, money(data.cgst)]);
  if (data.sgst) rows.push([`SGST ${half}%`, money(data.sgst)]);
  if (data.igst) rows.push([`IGST ${data.taxRate}%`, money(data.igst)]);
  drawTable(
    doc,
    [
      { label: 'Description', width: 0.65 },
      { label: 'Amount', width: 0.35, align: 'right' },
    ],
    rows,
    [data.status === 'PAID' ? 'Total paid' : 'Amount due', money(data.total)],
  );
};
