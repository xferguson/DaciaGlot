// Pure view models for the dialogue list and run (PRD FR-DL1…DL5).
import { focusParam, situationName } from "./lists.js";

/** "Ready · 5 of 5 lines learned" / "1 new line" / "Learn 3 new lines first", plus the best run so far. */
export function rowStatus(row) {
  const n = row.fresh.length;
  const lines = `${row.known} of ${row.total} lines learned`;
  const head = n === 0 ? `Ready · ${lines}` : row.ready ? `Ready · ${n} new line` : `Learn ${n} new lines first · ${lines}`;
  const best = row.best ? ` · best ${row.best.correct}/${row.best.total}` : "";
  return head + best;
}

/** A Learn session on the dialogue's situation, which introduces its unseen sentences through the i+1 engine. */
export function learnHref(situation) {
  return `#/session?mode=learn${focusParam([{ type: "situation", id: situation }])}`;
}

/** "Learn more · Stand-up": the Learn session picks the next sentences of that situation. */
export const learnLabel = (situation) => `Learn more · ${situationName(situation)}`;

/** "Ioana · Stand-up" */
export const rowSubtitle = (row) => [row.partner, situationName(row.situation)].filter(Boolean).join(" · ");

/** Summary line for a finished run. */
export function runSummary({ correct, total }) {
  if (!total) return "Nothing to say in this one.";
  if (correct === total) return `All ${total} of your lines right.`;
  return `${correct} of ${total} of your lines right.`;
}

/** Label of the button under a partner line: "Your turn" when you speak next, else "Next" (or "Finish" at the end). */
export function nextLabel(nextTurn) {
  if (!nextTurn) return "Finish";
  return nextTurn.by === "you" ? "Your turn" : "Next";
}
