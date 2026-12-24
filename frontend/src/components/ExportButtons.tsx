import { useMutation } from '@tanstack/react-query';
import { FileDown, FileText, Printer } from 'lucide-react';
import { downloadFile, printFile } from '../services/api';

interface Props {
  /** API path without the extension, e.g. /exports/users */
  path: string;
  name: string;
  query?: string;
  /** Documents such as invoices have no CSV version. */
  pdfOnly?: boolean;
}

export default function ExportButtons({ path, name, query = '', pdfOnly = false }: Props) {
  const url = (ext: string) => `${path}${pdfOnly ? '/pdf' : `.${ext}`}${query && `?${query}`}`;
  const run = useMutation({
    mutationFn: (kind: 'csv' | 'pdf' | 'print') =>
      kind === 'print' ? printFile(url('pdf'), `${name}.pdf`) : downloadFile(url(kind), `${name}.${kind}`),
  });
  const actions = [
    { kind: 'csv', label: 'CSV', verb: 'Download', icon: FileDown },
    { kind: 'pdf', label: 'PDF', verb: 'Download', icon: FileText },
    { kind: 'print', label: 'Print', verb: 'Print', icon: Printer },
  ] as const;

  return (
    <div className="flex flex-wrap gap-2 print:hidden">
      {actions.filter((a) => !pdfOnly || a.kind !== 'csv').map(({ kind, label, verb, icon: Icon }) => (
        <button
          key={kind}
          type="button"
          onClick={() => run.mutate(kind)}
          disabled={run.isPending}
          aria-label={kind === 'print' ? `Print ${name}` : `${verb} ${name} as ${label}`}
          className="btn-outline min-h-9 px-3 py-1.5 text-sm"
        >
          <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {run.isPending && run.variables === kind ? 'Preparing…' : label}
        </button>
      ))}
    </div>
  );
}
