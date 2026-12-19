import "server-only";
import fs from "node:fs";
import path from "node:path";
import type { FarmerMemory, RememberedFact, SavedSource } from "./types";
import { spaceFor } from "./types";

/**
 * TEST DOUBLE. NOT GENIFFY. NOT USED UNLESS KHET_KHATA_TEST_DOUBLE=1.
 *
 * It exists only so the screens can be clicked through on a machine with no
 * Geniffy key. It keeps whole sentences in a local JSON file and does no
 * learning, no dating and no ranking. Nothing it returns says anything about
 * how Geniffy behaves. The UI shows a red banner whenever it is active, and it
 * must never be on for the demo video or for judging.
 */

interface Row {
  id: number;
  text: string;
  date: string;
  title: string | null;
  sourceId: string;
  addedAt: number;
}
type Store = Record<string, Row[]>;

const FILE = path.join(process.cwd(), ".testdouble", "store.json");
const LEARN_MS = 4000; // pretend "learning" takes a few seconds so the UI state can be seen

function load(): Store {
  try {
    return JSON.parse(fs.readFileSync(FILE, "utf8")) as Store;
  } catch {
    return {};
  }
}
function save(store: Store) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(store, null, 2));
}
function nextId(store: Store): number {
  let max = 0;
  for (const rows of Object.values(store)) for (const r of rows) max = Math.max(max, r.id);
  return max + 1;
}
function toFact(r: Row): RememberedFact {
  return { id: r.id, text: r.text, date: r.date, status: "current", sourceTitle: r.title };
}
function add(farmerId: string, text: string, date: Date, title: string | null): SavedSource {
  const store = load();
  const space = spaceFor(farmerId);
  const id = nextId(store);
  const row: Row = { id, text, date: date.toISOString(), title, sourceId: `td_${id}`, addedAt: Date.now() };
  store[space] = [row, ...(store[space] ?? [])];
  save(store);
  return { id: row.sourceId, status: "reading", facts: null, error: null };
}

export const testDoubleMemory: FarmerMemory = {
  provider: "test-double",

  async introduce() {},

  async recall(farmerId) {
    const rows = load()[spaceFor(farmerId)] ?? [];
    const learned = rows.filter((r) => Date.now() - r.addedAt >= LEARN_MS);
    const fresh = rows.filter((r) => Date.now() - r.addedAt < LEARN_MS);
    return {
      briefing: learned.map((r) => `- ${r.text}  [${r.date.slice(0, 10)}]`).join("\n"),
      facts: learned.map(toFact),
      justSaid: fresh.map((r) => r.text),
    };
  },

  async remember(farmerId, input) {
    return add(farmerId, input.text, input.saidAt ?? new Date(), input.title ?? null);
  },

  async sourceStatus(farmerId, sourceId) {
    const row = (load()[spaceFor(farmerId)] ?? []).find((r) => r.sourceId === sourceId);
    if (!row) return { id: sourceId, status: "failed", error: "not found", facts: null };
    const done = Date.now() - row.addedAt >= LEARN_MS;
    return { id: sourceId, status: done ? "learned" : "reading", facts: done ? 1 : null, error: null };
  },

  async list(farmerId) {
    return (load()[spaceFor(farmerId)] ?? []).map(toFact);
  },

  async correct(farmerId, memoryId, text) {
    const store = load();
    const space = spaceFor(farmerId);
    store[space] = (store[space] ?? []).filter((r) => r.id !== memoryId);
    save(store);
    return add(farmerId, text, new Date(), "Correction");
  },

  async forgetOne(farmerId, memoryId) {
    const store = load();
    const space = spaceFor(farmerId);
    store[space] = (store[space] ?? []).filter((r) => r.id !== memoryId);
    save(store);
  },

  async forgetFarmer(farmerId) {
    const store = load();
    delete store[spaceFor(farmerId)];
    save(store);
  },

  async spacesWithMemory() {
    const out: Record<string, number> = {};
    for (const [space, rows] of Object.entries(load())) out[space] = rows.length;
    return out;
  },
};
