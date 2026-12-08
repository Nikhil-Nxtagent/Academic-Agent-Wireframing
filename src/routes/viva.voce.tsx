import { createFileRoute } from "@tanstack/react-router";
import { PagePlaceholder } from "@/components/page-placeholder";

export const Route = createFileRoute("/viva/voce")({
  component: () => <PagePlaceholder title="Viva Voce" />,
});
