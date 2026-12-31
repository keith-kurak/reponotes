// Checks that decide whether the rich (enriched-markdown) editor can save a
// note without changing it in ways the user did not make. When a check fails,
// the note editor switches to the plain markdown editor instead.

function normalize(markdown: string): string {
  return markdown.replace(/\r\n/g, "\n").replace(/\s+$/, "");
}

const ATX_HEADING = /^#{1,6}(\s|$)/;

/**
 * Removes blank lines next to an ATX heading ("# Title"). A heading is always
 * its own block, so these blank lines do not change the meaning. The editor
 * on Android writes one after a heading; the editor on iOS does not.
 */
function dropBlankLinesAroundHeadings(markdown: string): string {
  const lines = markdown.split("\n");
  return lines
    .filter((line, i) => {
      if (line.trim() !== "") return true;
      const prev = lines
        .slice(0, i)
        .reverse()
        .find((l) => l.trim() !== "");
      const next = lines.slice(i + 1).find((l) => l.trim() !== "");
      return !(
        (prev !== undefined && ATX_HEADING.test(prev)) ||
        (next !== undefined && ATX_HEADING.test(next))
      );
    })
    .join("\n");
}

// A list item that can start directly after a paragraph line: a bullet or
// "1." with text. Other numbers and empty items need the blank line.
const LIST_START = /^([-+*]|1[.)])\s+\S/;
const LIST_ITEM = /^\s*([-+*]|\d+[.)])(\s|$)/;
// Lines that are not plain paragraph text: indented lines, blockquotes,
// tables, and code fences.
const NOT_PARAGRAPH = /^(\s|>|\||```|~~~)/;

/**
 * Removes blank lines between a top-level paragraph and the list after it.
 * The list starts there with or without them, so the meaning is the same. The
 * editor on Android writes one there; the editor on iOS does not. Blank lines
 * inside or after a list do change the meaning, so they stay.
 */
function dropBlankLinesBeforeLists(markdown: string): string {
  const result: string[] = [];
  // True while the current block (lines since a blank line) is a paragraph.
  let inParagraph = false;
  let blanks: string[] = [];
  for (const line of markdown.split("\n")) {
    if (line.trim() === "") {
      blanks.push(line);
      continue;
    }
    if (!(inParagraph && LIST_START.test(line))) result.push(...blanks);
    const startsBlock = blanks.length > 0 || result.length === 0;
    blanks = [];
    result.push(line);
    inParagraph =
      (startsBlock || inParagraph || ATX_HEADING.test(result.at(-2) ?? "")) &&
      !LIST_ITEM.test(line) &&
      !NOT_PARAGRAPH.test(line) &&
      !ATX_HEADING.test(line);
  }
  return [...result, ...blanks].join("\n");
}

function comparable(markdown: string): string {
  return dropBlankLinesBeforeLists(
    dropBlankLinesAroundHeadings(normalize(markdown)),
  );
}

/**
 * True when two markdown strings differ only in trailing whitespace, in blank
 * lines next to headings, or in blank lines between a paragraph and a list.
 */
export function isSameMarkdown(a: string, b: string): boolean {
  return comparable(a) === comparable(b);
}

/**
 * The rich editor drops trailing newlines. Put back the trailing whitespace of
 * the original file so a save does not add a whitespace-only change.
 */
export function withOriginalTrailingWhitespace(
  markdown: string,
  original: string,
): string {
  const trailing = original.match(/\s*$/)?.[0] ?? "";
  return normalize(markdown) + trailing;
}

// Characters the rich editor's serializer writes without escaping. If they
// appear as literal text, the saved markdown could load back as formatting.
const INLINE_MARKERS = /[*_`~\\[\]<]/;
// Literal block syntax at the start of a line, e.g. "# ", "- ", "1. ", "> ".
const BLOCK_MARKERS = /^\s*(#{1,6}\s|[-+*]\s|\d+[.)]\s|>)/m;

/**
 * Returns a short reason when the visible (plain) text of the rich editor has
 * literal markdown characters that would not survive a save, else null.
 */
export function findUnsafeLiteralMarkup(plainText: string): string | null {
  const inline = plainText.match(INLINE_MARKERS);
  if (inline) {
    return `the text has a literal "${inline[0]}" character`;
  }
  const block = plainText.match(BLOCK_MARKERS);
  if (block) {
    return `a line starts with "${block[1].trim()}"`;
  }
  return null;
}
