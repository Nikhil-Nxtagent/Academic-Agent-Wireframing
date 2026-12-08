import { createFileRoute } from "@tanstack/react-router";
import { PagePlaceholder } from "@/components/page-placeholder";

export const Route = createFileRoute("/skill/self-help")({
  component: () => <PagePlaceholder title="Self Help" />,
});
