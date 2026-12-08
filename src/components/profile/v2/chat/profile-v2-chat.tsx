import { useState } from "react";
import { ResumePreview, type PreviewSection } from "../resume-preview";
import { ChatEditor } from "./chat-editor";
import type { SegmentKey } from "./chat-script";

const SEGMENT_TO_SECTION: Record<SegmentKey, PreviewSection> = {
  basics: "basics",
  education: "education",
  projects: "projects",
  links: "linksGoals",
  goals: "goals",
};

export function ProfileV2Chat() {
  const [activeSection, setActiveSection] = useState<PreviewSection>("basics");

  return (
    <div className="grid h-[calc(100vh-13rem)] min-h-[600px] max-h-[820px] grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <div className="h-full min-h-0">
        <ResumePreview activeStep={activeSection} onSectionClick={setActiveSection} />
      </div>
      <div className="h-full min-h-0">
        <ChatEditor onSegmentChange={(s) => setActiveSection(SEGMENT_TO_SECTION[s])} />
      </div>
    </div>
  );
}
