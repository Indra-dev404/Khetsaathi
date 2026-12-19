// Real round trip against Geniffy, in a throwaway space. Needs GENIFFY_API_KEY.
//   Windows PowerShell:  node --env-file=.env.local scripts/geniffy-smoke.mjs
// It saves one note the way the app does, waits until Geniffy has learned it,
// checks that the briefing brings it back, corrects it, then erases the space.
import { Geniffy, GeniffyError } from "geniffy";

if (!process.env.GENIFFY_API_KEY) {
  console.error("GENIFFY_API_KEY is not set. Put it in .env.local and run:\n  node --env-file=.env.local scripts/geniffy-smoke.mjs");
  process.exit(1);
}

const client = new Geniffy({ integration: "khet-khata-smoke/0.1.0" });
const space = `farmer_smoke_${Date.now()}`;
const mem = client.space(space);
const tenDaysAgo = new Date(Date.now() - 10 * 86400000);

try {
  await mem.setPerson("Test Farmer", { about: "Synthetic test profile for the KhetSaathi smoke test." });
  const source = await mem.memories.add({
    messages: [{ role: "user", name: "Test Farmer", content: "ধানের পাতায় বাদামি দাগ দেখছি। নিচু জমিতে বোরো ধানের বীজতলা আছে।" }],
    title: "Farmer said",
    saidAt: tenDaysAgo,
    timezone: "Asia/Kolkata",
    labels: { kind: "farmer_said", app: "khet-khata" },
  });
  console.log("1. saved, source", source.id, "status", source.status);

  const learned = await mem.sources.wait(source.id, { timeoutMs: 120000 });
  console.log("2. learning finished: status", learned.status, "facts", learned.facts ?? "?");

  const full = await mem.briefingFull({ cue: "ধানের পাতায় দাগ, কী করব?" });
  console.log("3. briefing (", full.briefing.length, "chars ), memories:", full.memories.length);
  for (const m of full.memories) console.log("   -", m.id, m.text, "|", m.date ?? m.said_at ?? "");
  if (!full.briefing.trim()) console.log("   WARNING: the briefing came back empty for a Bengali cue.");

  const list = await mem.memories.list({ limit: 20 });
  console.log("4. list:", list.total, "memories");
  if (list.memories[0]) {
    const fixed = await mem.memories.correct(list.memories[0].id, "নিচু জমিতে এখন সর্ষে লাগিয়েছি, ধান নয়।");
    console.log("5. correct: corrected =", fixed.corrected, "new source", fixed.source.id);
  }
  console.log("ALL STEPS RAN. Read the lines above: step 3 should list what was saved.");
} catch (err) {
  if (err instanceof GeniffyError) console.error("Geniffy error:", err.message, "| status", err.status, "| X-Request-ID", err.requestId);
  else console.error(err);
  process.exitCode = 1;
} finally {
  await client.forgetSpace(space).then(() => console.log("6. test space erased:", space)).catch(() => console.error("Could not erase", space));
}
