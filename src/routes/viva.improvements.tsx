import { createFileRoute } from "@tanstack/react-router";
import { PagePlaceholder } from "@/components/page-placeholder";

export const Route = createFileRoute("/viva/improvements")({
  component: () => <PagePlaceholder title="Area of Improvements" />,
});
