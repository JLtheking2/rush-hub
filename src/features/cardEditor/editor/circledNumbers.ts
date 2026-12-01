const BRACKETED = /\((\d{1,2})\)/g;

/** 1–20 → ①–⑳, 21–35 → ㉑–㉟, 36–50 → ㊱–㊿; anything else has no symbol */
const circled = (n: number): string | undefined => {
  if (n >= 1 && n <= 20) return String.fromCharCode(0x2460 + n - 1);
  if (n >= 21 && n <= 35) return String.fromCharCode(0x3251 + n - 21);
  if (n >= 36 && n <= 50) return String.fromCharCode(0x32b1 + n - 36);
  return undefined;
};

const replaceOne = (match: string, digits: string) =>
  circled(parseInt(digits, 10)) ?? match;

export const toCircledNumbers = (text: string): string =>
  text.replace(BRACKETED, replaceOne);

let busy = false;

/**
 * Replaces `(1)`-style text in a text field with `①`. Goes through
 * `execCommand` so each replacement lands on the native undo stack (Ctrl+Z
 * restores the brackets) and fires a real input event for React.
 */
export const circleNumbersInPlace = (
  el: HTMLTextAreaElement | HTMLInputElement,
): void => {
  if (busy) return;
  const { value } = el;
  const matches = Array.from(value.matchAll(BRACKETED)).filter(
    m => circled(parseInt(m[1], 10)) !== undefined,
  );
  if (matches.length === 0) return;

  let caret = el.selectionStart ?? value.length;
  // Each replacement shortens the text by the bracket length (2 chars)
  matches.forEach(m => {
    const start = m.index ?? 0;
    const end = start + m[0].length;
    if (caret >= end) caret -= m[0].length - 1;
    else if (caret > start) caret = start + 1;
  });

  busy = true;
  try {
    let ok = true;
    for (let i = matches.length - 1; i >= 0 && ok; i -= 1) {
      const m = matches[i];
      const start = m.index ?? 0;
      el.setSelectionRange(start, start + m[0].length);
      ok = document.execCommand('insertText', false, replaceOne(m[0], m[1]));
    }
    if (!ok) {
      // No undo support, but nothing is lost. Native setter so React sees it.
      const proto =
        el instanceof HTMLTextAreaElement
          ? HTMLTextAreaElement.prototype
          : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(
        el,
        toCircledNumbers(value),
      );
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }
    el.setSelectionRange(caret, caret);
  } finally {
    busy = false;
  }
};
