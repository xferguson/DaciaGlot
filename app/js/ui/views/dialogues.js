// Dialogue list (PRD FR-DL1, FR-DL2): every dialogue with how many of your lines you have learned. Ready ones first.
import { dialogueRows } from "../../core/dialogue.js";
import { rowStatus, rowSubtitle, learnHref, learnLabel } from "../models/dialogues.js";
import { el } from "../dom.js";

export function render(root, ctx) {
  root.replaceChildren(
    el("h1", { textContent: "Dialogues" }),
    el("p", { className: "muted", textContent: "Short conversations built from your sentences. Your partner speaks; you answer. A dialogue is ready when you have learned all but one of your lines." }),
  );
  const rows = ctx.content ? dialogueRows(ctx.state, ctx.content) : [];
  const list = el("div", { className: "dialogue-list" });
  if (!rows.length) list.append(el("p", { className: "muted", textContent: "No dialogues yet." }));
  for (const row of rows) {
    const item = el("div", { className: `dialogue-row${row.ready ? "" : " dim"}` });
    const link = el("a", { className: "list-row", href: `#/dialogue/${encodeURIComponent(row.id)}` },
      el("strong", { textContent: row.title }),
      el("span", { className: "muted", textContent: rowSubtitle(row) }),
      el("small", { textContent: rowStatus(row) }));
    link.dataset.id = row.id;
    item.append(link);
    if (!row.ready) item.append(el("a", { className: "btn secondary", href: learnHref(row.situation), textContent: learnLabel(row.situation) }));
    list.append(item);
  }
  root.append(list, el("a", { className: "btn secondary block", href: "#/home", textContent: "Home" }));
}
