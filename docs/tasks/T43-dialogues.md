# T43 · Dialogues: practise conversations built from your sentences

| | |
|---|---|
| **Phase** | 3.8 |
| **Depends on** | none (builds on T35 answer modes, T38 credit, T40 priming) |
| **Experiment** | [EXP-13](../EXPERIMENTS.md#exp-13--dialogues--t43) |

## Owns (files you may create or change)

- `app/content/dialogues/A1.json` (new), `app/content/manifest.json` (`packs.dialogues`, `contentVersion`)
- `app/js/core/dialogue.js` (new); `app/js/data/content.js` (load + index dialogues); `app/js/data/store.js` (`dialogues: {}` default)
- `app/js/ui/components/cards/card-dialogue.js`, `app/js/ui/models/dialogues.js`, `app/js/ui/views/dialogues.js`, `app/js/ui/views/dialogue.js` (new)
- `app/js/router.js`, `app/js/main.js` (routes), `app/js/ui/views/home.js` (link), `app/css/app.css`
- `scripts/validate-content.mjs` (rule 15), `test/dialogue.test.mjs` (new), `test/content.test.mjs`, `test/store.test.mjs`
- `app/sw.js` precache + version, `app/js/version.js`
- `docs/PRD.md` §4.10, §7; `docs/ARCHITECTURE.md` §1, §2, §4, §12; `docs/CONTENT_GUIDE.md` §1, §2.5, §4; `docs/EXPERIMENTS.md` EXP-13

## Read first (only these)

- PRD §4.10 (FR-DL1–DL5), FR-R7, FR-S14; ARCHITECTURE §12; CONTENT_GUIDE §2.5

## Goal

The owner asked for practice "in the context of dialogue … as a next step of having the flashcards". Dialogues reuse the sentences already learned: the partner speaks, you answer.

## Spec

See PRD FR-DL1–DL5 and ARCHITECTURE §12. In short:

- A dialogue is a list of turns; your lines are sentence ids, partner lines are sentence ids or short inline `ro`/`en`.
- Ready when at most one of your lines is unseen; unseen lines are modelled first and earn nothing.
- Correct lines credit their produced cloze forms via `creditProduced` (FR-R7), minus forms already on screen in the dialogue. Wrong lines change nothing.
- No auto-advance. Finished runs are recorded in `state.dialogues` and add minutes to the day.

## Acceptance criteria

- [x] Home links to a Dialogues list; each row shows partner, situation, "n of m lines learned" and the best run; not-ready rows offer a Learn session on the situation.
- [x] A run shows partner lines as bubbles (audio, English on tap, autoplay per setting) and your lines as an answer card with say / tiles / type.
- [x] Correct, known, unprimed lines credit their forms; wrong, modelled or primed lines don't (tests).
- [x] Nothing advances without a tap (test).
- [x] ≥ 10 dialogues covering every situation but `me`; every turn resolves; validator rule 15 with tests.
- [x] `node --test`, `node scripts/validate-content.mjs`, `node scripts/lint.mjs` pass; headless check at 375 px, light and dark.
