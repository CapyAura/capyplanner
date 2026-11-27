import { DIFFICULTIES, DIFFICULTY_LABELS, type Difficulty } from "../schemas";

const FILLED: Record<Difficulty, number> = { easy: 1, medium: 2, hard: 3 };

/** Three dots; the count is the difficulty. */
export function DifficultyDots({ difficulty }: { difficulty: Difficulty }) {
  return (
    <span
      className="inline-flex items-center gap-0.5"
      title={DIFFICULTY_LABELS[difficulty]}
      aria-label={`Difficulty: ${DIFFICULTY_LABELS[difficulty]}`}
    >
      {[1, 2, 3].map((step) => (
        <span
          key={step}
          aria-hidden
          className={`size-1.5 rounded-full ${step <= FILLED[difficulty] ? "bg-primary" : "bg-border-strong"}`}
        />
      ))}
    </span>
  );
}

/** Radios, so an unset value never silently resets a Session's difficulty. */
export function DifficultyField({ defaultValue = "medium" }: { defaultValue?: Difficulty }) {
  return (
    <fieldset className="space-y-1">
      <legend className="font-mono text-[10px] uppercase tracking-[0.05em] text-ink-muted">Difficulty</legend>
      <div className="flex items-center gap-1">
        {DIFFICULTIES.map((level) => (
          <label
            key={level}
            className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-ink-secondary has-[:checked]:bg-sage-light has-[:checked]:text-secondary"
          >
            <input
              type="radio"
              name="difficulty"
              value={level}
              defaultChecked={level === defaultValue}
              className="sr-only"
            />
            <DifficultyDots difficulty={level} />
            {DIFFICULTY_LABELS[level]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
