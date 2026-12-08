import { createFileRoute, Outlet } from "@tanstack/react-router";
import { TutorProvider } from "@/components/academic/tutor/tutor-provider";
import { FloatingTutorButton } from "@/components/academic/tutor/floating-tutor-button";

export const Route = createFileRoute("/academic/dashboard")({
  component: () => (
    <TutorProvider>
      <Outlet />
      <FloatingTutorButton />
    </TutorProvider>
  ),
});
