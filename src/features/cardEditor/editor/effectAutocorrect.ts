/**
 * `(12)` → group 1, `"text"` or `“text”` → group 2 (swallowing any spaces or
 * tabs around it, since 「」 must not touch whitespace on the card), `--` and a lone-word `x` → whole
 * match. `x` only counts once the next character ends the word, so typing
 * "xyz" is left alone.
 */
const PATTERN =
  /\((\d{1,2})\)|[ \t]*["“]([^"“”\n]+)["”][ \t]*|--|(?<![\p{L}\p{N}_])x(?=[^\p{L}\p{N}_])/gu;

/** 1–20 → ①–⑳, 21–35 → ㉑–㉟, 36–50 → ㊱–㊿; anything else has no symbol */
const circled = (n: number): string | undefined => {
  if (n >= 1 && n <= 20) return String.fromCharCode(0x2460 + n - 1);
  if (n >= 21 && n <= 35) return String.fromCharCode(0x3251 + n - 21);
  if (n >= 36 && n <= 50) return String.fromCharCode(0x32b1 + n - 36);
  return undefined;
};

const replacement = (
  match: string,
  digits: string | undefined,
  quoted: string | undefined,
): string => {
  if (quoted !== undefined) return `「${quoted}」`;
  if (match === '--') return '―';
  if (match === 'x') return '×';
  return circled(parseInt(digits ?? '', 10)) ?? match;
};

export const autocorrectEffect = (text: string): string =>
  text.replace(PATTERN, replacement);

let busy = false;

/**
 * Effect-text autocorrect: `(1)` → `①`, `"text"` → `「text」`, `--` → `―`,
 * lone `x` → `×`. Goes through
 * `execCommand` so each replacement lands on the native undo stack (Ctrl+Z
 * restores the original) and fires a real input event for React. Undo/redo
 * input is skipped, or Ctrl+Z would be autocorrected straight back.
 */
export const autocorrectEffectInPlace = (
  el: HTMLTextAreaElement | HTMLInputElement,
  inputType?: string,
): void => {
  if (busy || inputType?.startsWith('history')) return;
  const { value } = el;
  const edits = Array.from(value.matchAll(PATTERN))
    .map(m => ({
      start: m.index ?? 0,
      end: (m.index ?? 0) + m[0].length,
      original: m[0],
      text: replacement(m[0], m[1], m[2]),
    }))
    .filter(e => e.text !== e.original);
  if (edits.length === 0) return;

  let caret = el.selectionStart ?? value.length;
  edits.forEach(e => {
    if (caret >= e.end) caret += e.text.length - (e.end - e.start);
    else if (caret > e.start) caret = Math.min(caret, e.start + e.text.length);
  });

  busy = true;
  try {
    let ok = true;
    for (let i = edits.length - 1; i >= 0 && ok; i -= 1) {
      el.setSelectionRange(edits[i].start, edits[i].end);
      ok = document.execCommand('insertText', false, edits[i].text);
    }
    if (!ok) {
      // No undo support, but nothing is lost. Native setter so React sees it.
      const proto =
        el instanceof HTMLTextAreaElement
          ? HTMLTextAreaElement.prototype
          : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(
        el,
        autocorrectEffect(value),
      );
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }
    el.setSelectionRange(caret, caret);
  } finally {
    busy = false;
  }
};
