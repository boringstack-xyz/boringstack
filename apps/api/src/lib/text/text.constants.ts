/*
 * Unicode classes used to clean text that arrives from outside the process.
 * Property escapes keep literal control characters out of the source.
 */

/** Control characters other than newline and tab. */
export const CONTROL_EXCEPT_NEWLINE_AND_TAB = /(?![\n\t])\p{Cc}/gu;

/**
 * Embedding, override and isolate characters. They reorder how the
 * surrounding text is displayed, so "invoice<RLO>fdp.exe" renders as
 * "invoiceexe.pdf". Directional marks (U+200E, U+200F) are left alone
 * because right-to-left prose needs them.
 */
export const BIDI_CONTROLS = /[‪-‮⁦-⁩]/gu;

/** Half of a surrogate pair on its own: a string that is not valid Unicode. */
export const LONE_SURROGATES = /\p{Cs}/gu;

/** Every control and invisible format character. */
export const CONTROL_AND_FORMAT = /[\p{Cc}\p{Cf}]/gu;

export const WINDOWS_LINE_ENDING = /\r\n/gu;
