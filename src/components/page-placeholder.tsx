import emptyIllustration from "@/assets/illustration-empty.png";

export function PagePlaceholder({ title }: { title: string }) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center justify-center gap-4 p-12 text-center">
      <img
        src={emptyIllustration}
        alt=""
        loading="lazy"
        width={220}
        height={220}
        className="h-48 w-48 opacity-90"
      />
      <h1 className="text-3xl font-bold tracking-tight text-foreground">{title}</h1>
      <p className="text-sm text-muted-foreground">
        Coming soon — we&apos;ll build this next.
      </p>
    </div>
  );
}
