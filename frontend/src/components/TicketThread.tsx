import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import api from '../services/api';
import { errorText } from '../utils/errorText';

export type TicketMessage = { id: string; body: string; fromTeam: boolean; createdAt: string };
type Ticket = { id: string; message: string; status: string; createdAt: string; messages?: TicketMessage[] };

const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** One ticket's conversation with a reply box. `team` is the platform admin's side. */
export default function TicketThread({ ticket, team = false }: { ticket: Ticket; team?: boolean }) {
  const qc = useQueryClient();
  const [body, setBody] = useState('');
  const reply = useMutation({
    mutationFn: () => api.post(team ? `/admin/support/tickets/${ticket.id}/messages` : `/support/${ticket.id}/messages`, { body: body.trim() }),
    onSuccess: () => {
      setBody('');
      qc.invalidateQueries({ queryKey: [team ? 'admin-tickets' : 'my-tickets'] });
    },
  });
  const messages = [{ id: ticket.id, body: ticket.message, fromTeam: false, createdAt: ticket.createdAt }, ...(ticket.messages ?? [])];

  return (
    <div className="space-y-4">
      <ol className="space-y-3">
        {messages.map((m) => {
          const mine = m.fromTeam === team;
          return (
            <li key={m.id} className={`flex ${mine ? 'justify-end' : ''}`}>
              <div className={`max-w-[85%] rounded-xl px-4 py-3 text-sm ${mine ? 'bg-[var(--color-primary)]/10' : 'border border-[var(--color-border)] bg-[var(--color-base)]'}`}>
                <p className="whitespace-pre-wrap break-words text-[var(--color-charcoal)]">{m.body}</p>
                <p className="mt-1 text-xs text-[var(--color-muted)]">{m.fromTeam ? 'Kavach team' : team ? 'Customer' : 'You'}, {when(m.createdAt)}</p>
              </div>
            </li>
          );
        })}
      </ol>
      {ticket.status === 'CLOSED' && !team ? (
        <p className="text-sm text-[var(--color-muted)]">This ticket is closed. Raise a new one if you still need help.</p>
      ) : (
        <form className="flex flex-col gap-2 sm:flex-row sm:items-end" onSubmit={(e) => { e.preventDefault(); if (body.trim()) reply.mutate(); }}>
          <textarea className="input-field flex-1" rows={2} maxLength={3000} aria-label="Your reply" placeholder="Write a reply" value={body} onChange={(e) => setBody(e.target.value)} />
          <button type="submit" className="btn-primary min-h-11 justify-center" disabled={reply.isPending || !body.trim()}>
            <Send className="h-4 w-4" aria-hidden="true" /> {reply.isPending ? 'Sending…' : 'Reply'}
          </button>
        </form>
      )}
      {reply.isError && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{errorText(reply.error)}</p>}
    </div>
  );
}
