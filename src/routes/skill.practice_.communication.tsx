import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { CommunicationPanel } from "@/components/skill/dashboard/communication-panel";
import {
  PRACTICE_COMM,
  PRACTICE_FILLER_WORDS,
  PRACTICE_SPEECH_RATE,
} from "@/components/skill/mock-data";

export const Route = createFileRoute("/skill/practice_/communication")({
  component: PracticeCommunicationPage,
});

function PracticeCommunicationPage() {
  return (
    <div className="mx-auto max-w-7xl space-y-6 p-8">
      <Link
        to="/skill/dashboard"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Dashboard
      </Link>
      <header>
        <h1 className="text-3xl font-bold text-foreground">Practice — Communication Analysis</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Detailed breakdown of your communication performance across practice tests.
        </p>
      </header>
      <CommunicationPanel
        metrics={PRACTICE_COMM}
        fillerWords={PRACTICE_FILLER_WORDS}
        speechRate={PRACTICE_SPEECH_RATE}
        showHello={false}
      />
    </div>
  );
}
