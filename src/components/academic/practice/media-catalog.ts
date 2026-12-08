/**
 * Demo media bundled with the app. Operations Admin can pick one of these
 * instead of pasting an external URL, and the practice player renders them
 * with the same component either way.
 */
export type DemoMedia = {
  id: string;
  label: string;
  kind: "image" | "video" | "youtube" | "audio";
  url: string;
};

export const DEMO_MEDIA: DemoMedia[] = [
  { id: "er-diagram", label: "ER diagram — Student / Subject", kind: "image", url: "/materials/er-diagram.svg" },
  { id: "normal-forms", label: "Table with repeating group (1NF)", kind: "image", url: "/materials/normal-forms.svg" },
  { id: "join-inner", label: "Venn — inner join", kind: "image", url: "/materials/join-inner.svg" },
  { id: "join-left", label: "Venn — left join", kind: "image", url: "/materials/join-left.svg" },
  { id: "join-full", label: "Venn — full outer join", kind: "image", url: "/materials/join-full.svg" },
  { id: "join-outer-only", label: "Venn — exclusive outer join", kind: "image", url: "/materials/join-outer-only.svg" },
  {
    id: "sample-lecture",
    label: "Sample lecture clip (video)",
    kind: "video",
    url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
  },
  {
    id: "audio-clip-1",
    label: "Lecture audio clip A",
    kind: "audio",
    url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
  },
  {
    id: "audio-clip-2",
    label: "Lecture audio clip B",
    kind: "audio",
    url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3",
  },
];

export function youtubeEmbedUrl(url: string): string {
  const idMatch =
    url.match(/[?&]v=([\w-]{6,})/) ??
    url.match(/youtu\.be\/([\w-]{6,})/) ??
    url.match(/embed\/([\w-]{6,})/);
  const id = idMatch?.[1] ?? url.trim();
  return `https://www.youtube.com/embed/${id}`;
}
