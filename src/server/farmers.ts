/**
 * Synthetic demo farmers and the places a new test farmer can pick.
 * None of this is real personal data. A farmer's profile here is only a name and
 * a location (needed for the weather). Everything about their field, crops,
 * sprays and damage lives in Geniffy, in that farmer's own space.
 */

export interface Place {
  key: string;
  bn: string;
  en: string;
  lat: number;
  lon: number;
}

/** At least one block or district town from each of West Bengal's 23 districts, with approximate coordinates for the forecast. */
export const PLACES: Place[] = [
  { key: "kakdwip", bn: "কাকদ্বীপ, দক্ষিণ ২৪ পরগনা", en: "Kakdwip, South 24 Parganas", lat: 21.88, lon: 88.19 },
  { key: "gosaba", bn: "গোসাবা, দক্ষিণ ২৪ পরগনা", en: "Gosaba, South 24 Parganas", lat: 22.16, lon: 88.8 },
  { key: "contai", bn: "কাঁথি, পূর্ব মেদিনীপুর", en: "Contai, Purba Medinipur", lat: 21.78, lon: 87.75 },
  { key: "tamluk", bn: "তমলুক, পূর্ব মেদিনীপুর", en: "Tamluk, Purba Medinipur", lat: 22.3, lon: 87.92 },
  { key: "basirhat", bn: "বসিরহাট, উত্তর ২৪ পরগনা", en: "Basirhat, North 24 Parganas", lat: 22.66, lon: 88.86 },
  { key: "arambagh", bn: "আরামবাগ, হুগলি", en: "Arambagh, Hooghly", lat: 22.88, lon: 87.78 },
  { key: "bardhaman", bn: "বর্ধমান, পূর্ব বর্ধমান", en: "Bardhaman, Purba Bardhaman", lat: 23.23, lon: 87.86 },
  { key: "krishnanagar", bn: "কৃষ্ণনগর, নদিয়া", en: "Krishnanagar, Nadia", lat: 23.4, lon: 88.5 },
  { key: "bankura", bn: "বাঁকুড়া", en: "Bankura", lat: 23.23, lon: 87.07 },
  { key: "coochbehar", bn: "কোচবিহার", en: "Cooch Behar", lat: 26.32, lon: 89.45 },
  { key: "amta", bn: "আমতা, হাওড়া", en: "Amta, Howrah", lat: 22.58, lon: 88.01 },
  { key: "kolkata", bn: "কলকাতা", en: "Kolkata", lat: 22.56, lon: 88.36 },
  { key: "medinipur", bn: "মেদিনীপুর, পশ্চিম মেদিনীপুর", en: "Medinipur, Paschim Medinipur", lat: 22.42, lon: 87.32 },
  { key: "jhargram", bn: "ঝাড়গ্রাম", en: "Jhargram", lat: 22.45, lon: 86.99 },
  { key: "purulia", bn: "পুরুলিয়া", en: "Purulia", lat: 23.33, lon: 86.36 },
  { key: "durgapur", bn: "দুর্গাপুর, পশ্চিম বর্ধমান", en: "Durgapur, Paschim Bardhaman", lat: 23.52, lon: 87.31 },
  { key: "suri", bn: "সিউড়ি, বীরভূম", en: "Suri, Birbhum", lat: 23.91, lon: 87.53 },
  { key: "baharampur", bn: "বহরমপুর, মুর্শিদাবাদ", en: "Baharampur, Murshidabad", lat: 24.1, lon: 88.25 },
  { key: "malda", bn: "মালদা", en: "Malda", lat: 25.0, lon: 88.15 },
  { key: "balurghat", bn: "বালুরঘাট, দক্ষিণ দিনাজপুর", en: "Balurghat, Dakshin Dinajpur", lat: 25.22, lon: 88.78 },
  { key: "raiganj", bn: "রায়গঞ্জ, উত্তর দিনাজপুর", en: "Raiganj, Uttar Dinajpur", lat: 25.61, lon: 88.12 },
  { key: "jalpaiguri", bn: "জলপাইগুড়ি", en: "Jalpaiguri", lat: 26.52, lon: 88.73 },
  { key: "alipurduar", bn: "আলিপুরদুয়ার", en: "Alipurduar", lat: 26.48, lon: 89.52 },
  { key: "darjeeling", bn: "দার্জিলিং", en: "Darjeeling", lat: 27.03, lon: 88.27 },
  { key: "kalimpong", bn: "কালিম্পং", en: "Kalimpong", lat: 27.06, lon: 88.47 },
];

export interface Farmer {
  id: string;
  name: string;
  nameEn: string;
  placeKey: string;
  demo: boolean;
}

/** Invented names. Any resemblance to a real person is accidental. */
export const DEMO_FARMERS: Farmer[] = [
  { id: "demo_anwar", name: "আনোয়ার মণ্ডল", nameEn: "Anwar Mondal", placeKey: "gosaba", demo: true },
  { id: "demo_shanti", name: "শান্তি বেরা", nameEn: "Shanti Bera", placeKey: "contai", demo: true },
  { id: "demo_tapan", name: "তপন ঘোষ", nameEn: "Tapan Ghosh", placeKey: "bardhaman", demo: true },
];

export function placeByKey(key: string): Place | undefined {
  return PLACES.find((p) => p.key === key);
}

/** A farmer id becomes part of a Geniffy space name, so keep it to safe characters. */
export function validFarmerId(id: unknown): id is string {
  return typeof id === "string" && /^[a-z0-9_]{3,40}$/.test(id);
}
