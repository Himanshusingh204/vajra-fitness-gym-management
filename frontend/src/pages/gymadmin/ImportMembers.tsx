import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FileDown, Upload } from 'lucide-react';
import { importMembers } from '../../api/member.api';

const SAMPLE = 'username,email,phone\nAsha Verma,asha@example.com,9800000001\nRahul Nair,rahul@example.com,9800000002\n';

type Props = { gymId: string; plans: { id: string; name: string; isActive: boolean }[] };

export default function ImportMembers({ gymId, plans }: Props) {
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [planId, setPlanId] = useState('');

  const upload = useMutation({
    mutationFn: async () => importMembers(gymId, await file!.text(), planId || undefined),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['members', gymId] });
      queryClient.invalidateQueries({ queryKey: ['gym-stats', gymId] });
    },
  });
  const result = upload.data;

  return (
    <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold dark:text-white">Import from Excel</h3>
          <p className="mt-1 text-sm text-gray-500">In Excel or Google Sheets, save the list as CSV with the columns username, email and phone.</p>
        </div>
        <a href={`data:text/csv;charset=utf-8,${encodeURIComponent(SAMPLE)}`} download="members-sample.csv" className="btn-outline px-4 py-2 text-sm">
          <FileDown className="h-4 w-4" /> Sample file
        </a>
      </div>
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); upload.mutate(); }}>
        <div>
          <label htmlFor="import-file" className="mb-1.5 block text-sm font-semibold text-gray-700 dark:text-gray-300">CSV file</label>
          <input id="import-file" type="file" accept=".csv,text/csv" required className="input-field text-sm" onChange={(e) => { setFile(e.target.files?.[0] ?? null); upload.reset(); }} />
        </div>
        <div>
          <label htmlFor="import-plan" className="mb-1.5 block text-sm font-semibold text-gray-700 dark:text-gray-300">Plan for everyone in the file</label>
          <select id="import-plan" className="input-field" value={planId} onChange={(e) => setPlanId(e.target.value)}>
            <option value="">No plan</option>
            {plans.filter((p) => p.isActive).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <button type="submit" className="btn-primary justify-center sm:col-span-2" disabled={!file || upload.isPending}>
          <Upload className="h-4 w-4" /> {upload.isPending ? 'Importing…' : 'Import members'}
        </button>
      </form>
      {result && (
        <div className="mt-4 text-sm" aria-live="polite">
          <p className="font-semibold dark:text-white">{result.imported} imported, {result.skipped} skipped.</p>
          {result.errors.length > 0 && (
            <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto text-gray-500">
              {result.errors.map((e) => <li key={e.row}>Row {e.row}{e.email ? ` (${e.email})` : ''}: {e.error}</li>)}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
