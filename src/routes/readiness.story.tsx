import { Outlet, createFileRoute } from "@tanstack/react-router";
import { ProfileProvider } from "@/components/profile/profile-store";

export const Route = createFileRoute("/readiness/story")({
  component: () => (
    <ProfileProvider>
      <Outlet />
    </ProfileProvider>
  ),
});
