// Run one dialogue (PRD FR-DL1…DL5): the partner's lines appear as chat bubbles you listen to; on your turn you say your
// line from its English (the same answer modes as EN→RO cards). Correct lines earn review credit (FR-DL3). Nothing
// moves on by itself: every step ends on a tap (owner preference).
import { dialogueTurns, lineUnits, creditLine, recordDialogue } from "../../core/dialogue.js";
import { gradeFromResult } from "../../core/schedule.js";
import { addMinutes } from "../../core/history.js";
import { renderCard } from "../components/cards/card-dialogue.js";
import { speechFor } from "../components/speech.js";
import { audioButton } from "../components/audio-button.js";
import { button, advanceButton } from "../components/button.js";
import { runSummary, nextLabel } from "../models/dialogues.js";
import { el } from "../dom.js";

function bubble({ by, who, ro, en, result = null, rate }) {
  const b = el("div", { className: `bubble ${by}${result ? ` ${result}` : ""}` });
  b.dataset.by = by;
  b.append(el("span", { className: "who muted", textContent: who }), el("p", { className: "ro", lang: "ro", textContent: ro }));
  const enLine = el("p", { className: "en muted", textContent: en, hidden: by === "them" });
  const row = el("div", { className: "bubble-tools" }, audioButton({ text: ro, rateNormal: rate }));
  if (by === "them" && en) {
    const toggle = button("EN", "btn secondary icon", () => {
      enLine.hidden = !enLine.hidden;
      toggle.setAttribute("aria-pressed", String(!enLine.hidden));
    }, { title: "Show the English" });
    toggle.setAttribute("aria-label", "Show the English");
    toggle.setAttribute("aria-pressed", "false");
    row.append(toggle);
  }
  b.append(enLine, row);
  return b;
}

export function render(root, ctx) {
  const dialogue = ctx.content?.dialogues?.get(ctx.route.params.id);
  if (!dialogue) {
    root.replaceChildren(el("p", { className: "muted", textContent: "Unknown dialogue." }), el("a", { className: "btn secondary block", href: "#/dialogues", textContent: "All dialogues" }));
    return;
  }
  const turns = dialogueTurns(dialogue, ctx.content);
  const speech = () => speechFor({ tts: ctx.tts, settings: ctx.state.settings });
  const partner = dialogue.partner || "Them";
  let seenAtStart, onScreen, results, startedAt, cardCleanup = null, done = false;

  function start() {
    seenAtStart = new Set(Object.keys(ctx.state.seenSentences));
    onScreen = new Set();
    results = [];
    startedAt = Date.now();
    done = false;
    root.replaceChildren();
    const bar = el("div", { className: "session-bar" });
    const end = button("×", "btn secondary icon", () => ctx.navigate("#/dialogues"), { title: "Leave the dialogue" });
    end.setAttribute("aria-label", "Leave the dialogue");
    const prog = el("div", { className: "progress" }, el("div", { className: "progress-fill" }));
    prog.setAttribute("role", "progressbar");
    prog.setAttribute("aria-label", "Dialogue progress");
    bar.append(end, prog);
    const chat = el("div", { className: "chat" });
    chat.setAttribute("aria-live", "polite");
    root.append(bar, el("h1", { textContent: dialogue.title }), el("p", { className: "muted", textContent: dialogue.setting ?? "" }), chat, el("div", { className: "turn-slot" }));
    step(0);
  }

  const chat = () => root.querySelector(".chat");
  const slot = () => root.querySelector(".turn-slot");
  const scrollDown = () => slot()?.scrollIntoView?.({ block: "end", behavior: "smooth" });

  function step(i) {
    if (done) return;
    const fill = root.querySelector(".progress-fill");
    if (fill) fill.style.width = `${Math.round((i / Math.max(turns.length, 1)) * 100)}%`;
    cardCleanup?.();
    cardCleanup = null;
    slot().replaceChildren();
    if (i >= turns.length) return finish();
    const t = turns[i];
    const sentence = t.sentenceId ? ctx.content.sentences.get(t.sentenceId) : null;
    if (t.by === "them") {
      chat().append(bubble({ by: "them", who: partner, ro: t.ro, en: t.en, rate: speech().rate }));
      for (const u of lineUnits(sentence)) onScreen.add(u);
      if (ctx.state.settings.autoplay !== false) speech().speak(t.ro);
      slot().append(advanceButton(nextLabel(turns[i + 1]), "btn block", () => step(i + 1)));
      scrollDown();
      return;
    }
    const isNew = !seenAtStart.has(t.sentenceId);
    const holder = el("div");
    slot().append(holder);
    cardCleanup = renderCard(holder, {
      sentence, content: ctx.content, ...speech(), settings: ctx.state.settings, isNew,
      onSetting: (patch) => ctx.updateSettings(patch),
      onResult(r) {
        const grade = gradeFromResult(r);
        const now = Date.now();
        ctx.update((s) => creditLine(s, { sentence, diff: r.diff, grade, isNew, onScreen }, now));
        for (const u of lineUnits(sentence)) onScreen.add(u);
        const ok = r.result !== "wrong";
        results.push(ok);
        chat().append(bubble({ by: "you", who: "You", ro: sentence.ro, en: sentence.en, result: ok ? "ok" : "bad", rate: speech().rate }));
        step(i + 1);
      },
    });
    scrollDown();
  }

  function finish() {
    done = true;
    const now = Date.now();
    const correct = results.filter(Boolean).length;
    const minutes = Math.max(0, (now - startedAt) / 60000);
    ctx.update((s) => addMinutes(recordDialogue(s, dialogue.id, { correct, total: results.length }, now), minutes, now));
    const box = el("section", { className: "card dialogue-done" },
      el("h2", { textContent: "Dialogue complete" }),
      el("p", { textContent: runSummary({ correct, total: results.length }) }));
    const actions = el("div", { className: "row" },
      button("Again", "btn", () => start()),
      el("a", { className: "btn secondary", href: "#/dialogues", textContent: "All dialogues" }));
    box.append(actions);
    slot().replaceChildren(box);
    scrollDown();
  }

  start();
  return () => { done = true; cardCleanup?.(); };
}
