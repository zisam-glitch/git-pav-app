/**
 * Video intake: long symptom descriptions.
 *
 * The server takes each triage symptom entry up to 200 characters and the
 * chief complaint up to 500. A patient who wrote more than 200 characters used
 * to get "Invalid request body" and could not send the intake. The text now
 * goes as several entries, split between words, with nothing dropped, because
 * the server scans them for warning signs (trouble breathing, swelling).
 */

import { readFileSync } from "fs";
import { join } from "path";
import { symptomChunks, SYMPTOM_ITEM_MAX, SYMPTOM_TEXT_MAX } from "../features/video/symptom-chunks";

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    process.exit(1);
  } else {
    console.log(`✓ PASSED: ${message}`);
  }
}

console.log("\n🦷 RUNNING SYMPTOM TEXT TESTS...\n");

assert(SYMPTOM_ITEM_MAX === 200 && SYMPTOM_TEXT_MAX === 500, "limits match the server (200 per entry, 500 in all)");
assert(JSON.stringify(symptomChunks("  Sharp pain, lower left  ")) === JSON.stringify(["Sharp pain, lower left"]), "short text is one entry");
assert(symptomChunks("   ").length === 0, "blank text sends no entry");

const words = "Throbbing pain in my lower right molar when I drink something cold. ";
const long = (words.repeat(6) + "Now my face is swollen and I am finding it hard to breathe.").slice(0, SYMPTOM_TEXT_MAX);
const chunks = symptomChunks(long);
assert(chunks.length > 1 && chunks.every((c) => c.length > 0 && c.length <= SYMPTOM_ITEM_MAX), `500 characters split into entries the server accepts (${chunks.map((c) => c.length).join(", ")})`);
assert(chunks.join(" ") === long.trim().replace(/\s+/g, " "), "no word is lost or cut in half");
assert(long.length > 400 && chunks[chunks.length - 1].includes("hard to breathe"), "a warning sign at the end still reaches the server");
assert(symptomChunks("x".repeat(450)).every((c) => c.length <= SYMPTOM_ITEM_MAX), "one very long word is still split");

const intake = readFileSync(join(__dirname, "../app/(patient)/video/intake.tsx"), "utf8");
assert(/maxLength=\{SYMPTOM_TEXT_MAX\}/.test(intake), "the intake box stops at 500 characters");
const review = readFileSync(join(__dirname, "../app/(patient)/video/photo-review.tsx"), "utf8");
assert(/symptomChunks\(params\.symptomText\)/.test(review), "sending the intake uses the split entries");

console.log("\n🎉 ALL SYMPTOM TEXT TESTS PASSED (0 FAILURES)!\n");
