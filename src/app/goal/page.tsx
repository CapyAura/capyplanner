import { GoalBoard } from "@/features/goals/components/GoalBoard";
import { loadGoalTree } from "@/features/goals/queries";
import { closeElapsedWeeks } from "@/features/weekly-plans/service";

export const dynamic = "force-dynamic";

export default async function GoalPage() {
  await closeElapsedWeeks();
  const goals = await loadGoalTree();
  const totals = goals.reduce(
    (sum, goal) => ({
      sessions: sum.sessions + goal.sessionCount,
      completed: sum.completed + goal.completedCount,
    }),
    { sessions: 0, completed: 0 },
  );

  return (
    <section className="mx-auto w-full max-w-[1024px] space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-ink-muted">
            Purposeful planning
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.015em] text-ink">GOALS</h1>
            <span className="rounded-full bg-sage-light px-2.5 py-0.5 font-mono text-[10px] font-medium text-secondary">
              {goals.length} {goals.length === 1 ? "goal" : "goals"}
            </span>
          </div>
          <p className="mt-1 text-[13px] text-ink-secondary">
            Manage the hierarchy from Goal → Project → Session, each Session with one shared completion state.
          </p>
        </div>

        <dl className="flex items-center gap-4 rounded-md border border-border-subtle bg-card px-4 py-2 shadow-level-2">
          <div>
            <dt className="font-mono text-[10px] uppercase tracking-[0.05em] text-ink-muted">Completed</dt>
            <dd className="text-[20px] font-semibold text-primary">
              {totals.completed}
              <span className="text-[13px] font-normal text-ink-muted"> / {totals.sessions} sessions</span>
            </dd>
          </div>
        </dl>
      </header>

      <GoalBoard goals={goals} />
    </section>
  );
}
