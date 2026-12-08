import { createFileRoute } from "@tanstack/react-router";
import { PagePlaceholder } from "@/components/page-placeholder";

export const Route = createFileRoute("/interview/practice")({
  component: () => <PagePlaceholder title="My Practice" />,
});
