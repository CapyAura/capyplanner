import { formatWeekRange, WEEKDAYS_SHORT } from "@/lib/dates/calendar";
import { closeElapsedWeeks } from "@/features/weekly-plans/service";
import { loadStats } from "@/features/stats/queries";

export const dynamic = "force-dynamic";

const CARD = "rounded-md border border-border-subtle bg-card p-4 shadow-level-2";
const LABEL = "font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-ink-muted";

/** Percentages are rounded once, at render; `N/A` marks an empty denominator. */
function show(value: number | null): string {
  return value === null ? "N/A" : `${value}%`;
}

export default async function StatsPage() {
  await closeElapsedWeeks();
  const stats = await loadStats();

  return (
    <section className="mx-auto w-full max-w-[1024px] space-y-4">
      <header>
        <p className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-ink-muted">
          Consistency
        </p>
        <h1 className="mt-1 text-[26px] font-semibold leading-tight tracking-[-0.015em] text-ink">STATS</h1>
        <p className="mt-1 text-[13px] text-ink-secondary">
          Weekly and overall completion, weekday counts, and streaks. Past weeks stay as they closed.
        </p>
      </header>

      {stats.isEmpty ? (
        <div className="rounded-md border border-border-subtle bg-card px-6 py-16 text-center shadow-level-2">
          <p className="text-[15px] font-semibold text-ink">Nothing to measure yet</p>
          <p className="mt-1 text-[13px] text-ink-secondary">
            Stats are built from Weekly Plan Sessions and completed tasks. Add Sessions to a plan and they
            start counting.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <div className={CARD}>
              <p className={LABEL}>Overall completion</p>
              <p className="mt-1 text-[28px] font-semibold leading-9 tracking-[-0.015em] text-ink">
                {show(stats.overall.percent)}
              </p>
              <p className="font-mono text-[11px] text-ink-muted">
                {stats.overall.completed}/{stats.overall.planned} Session memberships
              </p>
            </div>
            <div className={CARD}>
              <p className={LABEL}>Current streak</p>
              <p className="mt-1 text-[28px] font-semibold leading-9 tracking-[-0.015em] text-ink">
                {stats.streak.current}
              </p>
              <p className="font-mono text-[11px] text-ink-muted">
                {stats.streak.current === 1 ? "day in a row" : "days in a row"}
              </p>
            </div>
            <div className={CARD}>
              <p className={LABEL}>Longest streak</p>
              <p className="mt-1 text-[28px] font-semibold leading-9 tracking-[-0.015em] text-ink">
                {stats.streak.longest}
              </p>
              <p className="font-mono text-[11px] text-ink-muted">
                {stats.streak.longest === 1 ? "day" : "days"}
              </p>
            </div>
          </div>

          <div className={CARD}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[16px] font-semibold text-ink">Weekly completion</h2>
              <span className="font-mono text-[10px] text-ink-muted">Latest week first</span>
            </div>
            <ul className="mt-2 divide-y divide-border-subtle">
              {stats.weeks.map((week) => (
                <li key={week.weekStart} className="flex items-center gap-3 py-1.5">
                  <span className="w-40 shrink-0 font-mono text-[12px] text-ink">
                    {formatWeekRange(week.weekStart)}
                  </span>
                  <span className="w-16 shrink-0">
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-medium ${
                        week.weekStatus === "closed"
                          ? "bg-subtle text-ink-muted"
                          : "bg-sage-light text-secondary"
                      }`}
                    >
                      {week.weekStatus === "closed" ? "closed" : "open"}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block h-1.5 overflow-hidden rounded-full bg-subtle">
                      <span
                        className="block h-full rounded-full bg-secondary"
                        style={{ width: `${week.percent ?? 0}%` }}
                      />
                    </span>
                  </span>
                  <span className="w-20 shrink-0 text-right font-mono text-[11px] text-ink-secondary">
                    {week.completed}/{week.planned}
                  </span>
                  <span className="w-10 shrink-0 text-right font-mono text-[11px] text-ink">
                    {show(week.percent)}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className={CARD}>
            <h2 className="text-[16px] font-semibold text-ink">Completion by weekday</h2>
            <p className="mt-0.5 text-[12px] text-ink-muted">
              Count is what you finished that day, including one-off tasks. Rate is Sessions finished on the
              day they were planned.
            </p>
            <table className="mt-2 w-full border-collapse text-[12px]">
              <thead>
                <tr className="text-left">
                  <th scope="col" className={`${LABEL} pb-1`}>
                    Weekday
                  </th>
                  <th scope="col" className={`${LABEL} pb-1 text-right`}>
                    Completed
                  </th>
                  <th scope="col" className={`${LABEL} pb-1 text-right`}>
                    Planned
                  </th>
                  <th scope="col" className={`${LABEL} pb-1 text-right`}>
                    On planned day
                  </th>
                  <th scope="col" className={`${LABEL} pb-1 text-right`}>
                    Rate
                  </th>
                </tr>
              </thead>
              <tbody>
                {stats.weekdays.map((day, index) => (
                  <tr key={WEEKDAYS_SHORT[index]} className="border-t border-border-subtle">
                    <th scope="row" className="py-1.5 text-left font-mono text-[11px] font-medium text-ink">
                      {WEEKDAYS_SHORT[index]}
                    </th>
                    <td className="py-1.5 text-right font-mono text-[11px] text-ink">{day.actual}</td>
                    <td className="py-1.5 text-right font-mono text-[11px] text-ink-secondary">
                      {day.planned}
                    </td>
                    <td className="py-1.5 text-right font-mono text-[11px] text-ink-secondary">
                      {day.completedOnPlannedDay}
                    </td>
                    <td
                      className={`py-1.5 text-right font-mono text-[11px] ${
                        day.rate === null ? "text-ink-muted" : "text-ink"
                      }`}
                    >
                      {show(day.rate)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
