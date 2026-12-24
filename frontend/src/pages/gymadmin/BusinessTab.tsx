import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, HandCoins, PackageOpen, Printer, Scale } from 'lucide-react';
import { getBusiness } from '../../api/business.api';
import { BarChart } from '../../components/charts';
import EmptyState from '../../components/ui/EmptyState';
import StatTile from '../../components/ui/StatTile';

const rupees = (n: number) => `${n < 0 ? '-' : ''}₹${Math.abs(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const words = (s: string) => (s === 'UPI' ? s : s === 'MISC' || s === 'OTHER' ? 'Other' : s.charAt(0) + s.slice(1).toLowerCase().replaceAll('_', ' '));
const monthName = (key: string, month: 'long' | 'short') => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y!, m! - 1, 1).toLocaleDateString('en-IN', month === 'long' ? { month, year: 'numeric' } : { month });
};
const IN = 'var(--color-secondary)';
const OUT = 'var(--color-accent)';
const box = 'break-inside-avoid rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6';

/** Money in, money out and what is left, month by month. */
export default function BusinessTab({ gymId }: { gymId: string }) {
  const [back, setBack] = useState(0);
  const { data, isError, refetch, isPlaceholderData } = useQuery({
    queryKey: ['business', gymId, back],
    queryFn: () => getBusiness(gymId, back),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
  const series = useMemo(
    () => (data
      ? [
          { name: 'Money in', color: IN, data: data.months.map((m) => ({ label: monthName(m.month, 'short'), value: m.moneyIn })) },
          { name: 'Money out', color: OUT, data: data.months.map((m) => ({ label: monthName(m.month, 'short'), value: m.moneyOut })) },
        ]
      : []),
    [data],
  );

  if (isError && !data) {
    return <EmptyState icon={<Scale className="h-8 w-8" />} title="Couldn't load your accounts" hint="Check your connection and try again." actionLabel="Try again" onAction={() => refetch()} />;
  }
  if (!data) return <div aria-busy="true" aria-label="Loading accounts" className="h-96 rounded-lg bg-[var(--color-border)] motion-safe:animate-pulse" />;

  const { current: c, toPay } = data;
  const row = (label: string, amount: number, kind?: 'sub' | 'total') => (
    <tr key={label} className={kind === 'total' ? 'border-t-2 border-[var(--color-border-strong)] font-bold' : 'border-t border-[var(--color-border)]'}>
      <th scope="row" className={`py-2.5 text-left ${kind === 'total' ? 'font-bold' : 'font-medium'} ${kind === 'sub' ? 'pl-5 text-[var(--color-muted)]' : ''}`}>{label}</th>
      <td className={`py-2.5 text-right tabular-nums ${kind === 'sub' ? 'text-[var(--color-muted)]' : ''}`}>{rupees(amount)}</td>
    </tr>
  );

  return (
    <div className={`space-y-6 ${isPlaceholderData ? 'opacity-60' : ''}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <button type="button" className="btn-outline min-h-11 px-3" aria-label="Previous month" onClick={() => setBack(back + 1)} disabled={back >= 60}><ChevronLeft className="h-4 w-4" /></button>
          <h2 aria-live="polite" className="min-w-44 text-center text-lg font-bold dark:text-white">{monthName(c.month, 'long')}</h2>
          <button type="button" className="btn-outline min-h-11 px-3" aria-label="Next month" onClick={() => setBack(back - 1)} disabled={back === 0}><ChevronRight className="h-4 w-4" /></button>
        </div>
        <button type="button" className="btn-outline min-h-11 print:hidden" onClick={() => window.print()}><Printer className="h-4 w-4" aria-hidden="true" /> Print</button>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Money in" value={rupees(c.moneyIn)} icon={ArrowDownLeft} tone="good" hint="Fees and shop sales" />
        <StatTile label="Money out" value={rupees(c.moneyOut)} icon={ArrowUpRight} tone="warn" hint="Expenses, salaries, supplier bills" />
        <StatTile label={c.profit < 0 ? 'Loss' : 'Profit'} value={rupees(Math.abs(c.profit))} icon={Scale} tone="primary" hint={c.profit < 0 ? 'More went out than came in' : c.moneyIn > 0 ? `${Math.round((c.profit / c.moneyIn) * 100)}% of money in` : 'Nothing came in this month'} />
        <StatTile label="Fees to collect" value={rupees(data.toCollect.total)} icon={HandCoins} hint={`${data.toCollect.count} unpaid`} to="/owner/fees" />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-5">
        <section className={`${box} lg:col-span-3`}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-bold dark:text-white">Last six months</h3>
            <ul className="flex gap-4 text-sm text-[var(--color-muted)]">
              {series.map((s) => <li key={s.name} className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm" style={{ background: s.color }} aria-hidden="true" />{s.name}</li>)}
            </ul>
          </div>
          <div className="h-[280px]"><BarChart series={series} grouped config={{ height: 280, padding: { top: 20, right: 10, bottom: 30, left: 50 } }} /></div>
          <table className="sr-only">
            <caption>Money in, money out and profit by month</caption>
            <thead><tr><th>Month</th><th>In</th><th>Out</th><th>Profit</th></tr></thead>
            <tbody>{data.months.map((m) => <tr key={m.month}><th scope="row">{monthName(m.month, 'long')}</th><td>{rupees(m.moneyIn)}</td><td>{rupees(m.moneyOut)}</td><td>{rupees(m.profit)}</td></tr>)}</tbody>
          </table>
        </section>

        <section className={`${box} lg:col-span-2`}>
          <h3 className="mb-3 font-bold dark:text-white">Profit and loss</h3>
          <table className="w-full text-sm">
            <tbody>
              {row('Fees', c.fees)}
              {row('Shop sales', c.sales)}
              {row('Money in', c.moneyIn, 'total')}
              {row('Expenses', c.expenses)}
              {data.byCategory.map((p) => row(words(p.name), p.total, 'sub'))}
              {row('Salaries (payroll)', c.salaries)}
              {row('Supplier bills', c.purchases)}
              {row('Money out', c.moneyOut, 'total')}
              {row(c.profit < 0 ? 'Loss' : 'Profit', c.profit, 'total')}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-[var(--color-muted)]">Counted on the day money moved. If you pay salaries through Payroll, don't add them as an expense too.</p>
        </section>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <section className={box}>
          <h3 className="mb-3 font-bold dark:text-white">How people paid</h3>
          {data.byMethod.length === 0 ? <p className="text-sm text-[var(--color-muted)]">No payments this month.</p> : (
            <ul className="space-y-3 text-sm">
              {data.byMethod.map((p) => (
                <li key={p.name}>
                  <div className="flex justify-between"><span>{words(p.name)}</span><span className="font-semibold tabular-nums">{rupees(p.total)}</span></div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--color-border)]"><div className="h-full rounded-full" style={{ width: `${(p.total / c.moneyIn) * 100}%`, background: IN }} /></div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className={box}>
          <h3 className="mb-3 font-bold dark:text-white">Still to pay</h3>
          <ul className="space-y-2 text-sm">
            <li><Link to="/owner/inventory" className="flex justify-between py-1 hover:text-[var(--color-primary)]"><span>Suppliers ({toPay.suppliers.count})</span><span className="font-semibold tabular-nums">{rupees(toPay.suppliers.total)}</span></Link></li>
            <li><Link to="/owner/payroll" className="flex justify-between py-1 hover:text-[var(--color-primary)]"><span>Salaries ({toPay.salaries.count})</span><span className="font-semibold tabular-nums">{rupees(toPay.salaries.total)}</span></Link></li>
          </ul>
        </section>
        <section className={box}>
          <h3 className="mb-3 flex justify-between font-bold dark:text-white"><span>Shop stock</span><span className="tabular-nums">{rupees(data.stock.value)}</span></h3>
          {data.stock.low.length === 0 ? <p className="text-sm text-[var(--color-muted)]">Nothing is running low.</p> : (
            <ul className="space-y-2 text-sm">
              {data.stock.low.slice(0, 6).map((p) => (
                <li key={p.id}><Link to="/owner/inventory" className="flex justify-between gap-3 py-1 hover:text-[var(--color-primary)]"><span className="flex min-w-0 items-center gap-2"><PackageOpen className="h-4 w-4 shrink-0 text-[var(--color-accent)]" aria-hidden="true" /><span className="truncate">{p.name}</span></span><span className="shrink-0 font-semibold">{p.stock} left</span></Link></li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
