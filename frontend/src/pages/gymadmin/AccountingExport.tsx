import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { FileDown } from 'lucide-react';
import { downloadFile } from '../../services/api';
import { localDateString } from '../../utils/format';

export default function AccountingExport({ gymId }: { gymId: string }) {
  const today = new Date();
  const [from, setFrom] = useState(localDateString(new Date(today.getFullYear(), today.getMonth(), 1)));
  const [to, setTo] = useState(localDateString(today));

  const run = useMutation({
    mutationFn: () => downloadFile(`/exports/gym/${gymId}/tally.xml?from=${from}&to=${to}`, `tally-${from}-to-${to}.xml`),
  });

  return (
    <form
      className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6"
      onSubmit={(e) => { e.preventDefault(); run.mutate(); }}
    >
      <h2 className="text-lg font-bold dark:text-white">Tally export</h2>
      <p className="mt-1 mb-4 max-w-2xl text-sm text-gray-500">
        Paid fees and expenses as vouchers. In Tally, open Import and choose this file. Create the ledgers Cash, Gym Bank Account, Gym Membership Fees and Output GST first, plus one for each expense category you use.
      </p>
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <label htmlFor="tally-from" className="mb-1.5 block text-sm font-semibold text-gray-700 dark:text-gray-300">From</label>
          <input id="tally-from" type="date" required max={to} className="input-field" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div>
          <label htmlFor="tally-to" className="mb-1.5 block text-sm font-semibold text-gray-700 dark:text-gray-300">To</label>
          <input id="tally-to" type="date" required min={from} className="input-field" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <button type="submit" className="btn-primary" disabled={run.isPending}>
          <FileDown className="h-4 w-4" /> {run.isPending ? 'Preparing…' : 'Download XML'}
        </button>
      </div>
    </form>
  );
}
