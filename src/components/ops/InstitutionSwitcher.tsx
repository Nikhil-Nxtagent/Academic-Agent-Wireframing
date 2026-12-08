import { Building2, Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useStore } from "@/data/mockStore";

/**
 * Switches the whole Operations portal (and the Academic Agent content it
 * publishes) between client universities.
 */
export function InstitutionSwitcher({ onSwitch, allowedIds }: { onSwitch?: (id: string) => void; allowedIds?: string[] }) {
  const { institutions: all, activeInstitutionId, setActiveInstitutionId, institution } = useStore();
  const institutions = allowedIds ? all.filter((i) => allowedIds.includes(i.id)) : all;

  return (
    <>
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className="h-14 min-w-0 gap-3 rounded-xl border-primary/20 bg-card px-3 shadow-[var(--shadow-soft)] hover:border-primary/40 hover:bg-card sm:min-w-[250px] sm:justify-start"
          aria-label={`Active partner: ${institution.name}. Switch partner workspace`}
        >
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-primary-foreground shadow-sm"
            style={{ backgroundColor: institution.brandAccent }}
          >
            {institution.logoText}
          </span>
          <span className="hidden min-w-0 flex-1 flex-col items-start leading-tight sm:flex">
            <span className="mb-1 text-[9px] font-bold uppercase tracking-widest text-primary/70">
              Active partner
            </span>
            <span className="max-w-[180px] truncate text-sm font-semibold text-foreground xl:max-w-[240px]">
              {institution.name}
            </span>
            {institution.code && (
              <span className="text-[10px] font-medium text-muted-foreground">
                {institution.code}
              </span>
            )}
          </span>
          <ChevronsUpDown className="h-3.5 w-3.5 opacity-60" />
        </Button>
      </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-80 bg-popover/95 backdrop-blur-xl">
        <DropdownMenuLabel className="text-xs uppercase tracking-wide text-muted-foreground">
           Switch partner workspace
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {institutions.map((i) => (
          <DropdownMenuItem
            key={i.id}
            onSelect={() => {
              if (i.id === activeInstitutionId) return;
              if (onSwitch) onSwitch(i.id);
              else setActiveInstitutionId(i.id);
            }}
            className="flex items-start gap-2 py-2"
          >
            <span
              className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-bold text-primary-foreground"
              style={{ backgroundColor: i.brandAccent }}
            >
              {i.logoText}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-sm font-medium">
                <span className="truncate">{i.name}</span>
                {i.isDemo && <Badge variant="secondary" className="h-4 px-1 text-[10px]">Demo</Badge>}
              </span>
              {i.code && (
                <span className="block truncate text-[11px] font-medium tracking-wide text-muted-foreground">
                  {i.code}
                </span>
              )}
              <span className="block truncate text-xs text-muted-foreground">
                {i.website || "Not configured yet"}
              </span>
            </span>
            {i.id === activeInstitutionId && <Check className="mt-0.5 h-4 w-4 text-primary" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <div className="flex items-start gap-2 px-2 py-2 text-xs text-muted-foreground">
          <Building2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>Everything you configure below applies to the selected university only.</span>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
    </>
  );
}
