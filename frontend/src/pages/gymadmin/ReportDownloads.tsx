import { useState } from 'react';
import ExportButtons from '../../components/ExportButtons';
import { localDateString } from '../../utils/format';

const DATED = [
  ['payments', 'Fees and payments', 'Every fee with its status, method and total'],
  ['memberships', 'Memberships', 'Plans sold, start and end dates'],
  ['attendance', 'Attendance', 'Check-ins and check-outs'],
  ['bookings', 'PT bookings', 'Personal training sessions'],
  ['enquiries', 'Enquiries', 'Leads and where they stand'],
  ['expenses', 'Expenses', 'Spending by category'],
  ['payroll', 'Payroll', 'Payslips added in this period'],
  ['sales', 'Shop sales', 'Products sold, discount and tax'],
] as const;

const CURRENT = [
  ['members', 'Members', 'Contact details, plan and status'],
  ['stock', 'Shop stock', 'What is on the shelf and its value'],
  ['equipment', 'Equipment', 'Condition, location and cost'],
] as const;

type Report = readonly [kind: string, title: string, hint: string];

// Reports about something the gym's plan may leave out.
const NEEDS: Record<string, string> = { expenses: 'expenses', payroll: 'payroll', sales: 'inventory', stock: 'inventory', equipment: 'equipment' };

export default function ReportDownloads({ gymId, hasFeature }: { gymId: string; hasFeature: (feature: string) => boolean }) {
  const today = new Date();
  const [from, setFrom] = useState(localDateString(new Date(today.getFullYear(), today.getMonth(), 1)));
  const [to, setTo] = useState(localDateString(today));
  const range = new URLSearchParams({ ...(from && { from }), ...(to && { to }) }).toString();

  const list = (reports: readonly Report[], query = '') => (
    <ul className="divide-y divide-[var(--color-border)]">
      {reports.filter(([kind]) => !NEEDS[kind] || hasFeature(NEEDS[kind])).map(([kind, title, hint]) => (
        <li key={kind} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div>
            <p className="font-semibold dark:text-white">{title}</p>
            <p className="text-sm text-[var(--color-muted)]">{hint}</p>
          </div>
          <ExportButtons path={`/exports/gym/${gymId}/${kind}`} name={kind} query={query} />
        </li>
      ))}
    </ul>
  );

  return (
    <section className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
      <h2 className="text-lg font-bold dark:text-white">Download or print reports</h2>
      <p className="mt-1 mb-4 text-sm text-[var(--color-muted)]">CSV opens in Excel. PDF and Print use A4 pages with your gym's name. Clear both dates to include everything.</p>
      <div className="flex flex-wrap items-end gap-4 border-b border-[var(--color-border)] pb-4">
        <div>
          <label htmlFor="report-from" className="mb-1.5 block text-sm font-semibold">From</label>
          <input id="report-from" type="date" max={to || undefined} className="input-field" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div>
          <label htmlFor="report-to" className="mb-1.5 block text-sm font-semibold">To</label>
          <input id="report-to" type="date" min={from || undefined} className="input-field" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>
      {list(DATED, range)}
      <h3 className="mt-6 text-sm font-bold text-[var(--color-muted)]">As of today</h3>
      {list(CURRENT)}
    </section>
  );
}
