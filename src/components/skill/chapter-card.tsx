import { Book, Clock, Eye, Library, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CardShell } from "./subject-card";
import type { Chapter } from "./mock-data";

export function ChapterCard({ chapter, onView }: { chapter: Chapter; onView: () => void }) {
  return (
    <CardShell
      icon={<Book className="h-5 w-5 text-primary" />}
      title={chapter.name}
      description={chapter.description}
      meta={[
        {
          icon: <Library className="h-3.5 w-3.5" />,
          label: `${chapter.topics.length} Topic${chapter.topics.length !== 1 ? "s" : ""}`,
        },
        { icon: <Clock className="h-3.5 w-3.5" />, label: chapter.durationLabel },
        { icon: <Eye className="h-3.5 w-3.5" />, label: `${chapter.views.toLocaleString()} Views` },
      ]}
      action={
        <Button onClick={onView} className="w-full">
          View Topics
          <ChevronRight className="h-4 w-4" />
        </Button>
      }
    />
  );
}
