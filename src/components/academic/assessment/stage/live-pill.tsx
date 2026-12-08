/**
 * Shared live-state pill for the examiner stage: `tone` picks the dot colour,
 * `pulse` animates it. Purely presentational.
 */
export function LivePill({
  label,
  tone = "accent",
  pulse = true,
  className = "",
}: {
  label: string;
  tone?: "accent" | "live" | "idle" | "recording";
  pulse?: boolean;
  className?: string;
}) {
  const dotColor =
    tone === "live"
      ? "var(--stage-live)"
      : tone === "recording"
        ? "oklch(0.65 0.21 20)"
        : tone === "idle"
          ? "oklch(1 0 0 / 0.35)"
          : "var(--stage-accent)";

  return (
    <span
      className={
        "inline-flex max-w-full items-center gap-2 truncate rounded-full px-3 py-1.5 text-[11px] font-medium text-white backdrop-blur " +
        className
      }
      style={{
        backgroundColor: "oklch(1 0 0 / 0.08)",
        boxShadow:
          pulse && tone !== "idle"
            ? `0 0 0 1px oklch(1 0 0 / 0.06), 0 0 18px -6px ${dotColor}`
            : "0 0 0 1px oklch(1 0 0 / 0.06)",
      }}
    >
      <span
        className={"h-2 w-2 shrink-0 rounded-full " + (pulse && tone !== "idle" ? "live-pulse" : "")}
        style={{ background: dotColor }}
      />
      <span className="truncate">{label}</span>
    </span>
  );
}
