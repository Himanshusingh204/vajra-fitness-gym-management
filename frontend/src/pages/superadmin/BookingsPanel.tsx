import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import DataTable, { type Column } from '../../components/ui/DataTable';
import StatusBadge from '../../components/ui/StatusBadge';
import type { TableState } from '../../components/ui/useTableQuery';

type Row = { id: string; kind: 'SESSION' | 'CLASS'; member: string; what: string; when: string; status: string; gym: { id: string; name: string }; createdAt: string };

const columns: Column<Row>[] = [
  { key: 'createdAt', header: 'Booked on', cell: (r) => new Date(r.createdAt).toLocaleDateString('en-IN'), sortValue: (r) => r.createdAt },
  { key: 'gym', header: 'Gym', cell: (r) => r.gym.name, sortValue: (r) => r.gym.name },
  { key: 'member', header: 'Member', cell: (r) => r.member, sortValue: (r) => r.member },
  { key: 'kind', header: 'Type', cell: (r) => (r.kind === 'SESSION' ? 'Personal training' : 'Group class'), sortValue: (r) => r.kind },
  { key: 'what', header: 'Details', cell: (r) => r.what },
  { key: 'when', header: 'When', cell: (r) => r.when || '-', sortValue: (r) => r.when },
  { key: 'status', header: 'Status', cell: (r) => <StatusBadge status={r.status} />, sortValue: (r) => r.status },
];

/** Training sessions and class places across every gym, newest first. */
export default function BookingsPanel() {
  const [state, setState] = useState<TableState>({ page: 1, pageSize: 20, sort: null, search: '', filters: {} });
  const { data, isLoading, error, refetch } = useQuery<Row[]>({ queryKey: ['admin-bookings'], queryFn: () => api.get('/admin/bookings').then((r) => r.data) });
  return (
    <DataTable
      label="Bookings"
      columns={columns}
      rows={data}
      rowKey={(r) => r.id}
      state={state}
      onChange={(patch) => setState((s) => ({ ...s, ...patch, page: patch.page ?? 1 }))}
      loading={isLoading}
      error={error}
      onRetry={() => refetch()}
      searchPlaceholder="Search gym, member or trainer…"
      searchText={(r) => `${r.gym.name} ${r.member} ${r.what} ${r.status}`}
      emptyTitle="No bookings yet."
      emptyHint="Sessions and classes members book at any gym show up here."
    />
  );
}
