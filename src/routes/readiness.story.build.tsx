import { createFileRoute } from "@tanstack/react-router";
import { ProfileV2Chat } from "@/components/profile/v2/chat/profile-v2-chat";

export const Route = createFileRoute("/readiness/story/build")({
  component: BuildPage,
});

function BuildPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-8">
      <header className="px-1 sm:px-2">
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Let's build your profile, together.
        </h1>
      </header>

      <ProfileV2Chat />
    </div>
  );
}
