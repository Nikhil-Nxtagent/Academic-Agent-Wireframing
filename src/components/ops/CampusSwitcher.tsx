import { useState } from "react";
import { MapPin, Check, ChevronsUpDown, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NewCampusDialog } from "@/components/ops/NewCampusDialog";
import { useStore } from "@/data/mockStore";

/**
 * Narrows every list in the portal to one campus of the active partner.
 * "All campuses" is the default and resets whenever the partner changes.
 */
export function CampusSwitcher() {
  const { campuses, activeCampusId, setActiveCampusId } = useStore();
  const [creating, setCreating] = useState(false);
  const active = campuses.find((c) => c.id === activeCampusId);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="h-9 gap-2">
            <MapPin className="h-3.5 w-3.5 opacity-70" />
            <span className="hidden max-w-[150px] flex-col items-start leading-tight sm:flex">
              <span className="max-w-[150px] truncate">{active ? active.name : "All campuses"}</span>
              <span className="text-[10px] font-medium tracking-wide text-muted-foreground">
                {active ? active.code : `${campuses.length} ${campuses.length === 1 ? "campus" : "campuses"}`}
              </span>
            </span>
            <ChevronsUpDown className="h-3.5 w-3.5 opacity-60" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuLabel className="text-xs uppercase tracking-wide text-muted-foreground">
            Campuses
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="flex items-center gap-2 py-2" onSelect={() => setActiveCampusId(null)}>
            <span className="flex-1 text-sm font-medium">All campuses</span>
            {!activeCampusId && <Check className="h-4 w-4 text-primary" />}
          </DropdownMenuItem>
          {campuses.map((c) => (
            <DropdownMenuItem
              key={c.id}
              className="flex items-start gap-2 py-2"
              onSelect={() => setActiveCampusId(c.id)}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{c.name}</span>
                <span className="block truncate text-[11px] font-medium tracking-wide text-muted-foreground">
                  {c.code}{c.city ? ` · ${c.city}` : ""}
                </span>
              </span>
              {c.id === activeCampusId && <Check className="mt-0.5 h-4 w-4 text-primary" />}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem className="gap-2 py-2 font-medium" onSelect={() => setCreating(true)}>
            <Plus className="h-4 w-4" /> Add a campus
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <NewCampusDialog open={creating} onOpenChange={setCreating} />
    </>
  );
}
