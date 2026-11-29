// Dialogue practice (PRD FR-DL1…DL5, ARCHITECTURE §12). A dialogue strings existing sentences into a conversation: the
// partner's lines are listened to, the learner's lines are produced (EN → RO, like an `er` card). Pure.
import { erUnits } from "./cards.js";
import { erMisses } from "./review.js";
import { creditProduced } from "./credit.js";
import { unitsForSentence } from "./units.js";
import { isPatternUnit } from "./unit-id.js";
import { cmpStr } from "./sort.js";

/** i+1 (FR-DL2): a dialogue is "ready" when at most this many of your lines are sentences you have not met yet. */
export const DIALOGUE_NEW_MAX = 1;

/**
 * The dialogue's turns resolved against the content: `{by, ro, en, sentenceId}` (`sentenceId` null for an inline
 * partner line). Turns whose sentence is missing or retired are dropped, so an old dialogue never breaks.
 */
export function dialogueTurns(dialogue, content) {
  const out = [];
  for (const t of dialogue.turns ?? []) {
    if (t.s) {
      const s = content.sentences.get(t.s);
      if (s) out.push({ by: t.by, ro: s.ro, en: s.en, sentenceId: s.id });
    } else if (t.by === "them" && t.ro) {
      out.push({ by: "them", ro: t.ro, en: t.en ?? "", sentenceId: null });
    }
  }
  return out;
}

/** Ids of the sentences the learner says, in order, without repeats. */
export function yourSentenceIds(dialogue, content) {
  return [...new Set(dialogueTurns(dialogue, content).filter((t) => t.by === "you").map((t) => t.sentenceId))];
}

/**
 * How ready the learner is for a dialogue: `known` of `total` of their lines are sentences they have met (`seenSentences`);
 * `fresh` lists the others. `ready` when no more than `DIALOGUE_NEW_MAX` are fresh.
 */
export function dialogueReadiness(dialogue, state, content) {
  const ids = yourSentenceIds(dialogue, content);
  const fresh = ids.filter((id) => !(id in state.seenSentences));
  return { total: ids.length, known: ids.length - fresh.length, fresh, ready: fresh.length <= DIALOGUE_NEW_MAX };
}

/**
 * Rows for the dialogue list: every dialogue with its readiness and past runs (`state.dialogues`). Ready ones first,
 * then those with the fewest new lines, then by title.
 */
export function dialogueRows(state, content) {
  const rows = [...(content.dialogues?.values() ?? [])].map((d) => {
    const r = dialogueReadiness(d, state, content);
    const rec = state.dialogues?.[d.id] ?? null;
    return { id: d.id, title: d.title, situation: d.situation, partner: d.partner, setting: d.setting ?? "", ...r, runs: rec?.runs ?? 0, best: rec?.best ?? null };
  });
  return rows.sort((a, b) => (b.ready - a.ready) || (a.fresh.length - b.fresh.length) || cmpStr(a.title, b.title));
}

/** Word-form units a line puts on screen (pattern units excluded): what the priming guard tracks (FR-S14). */
export function lineUnits(sentence) {
  return sentence ? unitsForSentence(sentence).filter((u) => !isPatternUnit(u)) : [];
}

/**
 * FR-DL3: credit for one of your lines. Only a correct answer earns credit, and only for its cloze units that were not
 * already on screen in this dialogue (`onScreen`, a Set of unit ids; FR-S14) and only when the line was not modelled
 * for you first (`isNew`). The credit is `creditProduced` (FR-R7): on-time `fm` cards get a review at `grade`, early
 * ones familiarity credit. A wrong line changes nothing: dialogues are practice, the flashcards keep the score.
 * `diff` is the `checkAnswer` diff. Returns a new state (the same one when nothing changed).
 */
export function creditLine(state, { sentence, diff, grade, isNew = false, onScreen = new Set() }, now) {
  if (!sentence || isNew || grade < 2) return state;
  const parts = erMisses(sentence, diff);
  const ok = parts ? parts.ok : erUnits(sentence).map(({ u }) => u);
  const units = ok.filter((u) => !isPatternUnit(u) && !onScreen.has(u));
  return units.length ? creditProduced(state, units, grade, now) : state;
}

/**
 * Record a finished run of a dialogue in `state.dialogues[id]`: `runs`, `best` (`{correct, total}` with the most
 * correct lines) and `lastAt`. Returns a new state.
 */
export function recordDialogue(state, id, { correct, total }, now) {
  const prev = state.dialogues?.[id];
  const best = !prev?.best || correct > prev.best.correct ? { correct, total } : prev.best;
  return { ...state, dialogues: { ...state.dialogues, [id]: { runs: (prev?.runs ?? 0) + 1, best, lastAt: now } } };
}
