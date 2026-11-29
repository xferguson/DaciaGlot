// Dialogue practice (PRD FR-DL1…DL5): the pure core, the content and validator rules, and the list and run views.
import { test, mock, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { installFakeDom } from "./helpers/fake-dom.mjs";
import { makeContent, sentence, state, NOW } from "./helpers/mini-content.mjs";
import { indexContent } from "../app/js/data/content.js";
import { State } from "../app/js/core/fsrs.js";
import { fmIdForUnit } from "../app/js/core/cards.js";
import {
  dialogueTurns, yourSentenceIds, dialogueReadiness, dialogueRows, creditLine, recordDialogue, lineUnits, DIALOGUE_NEW_MAX,
} from "../app/js/core/dialogue.js";
import { rowStatus, nextLabel, runSummary } from "../app/js/ui/models/dialogues.js";
import { validateContent, readContentDir } from "../scripts/validate-content.mjs";
import { parseHash } from "../app/js/router.js";

installFakeDom();
const { render: renderList } = await import("../app/js/ui/views/dialogues.js");
const { render: renderRun } = await import("../app/js/ui/views/dialogue.js");

const DAY = 86400000;
const u = (lex) => ({ lex, form: "base" });
// "a<i> b<i>": the first token is a cloze.
const sents = Array.from({ length: 5 }, (_, i) => sentence(`s${i}`, `a${i} b${i}`, [u(`a${i}`), u(`b${i}`)], { en: `e${i}` }));
const lexemes = sents.flatMap((_, i) => ["a", "b"].map((p) => ({ id: `${p}${i}`, lemma: `${p}${i}`, pos: "noun", gloss: "g", forms: { base: `${p}${i}` } })));
const D1 = {
  id: "d1", title: "Zed talk", situation: "standup", level: "A1", partner: "Ioana", setting: "A chat.",
  turns: [{ by: "them", s: "s0" }, { by: "you", s: "s1" }, { by: "them", ro: "Și?", en: "And?" }, { by: "you", s: "s2" }, { by: "them", s: "gone" }],
};
const D2 = { id: "d2", title: "Alpha talk", situation: "table", level: "A1", partner: "Mihai", turns: [{ by: "you", s: "s3" }, { by: "you", s: "s4" }, { by: "you", s: "s1" }] };
const content = indexContent({ manifest: { contentVersion: "t" }, patterns: [], lexemes, sentences: sents, levels: [], dialogues: [D1, D2] });
const seen = (st, ...ids) => { for (const id of ids) st.seenSentences[id] = NOW - DAY; return st; };
const reviewCard = (lastAgoDays, gapDays) => ({
  due: NOW - lastAgoDays * DAY + gapDays * DAY, stability: gapDays, difficulty: 5, reps: 3, lapses: 0, state: State.Review, step: 0, lastReview: NOW - lastAgoDays * DAY,
});

// ---------- core ----------

test("dialogueTurns resolves sentence ids and inline partner lines, dropping missing sentences", () => {
  const turns = dialogueTurns(D1, content);
  assert.deepEqual(turns.map((t) => [t.by, t.ro, t.sentenceId]), [
    ["them", "a0 b0", "s0"], ["you", "a1 b1", "s1"], ["them", "Și?", null], ["you", "a2 b2", "s2"],
  ]);
  assert.deepEqual(yourSentenceIds(D1, content), ["s1", "s2"]);
});

test("readiness: ready when at most one of your lines is new (i+1)", () => {
  assert.equal(DIALOGUE_NEW_MAX, 1);
  assert.deepEqual(dialogueReadiness(D1, state(), content), { total: 2, known: 0, fresh: ["s1", "s2"], ready: false });
  assert.equal(dialogueReadiness(D1, seen(state(), "s1"), content).ready, true);
  assert.deepEqual(dialogueReadiness(D1, seen(state(), "s1", "s2"), content).fresh, []);
});

test("dialogueRows: ready first, then fewest new lines, then title; carries the best run", () => {
  const st = recordDialogue(seen(state(), "s1", "s2"), "d2", { correct: 1, total: 3 }, NOW);
  const rows = dialogueRows(st, content);
  assert.deepEqual(rows.map((r) => [r.id, r.ready, r.fresh.length]), [["d1", true, 0], ["d2", false, 2]]);
  assert.deepEqual(rows[1].best, { correct: 1, total: 3 });
  assert.equal(rows[1].runs, 1);
  assert.deepEqual(dialogueRows(state(), makeContent(sents, lexemes)), [], "content without dialogues");
});

test("creditLine: a correct line reviews its on-time cloze form; wrong, modelled or primed lines earn nothing", () => {
  const fm = fmIdForUnit("a1.base");
  const st = state();
  st.cards[fm] = reviewCard(10, 10); // a full gap has passed: on time
  const s1 = content.sentences.get("s1");
  const diff = [{ status: "ok" }, { status: "ok" }];
  const credited = creditLine(st, { sentence: s1, diff, grade: 3 }, NOW);
  assert.equal(credited.cards[fm].lastReview, NOW);
  assert.ok(credited.cards[fm].due > st.cards[fm].due, "the gap grows");
  assert.equal(creditLine(st, { sentence: s1, diff, grade: 1 }, NOW), st, "wrong");
  assert.equal(creditLine(st, { sentence: s1, diff, grade: 3, isNew: true }, NOW), st, "modelled first");
  assert.equal(creditLine(st, { sentence: s1, diff, grade: 3, onScreen: new Set(["a1.base"]) }, NOW), st, "primed");
  const missed = creditLine(st, { sentence: s1, diff: [{ status: "wrong" }, { status: "ok" }], grade: 3 }, NOW);
  assert.equal(missed.cards[fm], st.cards[fm], "a missed token is not credited");
  assert.equal(st.cards[fm].lastReview, NOW - 10 * DAY, "input not mutated");
});

test("recordDialogue keeps the run count, the best run and the last time", () => {
  let st = recordDialogue(state(), "d1", { correct: 1, total: 2 }, NOW);
  st = recordDialogue(st, "d1", { correct: 2, total: 2 }, NOW + 1);
  st = recordDialogue(st, "d1", { correct: 0, total: 2 }, NOW + 2);
  assert.deepEqual(st.dialogues.d1, { runs: 3, best: { correct: 2, total: 2 }, lastAt: NOW + 2 });
});

test("lineUnits lists word-form units only", () => {
  assert.deepEqual(lineUnits(content.sentences.get("s0")), ["a0.base", "b0.base"]);
  assert.deepEqual(lineUnits(null), []);
});

test("view models: status, next label and summary text", () => {
  assert.equal(rowStatus({ fresh: [], known: 2, total: 2, ready: true, best: { correct: 1, total: 2 } }), "Ready · 2 of 2 lines learned · best 1/2");
  assert.equal(rowStatus({ fresh: ["x"], known: 1, total: 2, ready: true, best: null }), "Ready · 1 new line");
  assert.equal(rowStatus({ fresh: ["x", "y"], known: 0, total: 2, ready: false, best: null }), "Learn 2 new lines first · 0 of 2 lines learned");
  assert.equal(nextLabel({ by: "you" }), "Your turn");
  assert.equal(nextLabel({ by: "them" }), "Next");
  assert.equal(nextLabel(undefined), "Finish");
  assert.equal(runSummary({ correct: 2, total: 2 }), "All 2 of your lines right.");
  assert.equal(runSummary({ correct: 1, total: 2 }), "1 of 2 of your lines right.");
});

test("router knows the dialogue routes; a single dialogue needs an id", () => {
  assert.deepEqual(parseHash("#/dialogues"), { name: "dialogues", params: {}, known: true });
  assert.deepEqual(parseHash("#/dialogue/d-a1-x"), { name: "dialogue", params: { id: "d-a1-x" }, known: true });
  assert.equal(parseHash("#/dialogue").known, false);
});

// ---------- real content and the validator ----------

const CONTENT = join(dirname(fileURLToPath(import.meta.url)), "../app/content");

test("real content: dialogues load, every turn resolves, and every situation has one", () => {
  const { raw, fileOf } = readContentDir(CONTENT);
  assert.deepEqual(validateContent(raw, { fileOf }).errors, []);
  const c = indexContent(raw);
  assert.ok(c.dialogues.size >= 10);
  const sits = new Set();
  for (const d of c.dialogues.values()) {
    assert.equal(dialogueTurns(d, c).length, d.turns.length, `${d.id}: a turn did not resolve`);
    assert.ok(yourSentenceIds(d, c).length >= 2, d.id);
    sits.add(d.situation);
  }
  for (const s of ["standup", "decisions", "coaching", "domain", "table", "getting-to-know", "news", "meta"]) assert.ok(sits.has(s), s);
});

test("rule 15 catches bad dialogues", () => {
  const { raw } = readContentDir(CONTENT);
  const bad = [
    { id: "x1", title: "T", situation: "nope", level: "A1", turns: [{ by: "you", s: "s-a1-meta-0003" }, { by: "you", s: "s-a1-meta-0004" }] },
    { id: "x2", title: "T", situation: "meta", level: "A1", turns: [{ by: "you", ro: "Nu.", en: "No." }, { by: "you", s: "missing" }, { by: "me", s: "s-a1-meta-0003" }] },
    { id: "x3", title: "T", situation: "meta", level: "A1", turns: [{ by: "them", ro: "Ş" , en: "x" }, { by: "them", ro: "Da." }, { by: "you", s: "s-a1-meta-0003" }] },
    { id: "x3", title: "", situation: "meta", level: "B9", turns: [] },
  ];
  const { errors } = validateContent({ ...raw, dialogues: bad });
  const msgs = errors.map((e) => `${e.id} ${e.rule} ${e.message}`);
  const has = (re) => assert.ok(msgs.some((m) => re.test(m)), `${re} in\n${msgs.join("\n")}`);
  has(/^x1 15 situation "nope"/);
  has(/^x2 15 turn 0: your lines must be sentence ids/);
  has(/^x2 15 turn 1: unknown or retired sentence "missing"/);
  has(/^x2 15 turn 2: by must be/);
  has(/^x3 15 turn 1: an inline partner line needs ro and en/);
  has(/^x3 15 a dialogue needs at least 2 of your lines/);
  has(/^x3 8 forbidden character "Ş"/);
  has(/^x3 1 duplicate dialogue id/);
  has(/^x3 15 level "B9"/);
  has(/^x3 15 dialogue has no title/);
});

// ---------- views ----------

beforeEach(() => mock.timers.enable({ apis: ["Date", "setTimeout"], now: NOW }));
afterEach(() => mock.timers.reset());

function mount(render, st, params = {}) {
  const root = document.createElement("div");
  document.body.append(root);
  const spoken = [];
  const navs = [];
  const ctx = {
    state: st, content, route: { params }, saves: 0,
    tts: { speak: (text) => { spoken.push(text); return Promise.resolve(); } },
    update(fn) { ctx.state = fn(ctx.state); ctx.saves++; return ctx.state; },
    updateSettings(patch) { return ctx.update((s) => ({ ...s, settings: { ...s.settings, ...patch } })); },
    navigate: (h) => navs.push(h),
  };
  const cleanup = render(root, ctx);
  const labels = () => root.querySelectorAll("button").map((b) => b.textContent);
  const tap = (label) => {
    const b = root.querySelectorAll("button").find((x) => x.textContent === label);
    assert.ok(b, `no "${label}" button; have: ${labels().join(" | ")}`);
    b.click();
  };
  const bubbles = () => root.querySelectorAll(".bubble").map((b) => [b.dataset.by, b.querySelector(".ro").textContent]);
  const say = (text) => {
    root.querySelector(".turn-slot input").value = text;
    tap("Check");
  };
  return { root, ctx, spoken, navs, cleanup, labels, tap, bubbles, say };
}

test("list view: one row per dialogue, linking to it; not-ready ones offer a Learn session", () => {
  const c = mount(renderList, seen(state(), "s1", "s2"));
  const links = c.root.querySelectorAll(".dialogue-list a.list-row");
  assert.deepEqual(links.map((a) => a.href), ["#/dialogue/d1", "#/dialogue/d2"]);
  assert.match(links[0].textContent, /Zed talk/);
  assert.match(links[0].textContent, /Ready · 2 of 2 lines learned/);
  const learn = c.root.querySelectorAll(".dialogue-row .btn");
  assert.equal(learn.length, 1);
  assert.match(learn[0].href, /^#\/session\?mode=learn&f=situation%3Atable$/);
});

test("run view: partner line, your typed line, credit, then the summary; nothing advances by itself", () => {
  const st = seen(state(), "s1", "s2");
  st.settings.answerMode = "type";
  st.cards[fmIdForUnit("a2.base")] = reviewCard(10, 10);
  st.cards[fmIdForUnit("a1.base")] = reviewCard(10, 10);
  const c = mount(renderRun, st, { id: "d1" });
  assert.equal(c.root.querySelector("h1").textContent, "Zed talk");
  assert.deepEqual(c.bubbles(), [["them", "a0 b0"]]);
  assert.deepEqual(c.spoken, ["a0 b0"], "the partner line plays (autoplay on)");
  mock.timers.tick(60000);
  assert.deepEqual(c.bubbles(), [["them", "a0 b0"]], "still waiting for a tap");
  c.tap("Your turn");
  assert.match(c.root.querySelector(".card-dialogue .en").textContent, /e1/);
  assert.equal(c.root.querySelector(".card-dialogue .model").hidden, true, "a known line is not modelled");
  c.say("a1 b1");
  c.tap("Medium");
  assert.equal(c.ctx.state.cards[fmIdForUnit("a1.base")].lastReview, NOW + 60000, "credited");
  assert.deepEqual(c.bubbles(), [["them", "a0 b0"], ["you", "a1 b1"], ["them", "Și?"]]);
  assert.ok(c.root.querySelectorAll(".bubble")[1].className.includes("ok"));
  c.tap("Your turn");
  c.say("zzz");
  c.say("zzz"); // one retry, then the answer is shown
  c.tap("Continue");
  assert.equal(c.ctx.state.cards[fmIdForUnit("a2.base")].lastReview, NOW - 10 * DAY, "a wrong line is not credited");
  assert.ok(c.root.querySelectorAll(".bubble")[3].className.includes("bad"));
  assert.match(c.root.querySelector(".dialogue-done").textContent, /1 of 2 of your lines right\./);
  assert.deepEqual(c.ctx.state.dialogues.d1, { runs: 1, best: { correct: 1, total: 2 }, lastAt: NOW + 60000 });
  c.tap("Again");
  assert.deepEqual(c.bubbles(), [["them", "a0 b0"]], "a fresh run");
  c.cleanup();
});

test("run view: a line you have not met is modelled first and earns no credit", () => {
  const st = state();
  st.settings.answerMode = "type";
  st.settings.autoplay = false;
  st.cards[fmIdForUnit("a3.base")] = reviewCard(10, 10);
  const c = mount(renderRun, st, { id: "d2" });
  assert.deepEqual(c.spoken, []);
  const model = c.root.querySelector(".card-dialogue .model");
  assert.equal(model.hidden, false);
  assert.equal(model.querySelector(".model-ro").textContent, "a3 b3");
  assert.match(c.root.querySelector(".turn-label").textContent, /New line/);
  c.say("a3 b3");
  c.tap("Easy");
  assert.equal(c.ctx.state.cards[fmIdForUnit("a3.base")].lastReview, NOW - 10 * DAY);
  assert.deepEqual(c.bubbles(), [["you", "a3 b3"]]);
});

test("run view: an unknown id shows a way back", () => {
  const c = mount(renderRun, state(), { id: "nope" });
  assert.match(c.root.textContent, /Unknown dialogue/);
  assert.equal(c.root.querySelector("a").href, "#/dialogues");
});
