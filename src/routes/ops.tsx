import { createFileRoute } from "@tanstack/react-router";
import { StoreProvider } from "@/data/mockStore";
import { OpsShell } from "@/components/ops/OpsShell";

export const Route = createFileRoute("/ops")({
  head: () => ({
    meta: [
      { title: "Operations Admin — Academic Agent" },
      { name: "description", content: "Set up institutes, departments, faculty, subjects, batches, students and academic content." },
      { property: "og:title", content: "Operations Admin — Academic Agent" },
      { property: "og:description", content: "Institution-wide setup for the Academic Agent and admin portals." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  ssr: false,
  component: () => (
    <StoreProvider initialRole="dean">
      <OpsShell />
    </StoreProvider>
  ),
});
