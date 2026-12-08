import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "NextAgent.ai — Academic workspace" },
      { name: "description", content: "Your NextAgent.ai academic workspace for learning, practice and assessments." },
      { property: "og:title", content: "NextAgent.ai — Academic workspace" },
      { property: "og:description", content: "Your academic workspace for learning, practice and assessments." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/readiness/calendar" });
  },
});
