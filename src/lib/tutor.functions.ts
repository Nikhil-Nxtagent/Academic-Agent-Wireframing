import { createServerFn } from "@tanstack/react-start";
import { streamText } from "ai";
import { z } from "zod";

const TutorLiveInput = z.object({
  mode: z.string(),
  userInput: z.string().min(1),
  history: z.array(
    z.object({
      role: z.enum(["user", "assistant"]),
      content: z.string(),
    }),
  ),
  context: z.object({
    subjectName: z.string().optional(),
    chapterName: z.string().optional(),
    topicName: z.string().optional(),
    selection: z.string().optional(),
    sectionTitle: z.string().optional(),
    lessonTitle: z.string().optional(),
    lessonText: z.string().optional(),
    activityTitle: z.string().optional(),
    activityState: z.string().optional(),
    materialTitle: z.string().optional(),
    materialType: z.string().optional(),
  }),
});

function buildSystemPrompt(ctx: z.infer<typeof TutorLiveInput>["context"]) {
  const scope = [ctx.subjectName, ctx.chapterName, ctx.topicName]
    .filter(Boolean)
    .join(" › ");
  const parts = [
    `You are the built-in AI tutor of an academic learning platform. The student is currently studying ${scope || "their course"}.`,
    "Answer as a warm, precise tutor: correct, encouraging, and concise. Keep answers under ~180 words unless the student asks for depth. Use short paragraphs and light markdown (bold key terms, small lists). Stay strictly within the course scope — if asked something unrelated, gently steer back.",
  ];
  if (ctx.lessonTitle || ctx.lessonText) {
    parts.push(
      `\nThe student is reading the lesson "${ctx.lessonTitle ?? ctx.topicName ?? ""}". Full lesson content for grounding:\n---\n${(ctx.lessonText ?? "").slice(0, 8000)}\n---`,
    );
  }
  if (ctx.sectionTitle) {
    parts.push(`The question comes from the lesson section "${ctx.sectionTitle}".`);
  }
  if (ctx.selection) {
    parts.push(
      `The student highlighted this passage and is asking about it:\n"""${ctx.selection.slice(0, 1200)}"""`,
    );
  }
  if (ctx.activityState) {
    parts.push(
      `\nThe student is working inside the hands-on activity "${ctx.activityTitle ?? "Try it"}" embedded in this lesson. This is EXACTLY what is on their screen right now:\n---\n${ctx.activityState.slice(0, 2500)}\n---\nAnswer strictly from this on-screen state: use these exact column names, row values, names, numbers, queries and results. Never invent rows, tables or columns that are not listed above. If something they ask about is not in this data, say so plainly and point at what is there.`,
    );
  }
  if (ctx.materialTitle) {
    parts.push(`The student also has the material "${ctx.materialTitle}" open.`);
  }
  return parts.join("\n");
}

export const askTutorLive = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => TutorLiveInput.parse(input))
  .handler(async ({ data }) => {
    const key = process.env["LOVABLE_API_KEY"];
    if (!key) throw new Error("Tutor is not configured");

    const { createLovableResponsesProvider } = await import(
      "./ai-gateway.server"
    );
    const provider = createLovableResponsesProvider(key);

    // Streamed server-side so long reasoning runs are not severed; the client
    // reveals the text progressively for a live-chat feel.
    const result = streamText({
      model: provider.responses("openai/gpt-5.6-sol"),
      system: buildSystemPrompt(data.context),
      messages: [
        ...data.history.slice(-12).map((m) => ({
          role: m.role as "user" | "assistant",
          content: m.content,
        })),
        { role: "user" as const, content: data.userInput },
      ],
      providerOptions: { openai: { store: false } },
    });

    const text = await result.text;
    if (!text.trim()) throw new Error("Empty tutor reply");
    return { text };
  });
