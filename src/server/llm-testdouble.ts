import "server-only";
import type { AdviceDraft } from "./llm";
import type { RememberedFact } from "@/memory/types";

/**
 * TEST DOUBLE. NOT GEMINI. NOT USED UNLESS KHET_KHATA_TEST_DOUBLE=1.
 * Canned wording so the screens can be clicked through without a model key.
 * Every sentence it produces starts with a visible [TEST] tag.
 */
export function fakeAdvice(opts: {
  lang: "bn" | "en";
  facts: RememberedFact[];
  message: string;
  firstSprayDay: string | null;
  today: string;
  alert: string;
}): AdviceDraft {
  const { lang, facts, message, firstSprayDay, today, alert } = opts;
  const bn = lang === "bn";
  const day = firstSprayDay ?? today;
  if (facts.length === 0) {
    return {
      advice: bn ? "[TEST] আপনার জমির কথা এখনও খাতায় নেই।" : "[TEST] Nothing about your field is in the notebook yet.",
      next_step: bn ? "মাইকে বলুন কোন ফসল, কবে রুয়েছেন, কোন জমিতে।" : "Tell me by voice which crop, when you sowed and on which plot.",
      when: bn ? "আজই" : "Today",
      when_date: today,
      check_in: null,
      used_memory_ids: [],
    };
  }
  const agreed = facts.find((f) => f.text.includes("বলেছি এটা করব।") || f.text.includes("I said I will"));
  const reportsOutcome = /কাজ হয়েছে|কাজ হয়নি|করা হয়নি|worked|did not work|not done/.test(message);
  const used = facts.slice(0, 3).map((f) => f.id);
  if (alert !== "none") {
    return {
      advice: bn ? "[TEST] ঝড়-বৃষ্টির সতর্কতা আছে। আগে ক্ষতি হওয়া জমি আগে সামলান।" : "[TEST] There is a storm warning. Protect the plot that was damaged before first.",
      next_step: bn ? "নিচু জমির নালা কেটে জল বেরোনোর পথ খুলে দিন।" : "Open the drainage channel of the low plot.",
      when: bn ? "আজ বিকেলের আগে" : "Before this afternoon",
      when_date: today,
      check_in: null,
      used_memory_ids: used,
    };
  }
  if (agreed && !reportsOutcome) {
    return {
      advice: bn ? "[TEST] আগের বার একটা কাজ ঠিক হয়েছিল, খাতায় লেখা আছে।" : "[TEST] The notebook shows a step you agreed to last time.",
      next_step: bn ? "পাতার দাগ বেড়েছে না কমেছে, জমি ঘুরে দেখুন।" : "Walk the plot and see whether the leaf spots spread or shrank.",
      when: bn ? "কাল সকাল ৭টা থেকে ৯টা" : "Tomorrow, 7 to 9 in the morning",
      when_date: day,
      check_in: bn ? "আগের পরামর্শ মতো কাজটা করে কেমন ফল পেলেন?" : "How did it go with the earlier step?",
      used_memory_ids: [agreed.id],
    };
  }
  return {
    advice: bn ? "[TEST] আপনার জমির খাতা আর আবহাওয়া মিলিয়ে দেখা হল। এটা নিশ্চিত রোগ নির্ণয় নয়।" : "[TEST] Your notebook and the weather were read together. This is not a confirmed diagnosis.",
    next_step: bn ? "শুকনো, কম হাওয়ার সকালে লেবেলের মাপে স্প্রে করুন।" : "Spray at the label dose on a dry, calm morning.",
    when: bn ? "সকাল ৭টা থেকে ১০টা" : "7 to 10 in the morning",
    when_date: day,
    check_in: null,
    used_memory_ids: used,
  };
}
