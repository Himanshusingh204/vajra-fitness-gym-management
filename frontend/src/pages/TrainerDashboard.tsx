import AccountSettings from './AccountSettings';
import React, { useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import ExportButtons from '../components/ExportButtons';
import { useAuthStore } from '../store/useAuthStore';
import { Link, Navigate, useOutletContext } from 'react-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getTrainerBookings, updateBookingStatus } from '../api/booking.api';
import { getGymMembers } from '../api/member.api';
import { getGymWorkoutSlips, createWorkoutSlip } from '../api/workout.api';
import { getMe } from '../api/auth.api';
import { getMemberProgress } from '../api/progress.api';
import { getMyPayslips } from '../api/payslip.api';
import { getClasses, type GymClass } from '../api/class.api';
import DietPlans from '../components/DietPlans';
import WorkingHours from './trainer/WorkingHours';
import EmptyState from '../components/ui/EmptyState';
import { useListFilter } from '../components/ui/useListFilter';
import Avatar from '../components/ui/Avatar';
import PhotoBanner from '../components/ui/PhotoBanner';
import { dailyPhoto } from '../utils/samplePhoto';
import StatTile from '../components/ui/StatTile';
import { Calendar, Users, Clock, CheckCircle, XCircle, Plus, Download, Wallet, CalendarDays } from 'lucide-react';
import { downloadFile } from '../services/api';
import { ExercisePlanEditor, ExercisePlanView } from '../components/ExercisePlan';
import { serializeExercisePlan, type ExerciseItem } from '../utils/exercisePlan';
import { LineChart } from '../components/charts';
import { localDateString } from '../utils/format';

const isToday = (dateStr: string) => {
  return dateStr === localDateString();
};

const TrainerUnderReview = ({ rejected, gymName }: { rejected: boolean; gymName?: string }) => (
  <div className="max-w-3xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
    <div role="status" className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
      <p className="text-xl font-extrabold text-[var(--color-deepgray)]">{rejected ? `${gymName} did not approve your application` : `${gymName} is reviewing your application`}</p>
      <p className="mt-2 text-[var(--color-muted)]">
        {rejected
          ? 'Contact the gym if you think this is a mistake.'
          : 'Your schedule, clients, workouts and earnings open as soon as the gym approves you. We will send you a notification.'}
      </p>
      {!rejected && <p className="mt-4 text-[var(--color-charcoal)]">Meanwhile, fill in your trainer profile so the gym knows your work.</p>}
      <Link to="/trainer/account" className="btn-primary mt-5 min-h-11">Edit my profile</Link>
    </div>
  </div>
);

const TrainerDashboard = () => {
  const user = useAuthStore(state => state.user);
  const queryClient = useQueryClient();
  const activeTab = useOutletContext<string | undefined>() ?? '';

  const { data: me, isError: meError } = useQuery({
    queryKey: ['me'],
    queryFn: getMe,
  });

  const status: string | undefined = me?.trainerStatus;
  const underReview = status === 'PENDING' || status === 'REJECTED';
  const gymId = underReview ? undefined : me?.trainerDetails?.gym?.id;

  const { data: bookings, isLoading: bookingsLoading, isError: bookingsError } = useQuery({
    queryKey: ['trainerBookings'],
    queryFn: getTrainerBookings,
    enabled: !!gymId,
    refetchInterval: 30000,
  });

  const { data: members, isLoading: membersLoading, isError: membersError } = useQuery({
    queryKey: ['gymMembers', gymId],
    queryFn: () => getGymMembers(gymId),
    enabled: !!gymId && ['clients', 'overview', 'workouts', 'progress', 'diets'].includes(activeTab),
  });

  const { data: slips, isLoading: slipsLoading, isError: slipsError } = useQuery({
    queryKey: ['gymSlips', gymId],
    queryFn: () => getGymWorkoutSlips(gymId),
    enabled: !!gymId && (activeTab === 'workouts' || activeTab === 'overview'),
  });

  const { data: payslips = [], isLoading: payslipsLoading, isError: payslipsError } = useQuery({
    queryKey: ['myPayslips'],
    queryFn: getMyPayslips,
    enabled: !!gymId && (activeTab === 'overview' || activeTab === 'earnings'),
    refetchInterval: 60000,
  });

  const { data: gymClasses = [], isError: classesError } = useQuery({
    queryKey: ['gymClasses', gymId],
    queryFn: () => getClasses(gymId!),
    enabled: !!gymId && activeTab === 'schedule',
    refetchInterval: 60000,
  });

  const [clientFilter, setClientFilter] = useState<'ACTIVE' | 'PENDING'>('ACTIVE');
  const clientList = useListFilter<any>(members?.filter((m: any) => m.status === clientFilter), { name: 'members', text: (m) => m.user?.username ?? '' });
  const slipList = useListFilter<any>(slips, { name: 'slips', text: (s) => `${s.member?.user?.username} ${s.title ?? ''}` });
  const bookingList = useListFilter<any>(bookings, { name: 'bookings', text: (b) => `${b.user?.username} ${b.date}`, group: (b) => b.status });
  const [progressMemberId, setProgressMemberId] = useState('');
  const { data: progress, isLoading: progressLoading } = useQuery({
    queryKey: ['memberProgress', progressMemberId],
    queryFn: () => getMemberProgress(progressMemberId),
    enabled: !!progressMemberId,
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => updateBookingStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trainerBookings'] });
    },
  });

  const [bookingToDecline, setBookingToDecline] = useState<string | null>(null);
  const [bookingToCancel, setBookingToCancel] = useState<string | null>(null);

  const todayCount = bookings?.filter((b: any) => isToday(b.date) && b.status !== 'CANCELLED').length ?? 0;
  const upcomingCount = bookings?.filter((b: any) => !isToday(b.date) && b.date >= localDateString() && b.status !== 'CANCELLED').length ?? 0;
  const completedCount = bookings?.filter((b: any) => b.status === 'COMPLETED').length ?? 0;
  const activeClients = members?.filter((m: any) => m.status === 'ACTIVE').length ?? 0;
  const pendingRequests = bookings?.filter((b: any) => b.status === 'PENDING').length ?? 0;
  const thisMonth = new Date();
  const monthEarnings = payslips
    .filter((p) => p.month === thisMonth.getMonth() + 1 && p.year === thisMonth.getFullYear())
    .reduce((sum, p) => sum + Number(p.netPay), 0);
  const mySlipCount = slips?.filter((s: any) => s.trainer?.user?.username === user?.username).length ?? 0;

  const nextSessions = (bookings ?? [])
    .filter((b: any) => ['PENDING', 'CONFIRMED'].includes(b.status) && b.date >= localDateString())
    .sort((a: any, b: any) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
    .slice(0, 5);

  if (!activeTab) return <Navigate to="/trainer" replace />;

  // Your own account opens whatever the state of the gym's data.
  if (activeTab === 'account') return <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10"><AccountSettings /></div>;
  if (underReview) return <TrainerUnderReview rejected={status === 'REJECTED'} gymName={me?.trainerDetails?.gym?.name} />;

  const dashboardError = meError || bookingsError || membersError || slipsError || payslipsError || classesError;
  if (dashboardError) return <div role="alert" className="max-w-7xl mx-auto p-6">Could not load your dashboard. <button type="button" className="underline" onClick={() => queryClient.refetchQueries({ type: 'active', stale: true })}>Try again</button></div>;

  return (
    <>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        {activeTab === 'overview' && (
          <PhotoBanner
            photo={dailyPhoto(['/images/auth-trainer.webp', '/images/day-bench.webp', '/gym/1.webp', '/images/day-watch.webp'])}
            name={user?.username?.split(' ')[0]}
            text={pendingRequests > 0
              ? `${pendingRequests} session ${pendingRequests === 1 ? 'request is' : 'requests are'} waiting for you.`
              : 'No session requests are waiting. Here is how things look today.'}
          />
        )}

        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3 stagger sm:gap-4 lg:grid-cols-4">
              <StatTile label="Sessions today" value={todayCount} hint={`${upcomingCount} coming up`} icon={Calendar} tone="primary" to="/trainer/schedule" />
              <StatTile label="Active clients" value={activeClients} hint="Members at your gym" icon={Users} to="/trainer/clients" />
              <StatTile label="Sessions completed" value={completedCount} hint={`${mySlipCount} workout plans sent`} icon={CheckCircle} tone="good" to="/trainer/bookings" />
              <StatTile label="Earned this month" value={monthEarnings} prefix="₹" hint="From your payslips" icon={Wallet} tone="warn" to="/trainer/earnings" />
            </div>
            <section className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
              <div className="flex items-center justify-between border-b border-[var(--color-border)] px-5 py-4">
                <h3 className="font-bold text-[var(--color-deepgray)]">Next sessions</h3>
                <Link to="/trainer/bookings" className="text-sm font-semibold text-[var(--color-primary)] hover:underline">All sessions</Link>
              </div>
              {nextSessions.length === 0 ? (
                <EmptyState icon={<Calendar className="h-8 w-8" />} title="Nothing booked yet" hint="Sessions members book with you show up here." />
              ) : (
                <ul className="divide-y divide-[var(--color-border)]">
                  {nextSessions.map((b: any) => (
                    <li key={b.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[var(--color-deepgray)]">{b.user?.username}</p>
                        <p className="text-xs text-[var(--color-muted)]">{isToday(b.date) ? 'Today' : b.date} at {b.time}</p>
                      </div>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${b.status === 'CONFIRMED' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>{b.status === 'CONFIRMED' ? 'Confirmed' : 'Waiting for you'}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}

        {activeTab === 'clients' && (
          <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--color-border)]">
              <h2 className="font-bold text-lg dark:text-white">Members at {me?.trainerDetails?.gym?.name || 'your gym'}</h2>
              <div role="tablist" aria-label="Client status" className="mt-3 inline-flex rounded-lg border border-[var(--color-border)] overflow-hidden">
                {(['ACTIVE', 'PENDING'] as const).map((st) => (
                  <button
                    key={st}
                    role="tab"
                    aria-selected={clientFilter === st}
                    onClick={() => setClientFilter(st)}
                    className={`px-4 py-1.5 text-xs font-bold transition-colors ${clientFilter === st ? 'bg-[var(--color-primary)] text-white' : 'text-gray-500'}`}
                  >
                    {st === 'ACTIVE' ? 'Active' : 'Pending'} ({members?.filter((m: any) => m.status === st).length ?? 0})
                  </button>
                ))}
              </div>
            </div>
            {membersLoading ? (
              <div className="p-10 text-center text-gray-500">Loading members…</div>
            ) : (
              <div className="divide-y divide-gray-100 dark:divide-white/5">
                <div className="px-6 py-3">{clientList.controls}</div>
                {clientList.noMatch}
                {clientList.rows.map((m) => (
                  <div key={m.id} className="px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={m.user?.username ?? '?'} className="h-10 w-10 text-sm" />
                      <div className="min-w-0">
                        <p className="font-bold dark:text-white truncate">{m.user?.username}</p>
                        <p className="text-xs text-gray-500 truncate">{m.user?.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2.5 py-1 rounded-lg text-xs font-bold uppercase ${
                        m.status === 'ACTIVE' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' :
                        m.status === 'PENDING' ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400' :
                        'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400'
                      }`}>{m.status}</span>
                      <span className="text-xs font-semibold text-gray-500">{m.membershipPlan?.name || 'No plan'}</span>
                    </div>
                  </div>
                ))}
                {!members?.some((m: any) => m.status === clientFilter) && (
                  <EmptyState
                    icon={<Users className="h-8 w-8" />}
                    title={clientFilter === 'ACTIVE' ? 'No active clients yet' : 'No pending clients'}
                    hint={clientFilter === 'ACTIVE' ? 'Members with an active membership at your gym show up here.' : 'Members waiting for the gym to approve them show up here.'}
                  />
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'workouts' && (
          <div className="space-y-6">
            <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] overflow-hidden">
              <div className="px-6 py-4 border-b border-[var(--color-border)]">
                <h2 className="font-bold text-lg dark:text-white">Create Workout Slip</h2>
              </div>
              <div className="p-6">
                <CreateSlipForm members={members || []} gymId={gymId} onSuccess={() => {
                  queryClient.invalidateQueries({ queryKey: ['gymSlips', gymId] });
                  queryClient.invalidateQueries({ queryKey: ['gymMembers', gymId] });
                }} />
              </div>
            </div>

            <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-6 py-4">
                <h2 className="font-bold text-lg dark:text-white">All Workout Slips</h2>
                {slipList.controls}
              </div>
              {slipList.noMatch}
              {slipsLoading ? (
                <div className="p-10 text-center text-gray-500">Loading slips…</div>
              ) : (
                <div className="divide-y divide-gray-100 dark:divide-white/5">
                  {slipList.rows.map((s) => (
                    <div key={s.id} className="px-6 py-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                        <div>
                          <p className="font-bold dark:text-white">{s.title || 'Workout Plan'}</p>
                          <p className="text-xs text-gray-500">
                            Member: {s.member?.user?.username} · {new Date(s.assignedDate).toLocaleDateString('en-IN')}
                            {s.trainer && <span> · by {s.trainer.user.username}</span>}
                          </p>
                        </div>
                        <button onClick={() => downloadFile(`/workouts/${s.id}/pdf`, `workout-${s.id.slice(0, 8)}.pdf`)} className="inline-flex items-center gap-1 text-xs font-bold text-[var(--color-primary)] hover:underline self-start sm:self-auto shrink-0">
                          <Download className="w-3.5 h-3.5" aria-hidden="true" /> PDF
                        </button>
                      </div>
                      <div className="bg-gray-50 dark:bg-white/5 rounded-lg p-4">
                        <ExercisePlanView exercises={s.exercises} />
                      </div>
                    </div>
                  ))}
                  {(!slips || slips.length === 0) && (
                    <div className="p-10 text-center text-gray-500">No workout slips created yet.</div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'progress' && (
          <div className="space-y-6">
            <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6">
              <label htmlFor="trainerdashboard-1" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Select a member</label>
              <select id="trainerdashboard-1"
                aria-label="Select a member"
                className="input-field bg-white! dark:bg-[#1a1a1a]! max-w-sm"
                value={progressMemberId}
                onChange={(e) => setProgressMemberId(e.target.value)}
              >
                <option value="">Choose a client…</option>
                {(members || []).map((m: any) => (
                  <option key={m.id} value={m.id}>{m.user?.username}</option>
                ))}
              </select>
            </div>

            {!progressMemberId ? (
              <div className="bg-[var(--color-surface)] rounded-lg border border-dashed border-[var(--color-border)] p-10 text-center text-gray-400">
                Pick a member above to see their weight trend and measurement history.
              </div>
            ) : progressLoading ? (
              <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-10 text-center text-gray-400">Loading…</div>
            ) : !progress || progress.entries === 0 ? (
              <div className="bg-[var(--color-surface)] rounded-lg border border-dashed border-[var(--color-border)] p-10 text-center text-gray-400">
                This member hasn't logged any progress entries yet.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="bg-[var(--color-surface)] rounded-lg p-5 border border-[var(--color-border)]">
                    <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-1">Current Weight</p>
                    <p className="text-2xl font-extrabold dark:text-white">{progress.latest?.weight ?? '—'} kg</p>
                  </div>
                  <div className="bg-[var(--color-surface)] rounded-lg p-5 border border-[var(--color-border)]">
                    <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-1">BMI</p>
                    <p className="text-2xl font-extrabold dark:text-white">{progress.bmi ?? '—'}</p>
                  </div>
                  <div className="bg-[var(--color-surface)] rounded-lg p-5 border border-[var(--color-border)]">
                    <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-1">Change Since Start</p>
                    <p className={`text-2xl font-extrabold ${(progress.weightChange ?? 0) <= 0 ? 'text-green-600' : 'text-amber-500'}`}>
                      {progress.weightChange != null ? `${progress.weightChange > 0 ? '+' : ''}${progress.weightChange} kg` : '—'}
                    </p>
                  </div>
                  <div className="bg-[var(--color-surface)] rounded-lg p-5 border border-[var(--color-border)]">
                    <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-1">Entries Logged</p>
                    <p className="text-2xl font-extrabold dark:text-white">{progress.entries}</p>
                  </div>
                </div>

                {progress.logs.length >= 2 && (
                  <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6">
                    <h3 className="font-bold text-[var(--color-deepgray)] dark:text-white mb-4">Weight Trend</h3>
                    <div className="h-64">
                      <LineChart
                        series={[{
                          name: 'Weight (kg)',
                          data: [...progress.logs].reverse().map((l) => ({
                            label: new Date(l.date).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
                            value: l.weight,
                          })),
                        }]}
                        config={{ height: 240, showArea: true }}
                      />
                    </div>
                  </div>
                )}

                <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] overflow-hidden">
                  <div className="px-6 py-4 border-b border-[var(--color-border)]">
                    <h2 className="font-bold text-lg dark:text-white">Measurement History</h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="table-stack w-full text-sm">
                      <thead className="bg-gray-50 dark:bg-white/5">
                        <tr>
                          {['Date', 'Weight', 'Height', 'Body Fat'].map((h) => (
                            <th scope="col" key={h} className="text-left px-6 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                        {progress.logs.map((l) => (
                          <tr key={l.id} className="hover:bg-gray-50 dark:hover:bg-white/5">
                            <td data-label="Date" className="px-6 py-3 text-gray-500">{new Date(l.date).toLocaleDateString('en-IN')}</td>
                            <td data-label="Weight" className="px-6 py-3 font-semibold dark:text-white">{l.weight} kg</td>
                            <td data-label="Height" className="px-6 py-3 text-gray-500">{l.height ? `${l.height} cm` : '—'}</td>
                            <td data-label="Body Fat" className="px-6 py-3 text-gray-500">{l.bodyFat ? `${l.bodyFat}%` : '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === 'diets' && gymId && <DietPlans gymId={gymId} members={members ?? []} />}

        {activeTab === 'schedule' && <div className="mb-6"><WorkingHours /></div>}
        {activeTab === 'schedule' && <WeekSchedule bookings={bookings ?? []} classes={gymClasses.filter((c) => c.trainer?.user?.id === user?.id)} />}

        {activeTab === 'earnings' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              {[
                ['This month', monthEarnings],
                ['This year', payslips.filter((p) => p.year === thisMonth.getFullYear()).reduce((n, p) => n + Number(p.netPay), 0)],
                ['Still to be paid', payslips.filter((p) => p.status !== 'PAID').reduce((n, p) => n + Number(p.netPay), 0)],
              ].map(([label, value]) => (
                <div key={label as string} className="bg-[var(--color-surface)] p-6 rounded-lg border border-[var(--color-border)]">
                  <p className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-1">{label}</p>
                  <p className="text-3xl font-extrabold dark:text-white">₹{(value as number).toLocaleString('en-IN')}</p>
                </div>
              ))}
            </div>

            <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] overflow-hidden">
              <div className="px-6 py-4 border-b border-[var(--color-border)] flex items-center justify-between">
                <h2 className="font-bold text-lg dark:text-white">Payslips</h2>
                <span className="text-xs text-gray-500">{completedCount} sessions completed so far</span>
              </div>
              {payslipsLoading ? (
                <div className="p-10 text-center text-gray-500">Loading payslips…</div>
              ) : payslips.length === 0 ? (
                <EmptyState icon={<Wallet className="h-8 w-8" />} title="No payslips yet" hint="Your gym adds a payslip each month. Salary, bonuses and deductions will be broken down here." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="table-stack w-full text-sm">
                    <thead className="bg-gray-50 dark:bg-white/5">
                      <tr>
                        {['Month', 'Basic', 'Bonus', 'Deductions', 'Net pay', 'Status', 'Payslip'].map((h) => (
                          <th scope="col" key={h} className="text-left px-6 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                      {payslips.map((p) => (
                        <tr key={p.id}>
                          <td data-label="Month" className="px-6 py-3 font-semibold dark:text-white">{new Date(p.year, p.month - 1).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}</td>
                          <td data-label="Basic" className="px-6 py-3 text-gray-500">₹{Number(p.basicSalary).toLocaleString('en-IN')}</td>
                          <td data-label="Bonus" className="px-6 py-3 text-green-600">+₹{Number(p.bonuses).toLocaleString('en-IN')}</td>
                          <td data-label="Deductions" className="px-6 py-3 text-red-500">-₹{Number(p.deductions).toLocaleString('en-IN')}</td>
                          <td data-label="Net pay" className="px-6 py-3 font-bold dark:text-white">₹{Number(p.netPay).toLocaleString('en-IN')}</td>
                          <td data-label="Status" className="px-6 py-3">
                            <span className={`text-xs font-bold px-2 py-1 rounded-full ${p.status === 'PAID' ? 'bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-400' : 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400'}`}>{p.status}</span>
                          </td>
                          <td data-label="Payslip" className="px-6 py-3"><ExportButtons path={`/payslips/${p.id}`} name={`payslip-${p.year}-${p.month}`} pdfOnly /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'bookings' && (
          <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-6 py-4">
              <h2 className="font-bold text-lg dark:text-white">Session Bookings</h2>
              {bookingList.controls}
            </div>
            {bookingList.noMatch}
            <div className="p-6">
              {bookingsLoading ? <div className="text-gray-400">Loading bookings…</div> : (
                <div className="space-y-4">
                  {bookingList.rows.map((b) => (
                    <div key={b.id} className="p-5 rounded-lg border border-[var(--color-border)] bg-gray-50 dark:bg-white/5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="min-w-0">
                        <h4 className="font-bold dark:text-white text-lg truncate">{b.user?.username}</h4>
                        <p className="text-sm text-gray-500 flex items-center gap-1 mt-1 font-medium">
                          <Calendar className="w-4 h-4" aria-hidden="true" /> {b.date} <Clock className="w-4 h-4 ml-2" aria-hidden="true" /> {b.time}
                          {isToday(b.date) && <span className="text-xs font-bold text-[var(--color-primary)] ml-2">TODAY</span>}
                        </p>
                        {b.notes && <p className="text-sm text-gray-600 dark:text-gray-400 mt-2 bg-white dark:bg-black/20 p-2 rounded break-words">Notes: {b.notes}</p>}
                      </div>

                      <div className="flex items-center gap-3">
                        <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                          b.status === 'PENDING' ? 'bg-amber-100 text-amber-700' :
                          b.status === 'CONFIRMED' ? 'bg-blue-100 text-blue-700' :
                          b.status === 'COMPLETED' ? 'bg-green-100 text-green-700' :
                          'bg-red-100 text-red-700'
                        }`}>{b.status}</span>

                        {b.status === 'PENDING' && (
                          <>
                            <button onClick={() => updateStatusMutation.mutate({ id: b.id, status: 'CONFIRMED' })} disabled={updateStatusMutation.isPending} className="btn-primary text-sm px-3 py-1.5 flex items-center gap-1">
                              <CheckCircle className="w-4 h-4" aria-hidden="true" /> Confirm
                            </button>
                            <button onClick={() => setBookingToDecline(b.id)} disabled={updateStatusMutation.isPending} className="text-red-500 hover:text-red-700 text-sm font-bold flex items-center gap-1">
                              <XCircle className="w-4 h-4" aria-hidden="true" /> Decline
                            </button>
                          </>
                        )}

                        {b.status === 'CONFIRMED' && (
                          <>
                            <button onClick={() => updateStatusMutation.mutate({ id: b.id, status: 'COMPLETED' })} disabled={updateStatusMutation.isPending} className="bg-green-500 hover:bg-green-600 text-white rounded font-bold text-sm px-3 py-1.5 flex items-center gap-1 transition-colors">
                              <CheckCircle className="w-4 h-4" aria-hidden="true" /> Mark Complete
                            </button>
                            <button onClick={() => setBookingToCancel(b.id)} disabled={updateStatusMutation.isPending} className="text-red-500 hover:text-red-700 text-sm font-bold flex items-center gap-1">
                              <XCircle className="w-4 h-4" aria-hidden="true" /> Cancel
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                  {(!bookings || bookings.length === 0) && (
                    <div className="text-center text-gray-500 py-8">
                      No sessions booked yet.
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={bookingToDecline !== null}
        title="Decline booking?"
        message="This will decline the session request. The member will need to book again if they still want a session."
        confirmLabel="Decline Booking"
        loading={updateStatusMutation.isPending}
        onConfirm={() => {
          if (!bookingToDecline) return;
          updateStatusMutation.mutate({ id: bookingToDecline, status: 'CANCELLED' }, {
            onSettled: () => setBookingToDecline(null),
          });
        }}
        onCancel={() => setBookingToDecline(null)}
      />

      <ConfirmDialog
        open={bookingToCancel !== null}
        title="Cancel booking?"
        message="This will cancel the confirmed session. The member will be notified that the session no longer stands."
        confirmLabel="Cancel Booking"
        loading={updateStatusMutation.isPending}
        onConfirm={() => {
          if (!bookingToCancel) return;
          updateStatusMutation.mutate({ id: bookingToCancel, status: 'CANCELLED' }, {
            onSettled: () => setBookingToCancel(null),
          });
        }}
        onCancel={() => setBookingToCancel(null)}
      />
    </>
  );
};

const CreateSlipForm = ({ members, gymId, onSuccess }: { members: any[], gymId?: string, onSuccess: () => void }) => {
  const [form, setForm] = useState({ memberId: '', title: '', validUntil: '' });
  const [items, setItems] = useState<ExerciseItem[]>([{ exercise: '', sets: '', reps: '', notes: '' }]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(''); setSuccess('');
    if (!items.some((item) => item.exercise.trim())) {
      setError('Add at least one exercise.');
      return;
    }
    setLoading(true);
    try {
      await createWorkoutSlip(form.memberId, { title: form.title || undefined, exercises: serializeExercisePlan(items), validUntil: form.validUntil || undefined });
      setSuccess('Workout slip created successfully!');
      setForm({ memberId: '', title: '', validUntil: '' });
      setItems([{ exercise: '', sets: '', reps: '', notes: '' }]);
      onSuccess();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to create slip.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div aria-live="polite">
        {error && <div role="alert" className="text-red-500 bg-red-50 dark:bg-red-900/20 p-3 rounded text-sm">{error}</div>}
        {success && <div role="status" className="text-green-500 bg-green-50 dark:bg-green-900/20 p-3 rounded text-sm">{success}</div>}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label htmlFor="trainerdashboard-2" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Member *</label>
          <select id="trainerdashboard-2" required name="memberId" aria-label="Member" className="input-field" value={form.memberId} onChange={(e) => setForm({...form, memberId: e.target.value})}>
            <option value="">-- Select Member --</option>
            {members.map((m: any) => (
              <option key={m.id} value={m.id}>{m.user?.username}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="trainerdashboard-3" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Title</label>
          <input id="trainerdashboard-3" name="title" autoComplete="off" className="input-field" value={form.title} onChange={(e) => setForm({...form, title: e.target.value})} placeholder="e.g. Strength Week 1, Upper Body…" />
        </div>
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Exercises *</label>
        <ExercisePlanEditor value={items} onChange={setItems} />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
        <div>
          <label htmlFor="trainerdashboard-4" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Valid Until</label>
          <input id="trainerdashboard-4" type="date" name="validUntil" aria-label="Valid until" className="input-field" value={form.validUntil} onChange={(e) => setForm({...form, validUntil: e.target.value})} />
        </div>
        <button type="submit" disabled={loading || !gymId} className="btn-primary w-full flex items-center justify-center gap-2">
          <Plus className="w-4 h-4" aria-hidden="true" /> {loading ? 'Creating…' : 'Create Slip'}
        </button>
      </div>
    </form>
  );
};

export default TrainerDashboard;

const WEEKDAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

// Next seven days: PT sessions on their exact date, group classes on their weekday.
const WeekSchedule = ({ bookings, classes }: { bookings: any[]; classes: GymClass[] }) => {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return d;
  });
  const hasAnything = days.some((d) => {
    const key = localDateString(d);
    return bookings.some((b) => b.date === key && b.status !== 'CANCELLED') || classes.some((c) => c.dayOfWeek === WEEKDAYS[d.getDay()]);
  });

  return (
    <div className="space-y-4">
      <h2 className="font-bold text-lg dark:text-white">Next 7 days</h2>
      {!hasAnything && (
        <div className="bg-[var(--color-surface)] rounded-lg border border-dashed border-[var(--color-border)]">
          <EmptyState icon={<CalendarDays className="h-8 w-8" />} title="Nothing scheduled this week" hint="Session requests from members and group classes you lead will fill this in." />
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {days.map((d) => {
          const key = localDateString(d);
          const sessions = bookings.filter((b) => b.date === key && b.status !== 'CANCELLED');
          const todaysClasses = classes.filter((c) => c.dayOfWeek === WEEKDAYS[d.getDay()]);
          const items = [
            ...sessions.map((b) => ({ id: b.id, time: b.time, title: b.user?.username, sub: `PT session, ${b.status.toLowerCase()}`, tone: b.status === 'CONFIRMED' ? 'blue' : 'amber' })),
            ...todaysClasses.map((c) => ({ id: c.id, time: c.startTime ?? '', title: c.name, sub: `Group class${c.location ? `, ${c.location}` : ''}`, tone: 'purple' })),
          ].sort((a, b) => a.time.localeCompare(b.time));
          const toneClass: Record<string, string> = {
            blue: 'border-l-blue-500',
            amber: 'border-l-amber-500',
            purple: 'border-l-purple-500',
          };
          return (
            <div key={key} className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
                {d.toLocaleDateString('en-IN', { weekday: 'short' })} {d.getDate()} {d.toLocaleDateString('en-IN', { month: 'short' })}
                {key === localDateString() && <span className="ml-2 text-[var(--color-primary)]">Today</span>}
              </p>
              <div className="mt-3 space-y-2">
                {items.length === 0 && <p className="text-sm text-gray-400">Free day</p>}
                {items.map((it) => (
                  <div key={it.id} className={`rounded-md border-l-4 bg-gray-50 dark:bg-white/5 px-3 py-2 ${toneClass[it.tone]}`}>
                    <p className="text-sm font-bold dark:text-white truncate">{it.time} {it.title}</p>
                    <p className="text-xs text-gray-500">{it.sub}</p>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
