import { describe, expect, test } from "bun:test";

import { canonicalizeIdentifier, sanitizeText } from "../../../src/lib/text";

const LONE_HIGH_SURROGATE = String.fromCharCode(0xd800);
const NULL_BYTE = String.fromCharCode(0);
const ESCAPE = String.fromCharCode(0x1b);
const RIGHT_TO_LEFT_OVERRIDE = String.fromCharCode(0x202e);
const ZERO_WIDTH_SPACE = String.fromCharCode(0x200b);
const ZERO_WIDTH_JOINER = String.fromCharCode(0x200d);
const COMBINING_ACUTE = String.fromCharCode(0x301);
const FULLWIDTH_A = String.fromCharCode(0xff41);
const LIGATURE_FI = String.fromCharCode(0xfb01);

describe("sanitizeText", () => {
  test("leaves ordinary text untouched", () => {
    expect(sanitizeText("Jane Doe")).toBe("Jane Doe");
  });

  test("composes decomposed characters so equal text compares equal", () => {
    expect(sanitizeText(`Jose${COMBINING_ACUTE}`)).toBe("José");
  });

  test("removes control characters but keeps newlines and tabs", () => {
    expect(sanitizeText(`a${NULL_BYTE}b${ESCAPE}c\n\td`)).toBe("abc\n\td");
  });

  test("turns Windows line endings into plain newlines", () => {
    expect(sanitizeText("one\r\ntwo")).toBe("one\ntwo");
  });

  test("removes bidirectional overrides that reorder displayed text", () => {
    expect(sanitizeText(`invoice${RIGHT_TO_LEFT_OVERRIDE}fdp.exe`)).toBe(
      "invoicefdp.exe"
    );
  });

  test("removes lone surrogates that are not valid Unicode", () => {
    expect(sanitizeText(`a${LONE_HIGH_SURROGATE}b`)).toBe("ab");
  });

  test("keeps emoji, including joined sequences", () => {
    const family = `\u{1F469}${ZERO_WIDTH_JOINER}\u{1F467}`;

    expect(sanitizeText(family)).toBe(family);
  });

  test("keeps compatibility characters, which are legitimate in prose", () => {
    expect(sanitizeText(LIGATURE_FI)).toBe(LIGATURE_FI);
  });

  test("trims surrounding whitespace", () => {
    expect(sanitizeText("  hello  ")).toBe("hello");
  });

  test("composes a letter and accent that a removed character separated", () => {
    expect(sanitizeText(`e${RIGHT_TO_LEFT_OVERRIDE}${COMBINING_ACUTE}`)).toBe(
      "\u00E9"
    );
  });
});

describe("canonicalizeIdentifier", () => {
  test("leaves a plain ASCII identifier untouched", () => {
    expect(canonicalizeIdentifier("jane@example.com")).toBe("jane@example.com");
  });

  test("folds look-alike compatibility characters to their plain form", () => {
    expect(canonicalizeIdentifier(`${FULLWIDTH_A}dmin`)).toBe("admin");
    expect(canonicalizeIdentifier(`${LIGATURE_FI}le`)).toBe("file");
  });

  test("removes invisible characters that make two identifiers differ", () => {
    expect(canonicalizeIdentifier(`ad${ZERO_WIDTH_SPACE}min`)).toBe("admin");
    expect(canonicalizeIdentifier(`ad${ZERO_WIDTH_JOINER}min`)).toBe("admin");
  });

  test("removes every control character, newlines and tabs included", () => {
    expect(canonicalizeIdentifier(`ad\n\tmin${NULL_BYTE}`)).toBe("admin");
  });

  test("removes lone surrogates", () => {
    expect(canonicalizeIdentifier(`a${LONE_HIGH_SURROGATE}b`)).toBe("ab");
  });

  test("trims surrounding whitespace and keeps case", () => {
    expect(canonicalizeIdentifier("  Admin  ")).toBe("Admin");
  });

  test("composes a letter and accent that an invisible character separated", () => {
    expect(
      canonicalizeIdentifier(`re${ZERO_WIDTH_SPACE}${COMBINING_ACUTE}`)
    ).toBe("r\u00E9");
  });

  test("gives the same result when run on its own output", () => {
    const once = canonicalizeIdentifier(
      `${FULLWIDTH_A}${ZERO_WIDTH_JOINER}${COMBINING_ACUTE}`
    );

    expect(canonicalizeIdentifier(once)).toBe(once);
  });
});
