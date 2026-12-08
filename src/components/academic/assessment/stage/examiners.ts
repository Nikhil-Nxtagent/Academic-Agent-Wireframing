import radhika from "@/assets/examiners/radhika.png.asset.json";
import deepika from "@/assets/examiners/deepika.png.asset.json";
import manoj from "@/assets/examiners/manoj.png.asset.json";
import hemanth from "@/assets/examiners/hemanth.png.asset.json";

export type Examiner = {
  id: string;
  name: string;
  title: string;
  style: string;
  color: string;
  image: string;
};

/** The four static examiner portraits used on the viva / assessment stage. */
export const EXAMINERS: Examiner[] = [
  {
    id: "radhika",
    name: "Radhika",
    title: "Viva examiner",
    style: "Warm, conversational",
    color: "oklch(0.62 0.15 20)",
    image: radhika.url,
  },
  {
    id: "deepika",
    name: "Deepika",
    title: "Subject examiner",
    style: "Analytical, detail-oriented",
    color: "oklch(0.5 0.06 250)",
    image: deepika.url,
  },
  {
    id: "manoj",
    name: "Manoj",
    title: "Viva examiner",
    style: "Friendly, encouraging",
    color: "oklch(0.45 0.1 240)",
    image: manoj.url,
  },
  {
    id: "hemanth",
    name: "Hemanth",
    title: "Subject examiner",
    style: "Precise, technical",
    color: "oklch(0.5 0.11 155)",
    image: hemanth.url,
  },
];

export const DEFAULT_EXAMINER = EXAMINERS[0];

const KEY = "academic:viva:examiner";

export function loadExaminer(): Examiner | null {
  if (typeof window === "undefined") return null;
  const id = window.localStorage.getItem(KEY);
  return EXAMINERS.find((e) => e.id === id) ?? null;
}

export function saveExaminer(id: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, id);
}
