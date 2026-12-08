import {
  FileText,
  Image as ImageIcon,
  Presentation,
  Video,
  Youtube,
} from "lucide-react";
import type { LearningResourceType } from "@/components/academic/subject-detail";

export const MATERIAL_TYPE_META: Record<
  LearningResourceType,
  { Icon: typeof FileText; label: string; cls: string }
> = {
  pdf: { Icon: FileText, label: "PDF", cls: "text-rose-700 bg-rose-500/10" },
  youtube: { Icon: Youtube, label: "YouTube", cls: "text-red-700 bg-red-500/10" },
  video: { Icon: Video, label: "Video", cls: "text-indigo-700 bg-indigo-500/10" },
  ppt: { Icon: Presentation, label: "Slides", cls: "text-amber-700 bg-amber-500/10" },
  image: { Icon: ImageIcon, label: "Image", cls: "text-emerald-700 bg-emerald-500/10" },
};
