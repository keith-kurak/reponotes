/// <reference types="bun" />

import { expect, test } from "bun:test";
import {
  findUnsafeLiteralMarkup,
  isSameMarkdown,
  withOriginalTrailingWhitespace,
} from "../richEditorSafety";
test("same markdown ignores trailing whitespace only", () => {
  expect(isSameMarkdown("# A\n\nb\n", "# A\n\nb")).toBe(true);
  expect(isSameMarkdown("# A\r\n", "# A")).toBe(true);
  expect(isSameMarkdown("- a", "* a")).toBe(false);
  expect(isSameMarkdown("a  b", "a b")).toBe(false);
});
test("restores original trailing whitespace", () => {
  expect(withOriginalTrailingWhitespace("x", "y\n")).toBe("x\n");
  expect(withOriginalTrailingWhitespace("x\n\n", "y")).toBe("x");
  expect(withOriginalTrailingWhitespace("x", "")).toBe("x");
});
test("unsafe literal markup", () => {
  expect(findUnsafeLiteralMarkup("plain café 🎉 text")).toBeNull();
  expect(findUnsafeLiteralMarkup("Title\nitem one\nitem two")).toBeNull();
  expect(findUnsafeLiteralMarkup("2 *x* 6")).toContain("*");
  expect(findUnsafeLiteralMarkup("snake_case")).toContain("_");
  expect(findUnsafeLiteralMarkup("wip [draft")).toContain("[");
  expect(findUnsafeLiteralMarkup("a\n# not heading")).toContain("#");
  expect(findUnsafeLiteralMarkup("a\n1. x")).toContain("1.");
  expect(findUnsafeLiteralMarkup("a - b")).toBeNull();
  expect(findUnsafeLiteralMarkup("-5 degrees")).toBeNull();
});
test("blank lines next to headings do not count", () => {
  expect(
    isSameMarkdown(
      "# Shopping\n- eggs\n- milk",
      "# Shopping\n\n- eggs\n- milk",
    ),
  ).toBe(true);
  expect(isSameMarkdown("intro\n\n## H\ntext", "intro\n## H\n\ntext")).toBe(
    true,
  );
  expect(isSameMarkdown("# H\n\n\n\npara", "# H\npara")).toBe(true);
  // Paragraph breaks elsewhere still count
  expect(isSameMarkdown("a\n\nb", "a\nb")).toBe(false);
  expect(isSameMarkdown("# H\na\n\nb", "# H\na\nb")).toBe(false);
  // "#tag" is not a heading
  expect(isSameMarkdown("#tag\n\nb", "#tag\nb")).toBe(false);
});
test("blank lines between a paragraph and a list do not count", () => {
  expect(isSameMarkdown("milk\n- a\n- b", "milk\n\n- a\n- b")).toBe(true);
  expect(isSameMarkdown("# H\nBuy\n- a", "# H\n\nBuy\n\n- a")).toBe(true);
  expect(isSameMarkdown("steps\n1. a\n2. b", "steps\n\n1. a\n2. b")).toBe(
    true,
  );
  // Only a "1." list can start without the blank line
  expect(isSameMarkdown("in\n2020. x", "in\n\n2020. x")).toBe(false);
  // An empty "-" after text makes a heading
  expect(isSameMarkdown("milk\n-", "milk\n\n-")).toBe(false);
  // Inside or after a list, a blank line changes the meaning
  expect(isSameMarkdown("- a\n- b", "- a\n\n- b")).toBe(false);
  expect(isSameMarkdown("- a\nmore\n- b", "- a\nmore\n\n- b")).toBe(false);
  expect(isSameMarkdown("- a\ntext", "- a\n\ntext")).toBe(false);
  expect(isSameMarkdown("- a\n\n  c\n- b", "- a\n\n  c\n\n- b")).toBe(false);
  // Inside a code block, a blank line is content
  expect(isSameMarkdown("```\nx\n- a\n```", "```\nx\n\n- a\n```")).toBe(
    false,
  );
  // The text itself still counts
  expect(isSameMarkdown("milk\n- a", "milk\n\n- b")).toBe(false);
});
