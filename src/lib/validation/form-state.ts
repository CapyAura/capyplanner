export interface FormState {
  error: string | null;
  /** Increments on each successful submit so forms can reset themselves. */
  ok: number;
}

export const EMPTY_FORM_STATE: FormState = { error: null, ok: 0 };
