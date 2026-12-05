/** What every dashboard action returns to the form that called it. */
export type ActionResult =
  { ok: true; warning?: string } | { ok: false; error: string; issues?: string[] };
