import { DIFFICULTIES, DIFFICULTY_LABELS, type Difficulty } from "../schemas";

const FILLED: Record<Difficulty, number> = { easy: 1, medium: 2, hard: 3 };

/** Three dots; the count is the difficulty. */
export function DifficultyDots({ difficulty }: { difficulty: Difficulty }) {
  return (
    <span
      role="img"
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

/** One dot per level, filled up to the picked level. Clicking a dot picks it. Radios, so an unset value never resets a Session's difficulty. */
export function DifficultyField({ defaultValue = "easy" }: { defaultValue?: Difficulty }) {
  return (
    <fieldset>
      <legend className="font-mono text-[10px] uppercase tracking-[0.05em] text-ink-muted">Difficulty</legend>
      <div className="flex items-center gap-1 [&>label:has(~label>input:checked)>span:first-of-type]:bg-border-strong">
        {DIFFICULTIES.map((level) => (
          <label
            key={level}
            title={DIFFICULTY_LABELS[level]}
            className="cursor-pointer rounded p-1 has-[:checked]:bg-sage-light"
          >
            <input
              type="radio"
              name="difficulty"
              value={level}
              defaultChecked={level === defaultValue}
              className="peer sr-only"
            />
            <span className="block size-2 rounded-full bg-primary" />
            <span className="sr-only">{DIFFICULTY_LABELS[level]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
