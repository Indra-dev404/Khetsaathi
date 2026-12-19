import "server-only";
import type { FarmerMemory } from "./types";
import { geniffyMemory } from "./geniffy";
import { testDoubleMemory } from "./testdouble";

export * from "./types";

/** True only when someone has explicitly asked for the test doubles. */
export function testDoubleOn(): boolean {
  return process.env.KHET_KHATA_TEST_DOUBLE === "1";
}

export function geniffyKeyPresent(): boolean {
  return Boolean(process.env.GENIFFY_API_KEY?.trim());
}

/**
 * The farmer memory. Geniffy by default. Without a Geniffy key the app does not
 * quietly fall back to anything: this returns null and the UI asks for the key.
 */
export function getMemory(): FarmerMemory | null {
  if (testDoubleOn()) return testDoubleMemory;
  if (geniffyKeyPresent()) return geniffyMemory;
  return null;
}
