import { useState } from 'react';
import { Navigate, useOutletContext } from 'react-router';
import AccountSettings from './AccountSettings';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getMe } from '../api/auth.api';
import { getGymMembers } from '../api/member.api';
import { checkOut, getGymAttendance, markAttendance } from '../api/staff.api';
import { UserPlus, Search, CheckCircle2, Loader2 } from 'lucide-react';
import Avatar from '../components/ui/Avatar';
import { useListFilter } from '../components/ui/useListFilter';
import { localDateString } from '../utils/format';

const StaffDashboard = () => {
  const activeTab = useOutletContext<string | undefined>();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');

  const { data: me, isLoading: meLoading, isError: meError, refetch: refetchMe } = useQuery({
    queryKey: ['me'],
    queryFn: getMe,
  });

  const gymId = me?.staffDetails?.gym?.id;

  const today = localDateString();
  const todayFormatted = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

  const { data: attendance, isLoading: attendanceLoading, isError: attendanceError, refetch: refetchAttendance } = useQuery({
    queryKey: ['todayAttendance', gymId, today],
    queryFn: async () => {
      const first = await getGymAttendance(gymId, { date: today, limit: 100, page: 1 });
      const pages = Math.ceil(first.total / first.pageSize);
      const remaining = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, i) => getGymAttendance(gymId, { date: today, limit: 100, page: i + 2 })));
      return { ...first, records: [ ...first.records, ...remaining.flatMap((page) => page.records) ] };
    },
    enabled: !!gymId && (activeTab === 'attendance' || activeTab === 'checkin'),
  });

  const { data: members, isLoading: membersLoading, isError: membersError, refetch: refetchMembers } = useQuery({
    queryKey: ['gymMembers', gymId],
    queryFn: () => getGymMembers(gymId),
    enabled: !!gymId,
  });

  const [checkinAnnouncement, setCheckinAnnouncement] = useState('');

  const leave = useMutation({
    mutationFn: checkOut,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['todayAttendance', gymId, today] }),
  });
  const checkinMutation = useMutation({
    mutationFn: (memberId: string) => markAttendance(gymId, { memberId }),
    onSuccess: (_data, memberId) => {
      queryClient.invalidateQueries({ queryKey: ['todayAttendance', gymId, today] });
      queryClient.invalidateQueries({ queryKey: ['gymMembers', gymId] });
      const checkedInMember = (members || []).find((m: any) => m.id === memberId);
      setCheckinAnnouncement(`${checkedInMember?.user?.username || 'Member'} checked in successfully.`);
    },
  });

  const checkedInMemberIds = new Set((attendance?.records || []).map((r: any) => r.memberId));

  const memberList = useListFilter<any>(members, { name: 'members', text: (m) => m.user?.username ?? '', group: (m) => m.status });
  const visitList = useListFilter<any>(attendance?.records, { name: 'check-ins', text: (r) => r.member?.user?.username || r.staff?.user?.username || '', group: (r) => (r.checkOut ? 'Left' : 'Inside') });
  const filteredMembers = (members || []).filter((m: any) => m.user?.username?.toLowerCase().includes(search.trim().toLowerCase()));

  if (!activeTab) return <Navigate to="/staff" replace />;
  if (activeTab === 'account') return <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10"><AccountSettings /></div>;

  return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        <div aria-live="polite" className="sr-only">{checkinAnnouncement}</div>
        {meLoading && <p>Loading your staff profile…</p>}
        {meError && <p role="alert">Could not load your staff profile. <button type="button" className="underline" onClick={() => refetchMe()}>Try again</button></p>}
        {!meLoading && !meError && !gymId && <p role="alert">No gym is assigned to your staff account. Contact your gym owner.</p>}
        {gymId && membersError && <p role="alert" className="mb-4 text-red-600">Could not load members. <button type="button" className="underline" onClick={() => refetchMembers()}>Try again</button></p>}
        {gymId && attendanceError && activeTab !== 'members' && <p role="alert" className="mb-4 text-red-600">Could not load attendance. <button type="button" className="underline" onClick={() => refetchAttendance()}>Try again</button></p>}

        {activeTab === 'checkin' && (
          <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--color-border)]">
              <h2 className="font-bold text-lg dark:text-white">Mark Attendance</h2>
              <p className="text-sm text-gray-500 mt-0.5">Check in a member for today ({todayFormatted}).</p>
            </div>
            <div className="p-6">
              <div className="relative mb-4">
                <Search aria-hidden="true" className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  className="input-field pl-10"
                  placeholder="Search member by name…"
                  aria-label="Search members by name"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="divide-y divide-gray-100 dark:divide-white/5">
                {filteredMembers.map((m: any) => {
                  const alreadyChecked = checkedInMemberIds.has(m.id);
                  return (
                    <div key={m.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-[var(--color-primary)]/10 text-[var(--color-primary)] flex items-center justify-center font-bold shrink-0">
                          {m.user?.username?.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold dark:text-white truncate">{m.user?.username}</p>
                          <p className="text-xs text-gray-500 truncate">{m.membershipPlan?.name || 'No plan'}</p>
                        </div>
                      </div>
                      {alreadyChecked ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400">
                          <CheckCircle2 className="w-4 h-4" /> Checked In
                        </span>
                      ) : (
                        <button
                          onClick={() => checkinMutation.mutate(m.id)}
                          disabled={checkinMutation.isPending || attendanceLoading || attendanceError}
                          className="btn-primary text-sm px-4 py-2 flex shrink-0 items-center gap-1.5 whitespace-nowrap"
                        >
                          {checkinMutation.isPending && checkinMutation.variables === m.id ? (
                            <><Loader2 className="w-4 h-4 animate-spin" /> Checking in…</>
                          ) : (
                            <><UserPlus className="w-4 h-4" /> Check In</>
                          )}
                        </button>
                      )}
                    </div>
                  );
                })}
                {!membersLoading && !membersError && gymId && filteredMembers.length === 0 && (
                  <div className="py-10 text-center text-gray-500">No members found.</div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'attendance' && (
          <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--color-border)] flex flex-wrap justify-between items-center gap-3">
              <h2 className="font-bold text-lg dark:text-white">Today's Attendance</h2>
              <span className="text-sm font-semibold text-gray-500">{attendance?.total ?? 0} check-ins</span>
              <div className="w-full">{visitList.controls}</div>
            </div>
            {visitList.noMatch}
            {attendanceLoading ? (
              <div className="p-10 text-center text-gray-500">Loading attendance…</div>
            ) : attendanceError ? null : (
              <div className="divide-y divide-gray-100 dark:divide-white/5">
                {visitList.rows.map((r) => (
                  <div key={r.id} className="px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <Avatar name={r.member?.user?.username || r.staff?.user?.username || '?'} className="h-10 w-10 text-sm" />
                      <div>
                        <p className="font-bold dark:text-white">{r.member?.user?.username || r.staff?.user?.username}</p>
                        <p className="text-xs text-gray-500">
                          {r.member ? 'Member' : 'Staff'} · {new Date(r.checkIn).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    </div>
                    {r.checkOut
                      ? <span className="text-sm text-[var(--color-muted)]">Left at {new Date(r.checkOut).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
                      : <button type="button" onClick={() => leave.mutate(r.id)} disabled={leave.isPending} aria-label={`Check out ${r.member?.user?.username || r.staff?.user?.username || 'this person'}`} className="btn-outline px-3 py-1.5 text-sm">Check out</button>}
                  </div>
                ))}
                {(!attendance?.records || attendance.records.length === 0) && (
                  <div className="p-10 text-center text-gray-500">No check-ins recorded today yet.</div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'members' && (
          <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--color-border)]">
              <h2 className="font-bold text-lg dark:text-white">Member Lookup</h2>
            </div>
            <div className="p-6">
              <div className="mb-4">{memberList.controls}</div>
              {memberList.noMatch}
              <div className="divide-y divide-gray-100 dark:divide-white/5">
                {memberList.rows.map((m: any) => (
                  <div key={m.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-[var(--color-primary)]/10 text-[var(--color-primary)] flex items-center justify-center font-bold">
                        {m.user?.username?.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-bold dark:text-white">{m.user?.username}</p>
                        <p className="text-xs text-gray-500">{m.membershipPlan?.name || 'No plan'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2.5 py-1 rounded-lg text-xs font-bold uppercase ${
                        m.status === 'ACTIVE' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' :
                        m.status === 'PENDING' ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400' :
                        'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400'
                      }`}>{m.status}</span>
                    </div>
                  </div>
                ))}
                {!membersLoading && !membersError && gymId && filteredMembers.length === 0 && (
                  <div className="py-10 text-center text-gray-500">No members found.</div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
  );
};

export default StaffDashboard;
