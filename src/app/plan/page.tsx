import Link from "next/link";
import { addDays, formatWeekRange, isIsoDate, startOfWeek, todayLocal, weekdayIndex } from "@/lib/dates/calendar";
import { loadGoalTree } from "@/features/goals/queries";
import { loadWeeklyPlan } from "@/features/weekly-plans/queries";
import { closeElapsedWeeks } from "@/features/weekly-plans/service";
import { WeeklyBoard } from "@/features/weekly-plans/components/WeeklyBoard";
import { TomorrowPanel } from "@/features/daily-plans/components/TomorrowPanel";
import { loadLinkableSessions, loadTomorrowDraft } from "@/features/daily-plans/queries";

export const dynamic = "force-dynamic";

export default async function PlanPage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>;
}) {
  await closeElapsedWeeks();

  const today = todayLocal();
  const params = await searchParams;
  const requested = params.week ?? "";
  const weekStart =
    isIsoDate(requested) && weekdayIndex(requested) === 0 ? requested : startOfWeek(today);

  const [plan, goals, tomorrow, linkable] = await Promise.all([
    loadWeeklyPlan(weekStart, today),
    loadGoalTree(),
    loadTomorrowDraft(addDays(today, 1)),
    loadLinkableSessions(),
  ]);

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-ink-muted">
            Weekly focus
          </p>
          <h1 className="mt-1 text-[26px] font-semibold leading-tight tracking-[-0.015em] text-ink">PLAN</h1>
          <p className="mt-1 text-[13px] text-ink-secondary">
            Assign Sessions from GOAL to days in this week&apos;s one official plan.
          </p>
        </div>
        <WeekNav weekStart={weekStart} isCurrentWeek={weekStart === startOfWeek(today)} />
      </header>

      <TomorrowPanel
        planDate={addDays(today, 1)}
        today={today}
        draft={tomorrow}
        linkableSessions={linkable}
      />

      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <ProjectsPanel goals={goals} />
        <div className="rounded-md border border-border-subtle bg-card p-4 shadow-level-2">
          <WeeklyBoard weekStart={weekStart} today={today} plan={plan} candidates={plan?.candidates ?? []} />
        </div>
      </div>
    </section>
  );
}

function WeekNav({ weekStart, isCurrentWeek }: { weekStart: string; isCurrentWeek: boolean }) {
  const linkClass =
    "rounded border border-border-subtle px-2 py-1 text-[12px] text-ink-secondary hover:bg-canvas";
  return (
    <nav aria-label="Week navigation" className="flex flex-wrap items-center gap-2">
      <Link href={`/plan?week=${addDays(weekStart, -7)}`} className={linkClass} aria-label="Previous week">
        ←
      </Link>
      <div className="rounded-md border border-border-subtle bg-card px-3 py-1 text-center">
        <p className="font-mono text-[12px] font-medium text-ink">{formatWeekRange(weekStart)}</p>
        <p className="font-mono text-[10px] text-ink-muted">
          {isCurrentWeek ? "Current week" : weekStart > startOfWeek(todayLocal()) ? "Upcoming" : "Ended"}
        </p>
      </div>
      <Link href={`/plan?week=${addDays(weekStart, 7)}`} className={linkClass} aria-label="Next week">
        →
      </Link>
      {isCurrentWeek ? null : (
        <Link href="/plan" className={linkClass}>
          This week
        </Link>
      )}
    </nav>
  );
}

function ProjectsPanel({ goals }: { goals: Awaited<ReturnType<typeof loadGoalTree>> }) {
  return (
    <aside className="space-y-2 self-start rounded-md border border-border-subtle bg-card p-4 shadow-level-2">
      <div className="flex items-baseline justify-between">
        <h2 className="text-[16px] font-semibold text-ink">Active Projects</h2>
        <Link href="/goal" className="text-[11px] text-secondary underline-offset-2 hover:underline">
          Manage
        </Link>
      </div>
      {goals.length === 0 ? (
        <p className="text-[13px] text-ink-muted">
          No goals yet. <Link href="/goal" className="text-secondary underline-offset-2 hover:underline">Add one in GOAL</Link>.
        </p>
      ) : (
        <div className="space-y-2">
          {goals.map((goal) => (
            <details key={goal.id} open className="group">
              <summary className="flex cursor-pointer list-none items-center gap-1.5 text-[12px] font-medium text-ink">
                <span aria-hidden className="text-ink-muted transition-transform group-open:rotate-90">
                  ▸
                </span>
                <span className="truncate">{goal.title}</span>
                <span className="font-mono text-[10px] text-ink-muted">P{goal.priority}</span>
              </summary>
              <div className="mt-1 space-y-1 pl-4">
                {goal.projects.length === 0 ? (
                  <p className="text-[11px] text-ink-muted">No projects</p>
                ) : (
                  goal.projects.map((project) => {
                    const open = project.sessions.filter((session) => session.status === "open").length;
                    return (
                      <div key={project.id} className="text-[12px]">
                        <p className="truncate text-ink-secondary">{project.title}</p>
                        <p className="font-mono text-[10px] text-ink-muted">{open} open</p>
                      </div>
                    );
                  })
                )}
              </div>
            </details>
          ))}
        </div>
      )}
    </aside>
  );
}
