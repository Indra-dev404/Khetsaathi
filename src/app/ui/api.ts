"use client";

/** Thin client for the app's own API routes. Small JSON only. */

export interface Farmer {
  id: string;
  name: string;
  nameEn: string;
  placeKey: string;
  demo: boolean;
}
export interface PlaceOption {
  key: string;
  bn: string;
  en: string;
}
export interface Status {
  memory: "geniffy" | "test-double" | null;
  model: "gemini" | "test-double" | null;
  testDouble: boolean;
  farmers: Farmer[];
  places: PlaceOption[];
}
export interface Fact {
  id: number;
  text: string;
  date: string | null;
  status: string;
  sourceTitle: string | null;
}
export interface SavedSource {
  id: string;
  status: "reading" | "learned" | "failed" | "waiting";
  error?: string | null;
}
export interface Day {
  date: string;
  rainMm: number;
  rainChancePct: number | null;
  windKmh: number;
  gustKmh: number;
  tMax: number;
  tMin: number;
}
export interface Weather {
  days: Day[];
  alert: "none" | "heavy_rain" | "storm" | "cyclone";
  alertDate: string | null;
  sprayDays: string[];
}
export interface Advice {
  advice: string;
  nextStep: string;
  when: string;
  whenDate: string;
  checkIn: string | null;
  usedFacts: Fact[];
  knownFacts: number;
  justSaid: string[];
  weather: Weather | null;
  today: string;
  saved: SavedSource | null;
  fallback: boolean;
}

export class ApiError extends Error {
  readonly code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers: { "Content-Type": "application/json" }, cache: "no-store" });
  } catch {
    throw new ApiError("network");
  }
  const json = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new ApiError(json.error ?? "server_error");
  return json as T;
}

const post = <T,>(path: string, body: unknown, method = "POST") => call<T>(path, { method, body: JSON.stringify(body) });

export const api = {
  status: () => call<Status>("/api/status"),
  consent: (farmer: Farmer) => post<{ ok: true }>("/api/consent", { farmer, consent: true }),
  weather: (placeKey: string, daysAgo: number) =>
    call<{ weather: Weather }>(`/api/weather?placeKey=${encodeURIComponent(placeKey)}&daysAgo=${daysAgo}`),
  advice: (body: { farmer: Farmer; message: string; lang: string; consent: boolean; demoDaysAgo: number; kind?: string }) =>
    post<Advice>("/api/advice", body),
  remember: (body: { farmer: Farmer; text: string; kind: string; consent: boolean; demoDaysAgo: number; eventDate?: string }) =>
    post<{ saved: SavedSource }>("/api/remember", body),
  source: (farmerId: string, id: string) =>
    call<{ source: SavedSource }>(`/api/source?farmerId=${encodeURIComponent(farmerId)}&id=${encodeURIComponent(id)}`),
  memories: (farmerId: string) => call<{ facts: Fact[] }>(`/api/memories?farmerId=${encodeURIComponent(farmerId)}`),
  correct: (farmerId: string, id: number, text: string) => post<{ saved: SavedSource }>("/api/memories", { farmerId, id, text }, "PATCH"),
  forgetOne: (farmerId: string, id: number) => post<{ ok: true }>("/api/memories", { farmerId, id }, "DELETE"),
  forgetMe: (farmerId: string) => post<{ ok: true }>("/api/forget", { farmerId }),
};
