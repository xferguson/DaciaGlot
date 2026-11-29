// Your line in a dialogue (PRD FR-DL3). Like the EN→RO card: the English of what you want to say, answered by speaking
// and self-grading, by word tiles, or by typing. A line you have not met yet (`isNew`) is modelled first: its Romanian
// and audio are shown, and you say it back (no credit, FR-DL3).

import { speechFor } from "../speech.js";
import { lexemeForms } from "../../../core/cards.js";
import { answerCard } from "../answer-card.js";
import { audioButton } from "../audio-button.js";

export function renderCard(root, { sentence, content, speak: speakIn, rate: rateIn, tts, settings = {}, isNew = false, onResult, onSetting, rng = Math.random }) {
  const { speak, rate } = speechFor({ speak: speakIn, rate: rateIn, tts, settings });
  const cleanup = answerCard(root, {
    cls: "card-dialogue", dataCard: sentence.id, audio: isNew ? null : "mid", label: "Your line in Romanian",
    header: '<p class="muted turn-label"></p><p class="en"><strong></strong></p><div class="model" hidden><p class="model-ro" lang="ro"></p></div>',
    expected: sentence.ro, accept: sentence.accept ?? [], avoid: content ? lexemeForms(sentence, content) : [],
    sentence, content, rng, settings, partTokens: sentence.tokens, en: sentence.en, onResult, onSetting,
    speak,
    extras: (diff) => ({ diff }),
  });
  root.querySelector(".en strong").textContent = sentence.en ?? "";
  root.querySelector(".turn-label").textContent = isNew ? "New line · listen, then say it" : "Your turn · say it in Romanian";
  if (isNew) {
    const model = root.querySelector(".model");
    model.hidden = false;
    model.querySelector(".model-ro").textContent = sentence.ro;
    model.append(audioButton({ text: sentence.ro, rateNormal: rate }));
  }
  return cleanup;
}
