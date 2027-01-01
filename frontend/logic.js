"use strict";
// Pure data functions: no DOM, no network, no storage.

const TBC = "[To be confirmed]";

/** @typedef {{confirmed: {text: string, quote: string}[],
 *   unclear: {quote: string, note?: string, question?: string}[],
 *   missing: {item: string, question: string, must?: boolean}[],
 *   score?: number}} Review */

/** Drops incomplete items. Throws if the reply is unusable.
 * @param {any} data
 * @returns {{result: Review, partial: boolean}} */
function cleanResult(data) {
  const required = { confirmed: ["text", "quote"], unclear: ["quote"], missing: ["item", "question"] };
  const result = { score: data?.score };
  let partial = false;
  for (const [key, fields] of Object.entries(required)) {
    if (!Array.isArray(data?.[key])) throw new Error("The server sent a reply in the wrong format.");
    result[key] = data[key].filter((item) =>
      fields.every((field) => typeof item?.[field] === "string" && item[field].trim()));
    partial = partial || result[key].length !== data[key].length;
  }
  // Optional fields must be text, so a bad value never reaches the screen.
  const text = (value) => (typeof value === "string" ? value : "");
  result.unclear = result.unclear.map((u) => ({ quote: u.quote, note: text(u.note), question: text(u.question) }));
  return { result, partial };
}

/** @param {Review} result */
function buildDrafts(result) {
  const section = (title, lines) => title + "\n" + (lines.join("\n") || "- None found");
  const numbered = (list) => list.map((q, i) => `${i + 1}. ${q}`);
  const open = [
    ...result.unclear.map((u) => `"${u.quote}": ${TBC}`),
    ...result.missing.map((m) => `${m.item}: ${TBC}`)
  ];
  const must = [
    ...result.missing.filter((m) => m.must).map((m) => m.question),
    ...result.unclear.map((u) => u.question || `What do you mean by "${u.quote}"?`)
  ];
  return {
    brief: [
      "Project brief (draft)",
      section("Confirmed requirements", result.confirmed.map((c) => `- ${c.text} (client said: "${c.quote}")`)),
      section("Still open", open.map((line) => "- " + line))
    ].join("\n\n"),
    checklist: [...result.confirmed.map((c) => c.text), ...open].map((text) => ({ text, done: false })),
    questions: [
      section("Must ask before starting", numbered(must)),
      section("Good to know later", numbered(result.missing.filter((m) => !m.must).map((m) => m.question)))
    ].join("\n\n")
  };
}
