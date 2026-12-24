import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Salad, Trash2, X } from 'lucide-react';
import { assignDiet, deleteDiet, getGymDiets, parseNutritionMeals, type NutritionMeal } from '../api/nutrition.api';
import { errorText } from '../utils/errorText';
import { ConfirmDialog } from './ConfirmDialog';
import EmptyState from './ui/EmptyState';

const START: NutritionMeal[] = ['Breakfast', 'Lunch', 'Dinner'].map((label) => ({ label, items: '' }));
type Member = { id: string; status: string; user?: { username: string } };

/** Diet plans a trainer or the gym writes for members. */
export default function DietPlans({ gymId, members }: { gymId: string; members: Member[] }) {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ['gym-diets', gymId] });
  const { data: plans = [], isLoading } = useQuery({ queryKey: ['gym-diets', gymId], queryFn: () => getGymDiets(gymId) });
  const [form, setForm] = useState({ memberId: '', title: '', calories: '' });
  const [meals, setMeals] = useState(START);
  const [removing, setRemoving] = useState<{ id: string; title: string } | null>(null);
  const filled = meals.filter((m) => m.items.trim());

  const assign = useMutation({
    mutationFn: () => assignDiet(form.memberId, { title: form.title.trim(), calories: form.calories ? Number(form.calories) : null, meals: JSON.stringify(filled) }),
    onSuccess: () => { setForm({ memberId: '', title: '', calories: '' }); setMeals(START); refresh(); },
  });
  const remove = useMutation({ mutationFn: deleteDiet, onSuccess: refresh, onSettled: () => setRemoving(null) });
  const setMeal = (i: number, patch: Partial<NutritionMeal>) => setMeals(meals.map((m, x) => (x === i ? { ...m, ...patch } : m)));

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <form className="space-y-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6" onSubmit={(e) => { e.preventDefault(); assign.mutate(); }}>
        <h2 className="text-lg font-bold dark:text-white">Write a diet plan</h2>
        <label className="block text-sm font-semibold">Member
          <select required className="input-field mt-1.5" value={form.memberId} onChange={(e) => setForm({ ...form, memberId: e.target.value })}>
            <option value="">Choose a member</option>
            {members.filter((m) => m.status === 'ACTIVE').map((m) => <option key={m.id} value={m.id}>{m.user?.username}</option>)}
          </select>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold">Plan name
            <input required minLength={2} maxLength={120} className="input-field mt-1.5" placeholder="Lean bulk" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </label>
          <label className="block text-sm font-semibold">Calories a day (optional)
            <input type="number" min={1} max={10000} className="input-field mt-1.5" value={form.calories} onChange={(e) => setForm({ ...form, calories: e.target.value })} />
          </label>
        </div>
        <fieldset className="space-y-2">
          <legend className="mb-1.5 text-sm font-semibold">Meals</legend>
          {meals.map((meal, i) => (
            <div key={i} className="flex gap-2">
              <input aria-label={`Meal ${i + 1} name`} className="input-field w-32 shrink-0" maxLength={40} value={meal.label} onChange={(e) => setMeal(i, { label: e.target.value })} />
              <input aria-label={`What to eat for ${meal.label || `meal ${i + 1}`}`} className="input-field" maxLength={400} placeholder="Oats, 2 eggs, banana" value={meal.items} onChange={(e) => setMeal(i, { items: e.target.value })} />
              {meals.length > 1 && <button type="button" aria-label={`Remove ${meal.label || `meal ${i + 1}`}`} className="shrink-0 px-1 text-[var(--color-muted)] hover:text-red-600" onClick={() => setMeals(meals.filter((_, x) => x !== i))}><X className="h-4 w-4" /></button>}
            </div>
          ))}
          {meals.length < 8 && <button type="button" className="text-sm font-semibold text-[var(--color-primary)] hover:underline" onClick={() => setMeals([...meals, { label: 'Snack', items: '' }])}>Add a meal</button>}
        </fieldset>
        {assign.isError && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{errorText(assign.error)}</p>}
        {assign.isSuccess && <p role="status" className="text-sm font-semibold text-green-700 dark:text-green-400">Sent. The member can see it under Nutrition.</p>}
        <button type="submit" className="btn-primary min-h-11" disabled={assign.isPending || !filled.length}><Plus className="h-4 w-4" aria-hidden="true" /> {assign.isPending ? 'Sending…' : 'Give this plan'}</button>
      </form>

      <section className="overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]">
        <h2 className="border-b border-[var(--color-border)] px-6 py-4 text-lg font-bold dark:text-white">Plans given ({plans.length})</h2>
        {isLoading ? <p className="p-8 text-center text-[var(--color-muted)]">Loading…</p> : plans.length === 0 ? (
          <EmptyState icon={<Salad className="h-8 w-8" />} title="No diet plans yet" hint="Plans you write for members are listed here." />
        ) : (
          <ul className="max-h-[640px] divide-y divide-[var(--color-border)] overflow-y-auto">
            {plans.map((p) => (
              <li key={p.id} className="px-6 py-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold dark:text-white">{p.title}</p>
                    <p className="text-xs text-[var(--color-muted)]">For {p.user.username}{p.calories ? `, ${p.calories} kcal` : ''}{p.assignedBy ? `, by ${p.assignedBy.username}` : ''}</p>
                  </div>
                  <button type="button" aria-label={`Delete ${p.title}`} className="text-[var(--color-muted)] hover:text-red-600" onClick={() => setRemoving(p)}><Trash2 className="h-4 w-4" /></button>
                </div>
                <dl className="mt-2 space-y-1 text-sm">
                  {parseNutritionMeals(p.meals).map((m, i) => <div key={i} className="flex gap-2"><dt className="shrink-0 font-semibold text-[var(--color-primary)]">{m.label}</dt><dd className="text-[var(--color-muted)]">{m.items}</dd></div>)}
                </dl>
              </li>
            ))}
          </ul>
        )}
      </section>
      <ConfirmDialog open={!!removing} title="Delete this diet plan?" message={`"${removing?.title}" disappears for the member too.`} confirmLabel="Delete" loading={remove.isPending} onConfirm={() => removing && remove.mutate(removing.id)} onCancel={() => setRemoving(null)} />
    </div>
  );
}
