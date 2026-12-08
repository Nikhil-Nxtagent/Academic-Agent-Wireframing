import { Loader2 } from "lucide-react";

/** Quiet placeholder shown while published course content is still loading. */
export function ContentLoadingCard({ label }: { label: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-border p-10 text-center">
      <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />
      <div className="mt-3 text-sm font-medium text-foreground">{label}</div>
      <p className="mt-1 text-xs text-muted-foreground">This only takes a moment.</p>
    </div>
  );
}
