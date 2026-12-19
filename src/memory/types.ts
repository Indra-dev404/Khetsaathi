/**
 * The memory port. Everything the app knows about a farmer's field goes through
 * this interface, and the only real implementation is Geniffy (./geniffy.ts).
 * There is no other database or vector store for farmer history.
 */

export type MemoryKind =
  | "farmer_said" // something the farmer told us in a conversation
  | "field_record" // a dated record: plot, crop, sowing, spray, damage, pest
  | "advice_reply" // the farmer's answer to a next step ("I will do it" / "I cannot")
  | "outcome"; // how an earlier piece of advice went

export interface RememberedFact {
  id: number;
  text: string;
  /** the day the fact is about, or when it was said (ISO), when Geniffy gives one */
  date: string | null;
  status: string;
  sourceTitle: string | null;
}

export interface Recall {
  /** Text written out for the prompt. Empty string when nothing is known yet. */
  briefing: string;
  /** The individual memories behind it, so the UI can show which ones were used. */
  facts: RememberedFact[];
  /** Words saved a moment ago that Geniffy has not finished learning from yet. */
  justSaid: string[];
}

export interface SaveInput {
  farmerName: string;
  text: string;
  kind: MemoryKind;
  /** When it was said or happened. Left out means now. */
  saidAt?: Date;
  title?: string;
}

export interface SavedSource {
  id: string;
  status: "reading" | "learned" | "failed" | "waiting";
  error?: string | null;
  facts?: number | null;
}

export interface FarmerMemory {
  /** "geniffy" for the real thing; "test-double" only when explicitly switched on. */
  readonly provider: "geniffy" | "test-double";
  /** Name the person this space is about (call once, after consent). */
  introduce(farmerId: string, name: string, about: string): Promise<void>;
  /** Recall before the model answers. */
  recall(farmerId: string, cue: string): Promise<Recall>;
  /** Save what the farmer said. Never the model's reply. */
  remember(farmerId: string, input: SaveInput): Promise<SavedSource>;
  /** Has Geniffy finished learning from a saved source? */
  sourceStatus(farmerId: string, sourceId: string): Promise<SavedSource>;
  /** Everything remembered, newest first, for the "what I remember" panel. */
  list(farmerId: string): Promise<RememberedFact[]>;
  /** The crop, season or plot changed, or a memory is wrong: retire it and learn the right one. */
  correct(farmerId: string, memoryId: number, text: string): Promise<SavedSource>;
  /** Forget one memory for good. */
  forgetOne(farmerId: string, memoryId: number): Promise<void>;
  /** "Forget me": erase the farmer's whole space. Cannot be undone. */
  forgetFarmer(farmerId: string): Promise<void>;
  /** Which farmer spaces hold anything (village view): space name -> memory count. */
  spacesWithMemory(): Promise<Record<string, number>>;
}

/** One space per farmer. The id is validated before it gets here. */
export function spaceFor(farmerId: string): string {
  return `farmer_${farmerId}`;
}

export class MemoryError extends Error {
  readonly requestId?: string;
  readonly status?: number;
  readonly code: "auth" | "unreachable" | "other";
  constructor(message: string, code: "auth" | "unreachable" | "other", opts?: { requestId?: string; status?: number }) {
    super(message);
    this.name = "MemoryError";
    this.code = code;
    this.requestId = opts?.requestId;
    this.status = opts?.status;
  }
}
