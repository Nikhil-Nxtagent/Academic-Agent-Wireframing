import { cn } from "@/lib/utils";
import icon from "@/assets/ai-tutor-icon.png.asset.json";

export function TutorIcon({
  className,
  tone = "default",
}: {
  className?: string;
  tone?: "default" | "invert";
}) {
  return (
    <img
      src={icon.url}
      alt="AI Tutor"
      className={cn(
        "h-5 w-5 object-contain",
        tone === "invert" && "brightness-0 invert drop-shadow-sm",
        className,
      )}
      draggable={false}
    />
  );
}
