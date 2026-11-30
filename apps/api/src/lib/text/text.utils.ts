import {
  BIDI_CONTROLS,
  CONTROL_AND_FORMAT,
  CONTROL_EXCEPT_NEWLINE_AND_TAB,
  LONE_SURROGATES,
  WINDOWS_LINE_ENDING,
} from "./text.constants";

/**
 * Clean free text a person typed (a name, a title, a message) before it is
 * stored. A route schema proves the value is a string of the right length;
 * it does not prove the string is safe to store, compare or display.
 *
 * Removes what no person types on purpose (lone surrogates, control
 * characters other than newline and tab, bidirectional overrides), then
 * composes to NFC so the same visible text is the same bytes. Composing
 * runs last: a removed character can sit between a letter and its accent.
 * Compatibility characters, emoji and joiners are kept, so prose in any
 * script survives.
 */
export const sanitizeText = (value: string): string =>
  value
    .replace(LONE_SURROGATES, "")
    .replace(WINDOWS_LINE_ENDING, "\n")
    .replace(CONTROL_EXCEPT_NEWLINE_AND_TAB, "")
    .replace(BIDI_CONTROLS, "")
    .normalize("NFC")
    .trim();

/**
 * Canonical form of a value that is compared for identity: an email, a
 * slug, a handle. Stricter than `sanitizeText`: NFKC folds look-alike
 * compatibility characters (fullwidth "ａ" becomes "a") and every invisible
 * character is removed, so two identifiers that look the same are the same.
 * Case is left to the caller, because not every identifier is
 * case-insensitive.
 *
 * Invisible characters are removed on both sides of the fold: before it,
 * so one hidden between a letter and its accent cannot stop them
 * composing; after it, in case the fold itself produced one. The second
 * fold makes the result stable under another pass.
 */
export const canonicalizeIdentifier = (value: string): string =>
  value
    .replace(LONE_SURROGATES, "")
    .replace(CONTROL_AND_FORMAT, "")
    .normalize("NFKC")
    .replace(CONTROL_AND_FORMAT, "")
    .normalize("NFKC")
    .trim();
