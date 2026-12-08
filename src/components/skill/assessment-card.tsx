import { Library, Clock, Eye, ChevronRight, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CardShell } from "./subject-card";
import type { Assessment } from "./mock-data";

export function AssessmentCard({ a }: { a: Assessment }) {
  const title = `${a.subject}: Round ${a.round}`;

  let action: React.ReactNode = null;
  let banner: React.ReactNode = null;

  if (a.status === "completed") {
    action = (
      <Button
        onClick={() => toast.success(`Opening ${title} report`)}
        className="w-full bg-emerald-600 text-white hover:bg-emerald-600/90"
      >
        View Report
        <ChevronRight className="h-4 w-4" />
      </Button>
    );
  } else if (a.status === "missed") {
    banner = (
      <div className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        <span>The deadline has passed, so you can no longer attempt this assessment.</span>
      </div>
    );
  } else if (a.status === "ongoing") {
    action = (
      <Button onClick={() => toast.info(`Starting ${title}`)} className="w-full">
        Start Assessment
        <ChevronRight className="h-4 w-4" />
      </Button>
    );
  } else {
    banner = (
      <div className="rounded-md border border-border bg-muted px-3 py-2 text-xs text-muted-foreground">
        Opens on {a.deadline}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <CardShell
        icon={<Library className="h-5 w-5 text-primary" />}
        title={title}
        description={a.description}
        meta={[
          { icon: <Clock className="h-3.5 w-3.5" />, label: a.durationLabel },
          { icon: <Eye className="h-3.5 w-3.5" />, label: `${a.views.toLocaleString()} Views` },
        ]}
        banner={
          <>
            <p className="text-xs text-muted-foreground">
              {a.status === "missed" || a.status === "completed"
                ? `This assessment ${a.status === "completed" ? "closed" : "closed"} on ${a.closeDate}`
                : `Assessment deadline: ${a.deadline}`}
            </p>
            {banner}
          </>
        }
        action={action}
      />
    </div>
  );
}
