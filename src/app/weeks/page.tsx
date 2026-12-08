import Link from "next/link";
import { formatWeekRange, startOfWeek, todayLocal } from "@/lib/dates/calendar";
import { loadWeekSummaries } from "@/features/weekly-plans/queries";
import { closeElapsedWeeks } from "@/features/weekly-plans/service";

export const dynamic = "force-dynamic";

export default async function WeeksPage() {
  await closeElapsedWeeks();

  const today = todayLocal();
  const currentWeek = startOfWeek(today);
  const weeks = await loadWeekSummaries();

  return (
    <section className="mx-auto w-full max-w-[1024px] space-y-4">
      <header>
        <p className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-ink-muted">
          Weekly rhythm
        </p>
        <h1 className="mt-1 text-[26px] font-semibold leading-tight tracking-[-0.015em] text-ink">WEEKS</h1>
        <p className="mt-1 text-[13px] text-ink-secondary">
          One card per official Weekly Plan. Closed weeks keep their membership, dates, and results.
        </p>
      </header>

      {weeks.length === 0 ? (
        <p className="rounded-md border border-dashed border-border-strong bg-card px-4 py-10 text-center text-[13px] text-ink-muted">
          No weekly plans yet.{" "}
          <Link href="/plan" className="text-secondary underline-offset-2 hover:underline">
            Create this week&apos;s plan on PLAN
          </Link>
          .
        </p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {weeks.map((week) => {
            const state =
              week.weekStart === currentWeek ? "current" : week.weekStart > currentWeek ? "upcoming" : "ended";
            const percent = week.totalCount === 0 ? 0 : Math.round((week.completedCount / week.totalCount) * 100);

            return (
              <li key={week.id}>
                <Link
                  href={`/plan?week=${week.weekStart}`}
                  className="block rounded-md border border-border-subtle bg-card p-3 shadow-level-2 transition-colors hover:border-border-strong"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[14px] font-semibold text-ink">{formatWeekRange(week.weekStart)}</p>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-medium ${
                        state === "current"
                          ? "bg-sage-light text-secondary"
                          : state === "upcoming"
                            ? "bg-ochre/20 text-ink-secondary"
                            : "bg-subtle text-ink-muted"
                      }`}
                    >
                      {state}
                    </span>
                  </div>
                  <p className="mt-2 font-mono text-[11px] text-ink-muted">
                    {week.completedCount}/{week.totalCount} completed · {percent}%
                  </p>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-subtle" aria-hidden>
                    <div className="h-full rounded-full bg-secondary" style={{ width: `${percent}%` }} />
                  </div>
                  <p className="mt-1.5 font-mono text-[10px] text-ink-muted">
                    {week.weekStart === currentWeek ? "Open board →" : "View board →"}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
