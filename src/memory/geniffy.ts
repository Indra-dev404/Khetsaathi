import "server-only";
import {
  Geniffy,
  GeniffyError,
  AuthenticationError,
  APIConnectionError,
  type Memory,
  type Source,
} from "geniffy";
import {
  type FarmerMemory,
  type Recall,
  type RememberedFact,
  type SaveInput,
  type SavedSource,
  MemoryError,
  spaceFor,
} from "./types";

/**
 * The ONLY file in this project that talks to Geniffy.
 *
 * Pattern (from the Buildathon rule book and docs.geniffy.com):
 *   recall   -> mem.briefingFull({ cue })  at the start of every conversation
 *   remember -> mem.memories.add({ messages: [{ role: "user", ... }], saidAt })
 *   correct  -> mem.memories.correct(id, text) when crop, season or plot changes
 *   forget   -> client.forgetSpace(space)
 * One space per farmer: client.space(`farmer_${id}`).
 */

const TIMEZONE = "Asia/Kolkata";

// One client for the whole process; reads GENIFFY_API_KEY from the environment.
let shared: Geniffy | null = null;
function client(): Geniffy {
  if (!shared) shared = new Geniffy({ integration: "khet-khata/0.1.0" });
  return shared;
}

function toFact(m: Memory): RememberedFact {
  return {
    id: m.id,
    text: m.text,
    date: m.date ?? m.said_at ?? m.learned_at ?? null,
    status: m.status,
    sourceTitle: m.source?.title ?? null,
  };
}

function toSaved(s: Source): SavedSource {
  return { id: s.id, status: s.status, error: s.error ?? null, facts: s.facts ?? null };
}

/** Log the X-Request-ID of every failed call, then rethrow in the app's own words. */
function fail(where: string, err: unknown): never {
  if (err instanceof GeniffyError) {
    console.error(
      `[geniffy] ${where} failed: ${err.message} (status ${err.status ?? "none"}, X-Request-ID ${err.requestId ?? "none"})`,
    );
    const code = err instanceof AuthenticationError ? "auth" : err instanceof APIConnectionError ? "unreachable" : "other";
    throw new MemoryError(err.message, code, { requestId: err.requestId, status: err.status });
  }
  console.error(`[geniffy] ${where} failed:`, err);
  throw new MemoryError(err instanceof Error ? err.message : String(err), "other");
}

export const geniffyMemory: FarmerMemory = {
  provider: "geniffy",

  async introduce(farmerId, name, about) {
    try {
      const mem = client().space(spaceFor(farmerId));
      await mem.setPerson(name, { about });
      await mem.setTimezone(TIMEZONE);
    } catch (err) {
      fail("introduce", err);
    }
  },

  async recall(farmerId, cue): Promise<Recall> {
    try {
      const mem = client().space(spaceFor(farmerId));
      // The briefing is read, not generated, so it is fast enough for every turn.
      // searchFull also returns `saved`: text added a moment ago, found before it is learned.
      const [briefing, search] = await Promise.all([
        mem.briefingFull({ cue }),
        mem.searchFull(cue, { limit: 12 }),
      ]);
      const byId = new Map<number, RememberedFact>();
      for (const m of [...briefing.memories, ...search.memories]) {
        if (m.status !== "current" && m.status !== "clash") continue;
        if (!byId.has(m.id)) byId.set(m.id, toFact(m));
      }
      const justSaid: string[] = [];
      for (const turn of briefing.unread?.turns ?? []) {
        if (turn.text && turn.speaker !== "assistant") justSaid.push(turn.text);
      }
      for (const s of search.saved ?? []) {
        if (s.text && s.status !== "learned" && !justSaid.includes(s.text)) justSaid.push(s.text);
      }
      return { briefing: briefing.briefing ?? "", facts: [...byId.values()], justSaid: justSaid.slice(0, 6) };
    } catch (err) {
      fail("recall", err);
    }
  },

  async remember(farmerId, input: SaveInput): Promise<SavedSource> {
    try {
      const mem = client().space(spaceFor(farmerId));
      // Only the farmer's own words are saved, as a user message carrying their name,
      // dated by when it was said or happened (said_at), on the farmer's clock.
      const source = await mem.memories.add({
        messages: [{ role: "user", name: input.farmerName, content: input.text }],
        title: input.title,
        saidAt: input.saidAt,
        timezone: TIMEZONE,
        labels: { kind: input.kind, app: "khet-khata" },
      });
      return toSaved(source);
    } catch (err) {
      fail("remember", err);
    }
  },

  async sourceStatus(farmerId, sourceId): Promise<SavedSource> {
    try {
      const mem = client().space(spaceFor(farmerId));
      return toSaved(await mem.sources.get(sourceId));
    } catch (err) {
      fail("sourceStatus", err);
    }
  },

  async list(farmerId): Promise<RememberedFact[]> {
    try {
      const mem = client().space(spaceFor(farmerId));
      const page = await mem.memories.list({ limit: 100 });
      return page.memories.filter((m) => m.status === "current" || m.status === "clash").map(toFact);
    } catch (err) {
      fail("list", err);
    }
  },

  async correct(farmerId, memoryId, text): Promise<SavedSource> {
    try {
      const mem = client().space(spaceFor(farmerId));
      const result = await mem.memories.correct(memoryId, text);
      return toSaved(result.source);
    } catch (err) {
      fail("correct", err);
    }
  },

  async forgetOne(farmerId, memoryId) {
    try {
      await client().space(spaceFor(farmerId)).memories.delete(memoryId);
    } catch (err) {
      fail("forgetOne", err);
    }
  },

  async forgetFarmer(farmerId) {
    try {
      await client().forgetSpace(spaceFor(farmerId));
    } catch (err) {
      fail("forgetFarmer", err);
    }
  },

  async spacesWithMemory() {
    try {
      const rows = await client().spaces();
      const out: Record<string, number> = {};
      for (const r of rows) out[r.space] = r.memories;
      return out;
    } catch (err) {
      fail("spacesWithMemory", err);
    }
  },
};
