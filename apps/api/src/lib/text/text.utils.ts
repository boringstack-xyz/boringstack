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
 * Composes to NFC so the same visible text is the same bytes, and removes
 * what no person types on purpose: lone surrogates, control characters
 * (newline and tab stay) and bidirectional overrides. Compatibility
 * characters, emoji and joiners are kept, so prose in any script survives.
 */
export const sanitizeText = (value: string): string =>
  value
    .replace(LONE_SURROGATES, "")
    .normalize("NFC")
    .replace(WINDOWS_LINE_ENDING, "\n")
    .replace(CONTROL_EXCEPT_NEWLINE_AND_TAB, "")
    .replace(BIDI_CONTROLS, "")
    .trim();

/**
 * Canonical form of a value that is compared for identity: an email, a
 * slug, a handle. Stricter than `sanitizeText`: NFKC folds look-alike
 * compatibility characters (fullwidth "ａ" becomes "a") and every invisible
 * character is removed, so two identifiers that look the same are the same.
 * Case is left to the caller, because not every identifier is
 * case-insensitive.
 */
export const canonicalizeIdentifier = (value: string): string =>
  value
    .replace(LONE_SURROGATES, "")
    .normalize("NFKC")
    .replace(CONTROL_AND_FORMAT, "")
    .trim();
