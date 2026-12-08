import { createFileRoute } from "@tanstack/react-router";
import { PagePlaceholder } from "@/components/page-placeholder";

export const Route = createFileRoute("/interview/mock")({
  component: () => <PagePlaceholder title="Mock Interview" />,
});
