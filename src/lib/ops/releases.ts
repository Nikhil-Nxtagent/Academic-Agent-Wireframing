import type { AssessmentSchedule } from "@/data/mockStore";

export type ItemType = "practice" | "assessment";
export interface ItemRelease {
  itemId: string;
  itemType: ItemType;
  batchId: string;
  released: boolean;
  opensAt: string;
  closesAt: string;
  allowLate: boolean;
  lateUntil: string;
}
export interface ReleaseItem {
  id?: string;
  published?: boolean;
  active?: boolean;
  releases?: ItemRelease[];
  requireContentOpen?: boolean;
}
export const DEFAULT_RELEASE_ZONE = "Asia/Kolkata";

/** Legacy datetime-local values belong to the organisation, not the browser. */
export function releaseTime(value: string, zone = DEFAULT_RELEASE_ZONE): number {
  if (!value) return NaN;
  if (/Z$|[+-]\d\d:\d\d$/.test(value)) return Date.parse(value);
  const target = Date.parse(`${value.length === 10 ? `${value}T00:00` : value}Z`);
  if (!Number.isFinite(target)) return NaN;
  let guess = target;
  const formatter = new Intl.DateTimeFormat("sv-SE", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
  for (let i = 0; i < 3; i++) {
    const wall = Date.parse(`${formatter.format(new Date(guess)).replace(" ", "T")}Z`);
    guess += target - wall;
  }
  return guess;
}
export function localReleaseTime(value: string, zone = DEFAULT_RELEASE_ZONE): string {
  const ms = releaseTime(value, zone);
  if (!Number.isFinite(ms)) return "";
  return new Intl.DateTimeFormat("sv-SE", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(ms)).replace(" ", "T");
}
export function formatReleaseTime(value: string, zone = DEFAULT_RELEASE_ZONE): string {
  const ms = releaseTime(value, zone);
  return Number.isFinite(ms) ? `${new Intl.DateTimeFormat("en-GB", { timeZone: zone, day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZoneName: "short" }).format(new Date(ms))} (${zone})` : "—";
}
export function emptyRelease(batchId: string, itemType: ItemType, itemId = ""): ItemRelease {
  return { itemId, itemType, batchId, released: false, opensAt: "", closesAt: "", allowLate: false, lateUntil: "" };
}
export function migrateSchedules(itemId: string, schedules: AssessmentSchedule[], zone = DEFAULT_RELEASE_ZONE): ItemRelease[] {
  return schedules.filter((s) => s.assessmentId === itemId).map((s) => ({
    itemId, itemType: "assessment", batchId: s.batchId, released: true,
    opensAt: s.opensAt, closesAt: s.closesAt, allowLate: !!s.allowLate,
    lateUntil: s.allowLate ? new Date(releaseTime(s.closesAt, zone) + 7 * 86400000).toISOString() : "",
  }));
}
export function releaseErrors(rows: ItemRelease[], type: ItemType, zone = DEFAULT_RELEASE_ZONE): string[] {
  const errors: string[] = [];
  for (const r of rows) {
    if (!r.released) continue;
    if (!Number.isFinite(releaseTime(r.opensAt, zone))) errors.push("Opens at is required.");
    if (type === "assessment" && !Number.isFinite(releaseTime(r.closesAt, zone))) errors.push("Closes at is required for assessments.");
    if (r.closesAt && releaseTime(r.closesAt, zone) <= releaseTime(r.opensAt, zone)) errors.push("Closes at must be after opens at.");
    if (type === "assessment" && r.allowLate) {
      if (!Number.isFinite(releaseTime(r.lateUntil, zone))) errors.push("Late until is required when Allow late is on.");
      else if (releaseTime(r.lateUntil, zone) <= releaseTime(r.closesAt, zone)) errors.push("Late until must be after closes at.");
    }
  }
  return [...new Set(errors)];
}
export interface ReleaseWindow {
  visible: boolean;
  canStart: boolean;
  state: "hidden" | "scheduled" | "live" | "late" | "closed";
  opensAt: string;
  closesAt: string;
  lateUntil: string;
  allowLate: boolean;
  batchIds: string[];
  timeZone: string;
}
/** Only the learner's own released rows contribute; no row never grants access. */
export function resolveRelease(item: ReleaseItem, batchIds: string[], now = Date.now(), zone = DEFAULT_RELEASE_ZONE, contentOpen: (batchId: string) => boolean = () => true): ReleaseWindow {
  const hidden: ReleaseWindow = { visible: false, canStart: false, state: "hidden", opensAt: "", closesAt: "", lateUntil: "", allowLate: false, batchIds: [], timeZone: zone };
  if (!item.published || item.active === false) return hidden;
  const rows = (item.releases ?? []).filter((r) => r.released && batchIds.includes(r.batchId) && (!item.requireContentOpen || contentOpen(r.batchId)) && Number.isFinite(releaseTime(r.opensAt, zone)));
  if (!rows.length) return hidden;
  const earliest = rows.reduce((a, b) => releaseTime(a.opensAt, zone) <= releaseTime(b.opensAt, zone) ? a : b);
  const closesAt = rows.some((r) => !r.closesAt) ? "" : rows.reduce((a, b) => releaseTime(a.closesAt, zone) >= releaseTime(b.closesAt, zone) ? a : b).closesAt;
  const late = rows.filter((r) => r.allowLate && r.lateUntil);
  const lateUntil = late.length ? late.reduce((a, b) => releaseTime(a.lateUntil, zone) >= releaseTime(b.lateUntil, zone) ? a : b).lateUntil : "";
  const opened = now >= releaseTime(earliest.opensAt, zone);
  const pastClose = !!closesAt && now > releaseTime(closesAt, zone);
  const inLate = pastClose && !!lateUntil && now <= releaseTime(lateUntil, zone);
  const state = !opened ? "scheduled" : !pastClose ? "live" : inLate ? "late" : "closed";
  return { visible: opened, canStart: opened && (!pastClose || inLate), state, opensAt: earliest.opensAt, closesAt, lateUntil, allowLate: late.length > 0, batchIds: rows.map((r) => r.batchId), timeZone: zone };
}
export function releaseLabel(window: ReleaseWindow): string {
  if (window.state === "closed") return "Closed";
  if (window.state === "late") return `Late — closes ${formatReleaseTime(window.lateUntil, window.timeZone)}`;
  return "";
}