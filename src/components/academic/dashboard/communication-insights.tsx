import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { scoreBand } from "../subject-shared";
import {
  COMMUNICATION_SIGNALS,
  TOTAL_COMM_ATTEMPTS,
  avg,
} from "./communication-data";
import { CommDeck, signalBand } from "./comm-deck";
import { CommSignalDetail } from "./comm-signal-detail";

export function CommunicationInsights() {
  const signals = COMMUNICATION_SIGNALS;
  const [activeKey, setActiveKey] = useState(signals[0]!.key);
  const active = signals.find((s) => s.key === activeKey) ?? signals[0]!;

  const overall = avg(signals.map((s) => s.score));
  const band = scoreBand(overall);
  const hub = signalBand(overall);

  const idx = signals.findIndex((s) => s.key === active.key);
  const step = (d: number) =>
    setActiveKey(signals[(idx + d + signals.length) % signals.length]!.key);

  return (
    <div className="space-y-5">
      {/* Header strip */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div
            className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl border"
            style={{
              borderColor: `color-mix(in oklab, ${hub.color} 45%, transparent)`,
              background: `color-mix(in oklab, ${hub.color} 12%, var(--card))`,
            }}
          >
            <span
              className="text-xl font-bold leading-none tabular-nums"
              style={{ color: hub.color }}
            >
              {overall}
            </span>
            <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              /100
            </span>
          </div>
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Overall Communication
            </div>
            <div className="mt-0.5 flex items-center gap-2">
              <h3 className="text-base font-semibold text-foreground">
                Communication Performance
              </h3>
              <span
                className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", band.cls)}
              >
                {band.label}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              {signals.length} signals scored across your last {TOTAL_COMM_ATTEMPTS} practice
              and assessment attempts.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <p className="hidden max-w-[17rem] text-xs text-muted-foreground sm:block">
            Move through the signals — the centre card opens below.
          </p>
          <button
            type="button"
            aria-label="Previous signal"
            onClick={() => step(-1)}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:text-foreground"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Next signal"
            onClick={() => step(1)}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:text-foreground"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Deck */}
      <CommDeck signals={signals} value={active.key} onChange={setActiveKey} />

      {/* Active card */}
      <CommSignalDetail signal={active} />
    </div>
  );
}
