// Two decisions of the try-it page, kept apart from the page so they can be tested.

/** The text a question is answered from: while the owner is editing, what the box holds now; otherwise the text in use. */
export function textToAsk({ editing, box, current }) {
  return editing ? box : current;
}

/** What stays in this browser after a text is used: the owner's own text. An example never replaces it. */
export function nextKept(kept, text, isExample) {
  return isExample ? kept : text;
}
