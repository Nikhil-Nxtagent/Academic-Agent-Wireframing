import { useEffect, useRef } from "react";
import { useProfile } from "../profile-store";
import { cn } from "@/lib/utils";
import { Linkedin, Github, Globe, Plus } from "lucide-react";

export type PreviewSection = "basics" | "education" | "projects" | "links" | "linksGoals" | "goals";

type Props = {
  activeStep: PreviewSection;
  onSectionClick: (k: PreviewSection) => void;
};

export function ResumePreview({ activeStep, onSectionClick }: Props) {
  const { basics, education, goals } = useProfile();
  const refs = useRef<Record<string, HTMLElement | null>>({});

  // Map combined linksGoals to nearest preview anchor
  const focus = activeStep === "linksGoals" ? "links" : activeStep;

  useEffect(() => {
    const el = refs.current[focus];
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [focus]);

  const isActive = (k: string) =>
    k === focus || (activeStep === "linksGoals" && (k === "links" || k === "goals"));

  const monogram =
    (basics.fullName?.trim().split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase()) || "YN";

  return (
    <div className="relative">
      {/* ambient glow behind paper */}
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-6 rounded-[2.5rem] opacity-50 blur-3xl"
        style={{ background: "var(--gradient-primary)" }}
      />

      <div
        className={cn(
          "group relative flex aspect-[1/1.32] w-full flex-col overflow-hidden rounded-sm border border-zinc-200/60",
          "bg-[oklch(0.99_0.005_85)]",
          "shadow-[0_40px_80px_-30px_rgba(40,20,80,0.35),0_2px_8px_rgba(0,0,0,0.04)]",
        )}
      >
        {/* dot watermark */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              "radial-gradient(color-mix(in oklch, var(--accent-purple) 60%, black) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />

        {/* folio mark */}
        <div className="pointer-events-none absolute right-8 top-8 select-none text-[10px] font-medium uppercase tracking-[0.3em] text-[var(--accent-purple)]/40">
          Folio — 01
        </div>

        {/* scroll viewport */}
        <div className="relative flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:w-0">
          <div className="space-y-14 p-10 md:p-14">
            {/* BASICS */}
            <Section
              id="basics"
              active={isActive("basics")}
              onClick={() => onSectionClick("basics")}
              innerRef={(el) => (refs.current.basics = el)}
              hasRail={false}
            >
              <div className="flex flex-col items-start gap-8 md:flex-row md:gap-10">
                {/* monogram */}
                <div className="relative">
                  <div
                    className="grid h-28 w-28 place-items-center overflow-hidden rounded-full border border-[var(--accent-purple)]/25 bg-white p-1 shadow-sm"
                    style={
                      basics.photoUrl
                        ? {
                            backgroundImage: `url(${basics.photoUrl})`,
                            backgroundSize: "cover",
                            backgroundPosition: "center",
                          }
                        : undefined
                    }
                  >
                    {!basics.photoUrl && (
                      <div className="grid h-full w-full place-items-center rounded-full bg-[var(--accent-purple-soft)]/60">
                        <span className="font-serif text-2xl italic text-[var(--accent-purple)]/80">
                          {monogram}
                        </span>
                      </div>
                    )}
                  </div>
                  <div
                    className={cn(
                      "absolute -bottom-1.5 -right-1.5 grid h-7 w-7 place-items-center rounded-full border-4 border-[oklch(0.99_0.005_85)]",
                      basics.fullName ? "bg-[var(--accent-green)]" : "bg-[var(--accent-purple)]",
                    )}
                  >
                    <span className="h-1 w-1 animate-pulse rounded-full bg-white" />
                  </div>
                </div>

                <div className="flex-1 space-y-4">
                  <div>
                    <h1 className="font-serif text-[3rem] font-bold leading-[0.95] tracking-tight text-foreground md:text-[3.5rem]">
                      {basics.fullName?.trim() ? (
                        <span className="animate-fade-in">{basics.fullName}</span>
                      ) : (
                        <span className="text-foreground/30">Your Name</span>
                      )}
                    </h1>
                    <p className="mt-2 text-xs font-semibold uppercase tracking-[0.22em] text-[var(--accent-purple)]">
                      {[
                        basics.program || "Program",
                        basics.graduation ? `Class of ${basics.graduation}` : "Graduating Year",
                      ].join(" • ")}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-x-8 gap-y-2 text-[13px] font-light text-foreground/65 md:grid-cols-2">
                    <ContactLine value={basics.email} fallback="your.email@university.edu" />
                    <ContactLine value={basics.phone} fallback="+91 00000 00000" />
                    <ContactLine
                      value={[basics.city, basics.country].filter(Boolean).join(", ")}
                      fallback="City, Country"
                    />
                    <ContactLine value={basics.university} fallback="University Name" />
                  </div>
                </div>
              </div>
            </Section>

            {/* OBJECTIVE */}
            <Section
              id="objective"
              active={isActive("goals")}
              onClick={() => onSectionClick("linksGoals")}
              innerRef={(el) => (refs.current.objective = el)}
              rail="Objective"
            >
              <p className="font-serif text-lg italic leading-relaxed text-foreground/85 md:text-xl">
                {composeObjective(basics.fullName, goals.targetRole, goals.industries, goals.oneYearGoal) || (
                  <span className="text-foreground/40">
                    Your career objective will appear here as a polished, recruiter-ready
                    statement once you fill in your goals.
                  </span>
                )}
              </p>
            </Section>

            {/* EDUCATION */}
            <Section
              id="education"
              active={isActive("education")}
              onClick={() => onSectionClick("education")}
              innerRef={(el) => (refs.current.education = el)}
              rail="Education"
            >
              <div className="relative space-y-6 border-l border-zinc-200 pl-8">
                <div className="absolute -left-[5px] top-1.5 h-[9px] w-[9px] rounded-full bg-[var(--accent-purple)]/40" />
                <div>
                  <div className="flex items-baseline justify-between gap-4">
                    <h3 className="font-serif text-xl font-bold text-foreground">
                      {basics.university || (
                        <span className="text-foreground/30">University Name</span>
                      )}
                    </h3>
                    <span className="text-[11px] font-medium uppercase tracking-widest text-foreground/40">
                      {basics.graduation ? `Expected ${basics.graduation}` : "Expected 20XX"}
                    </span>
                  </div>
                  <p className="mt-1 font-medium text-foreground/70">
                    {basics.program || (
                      <span className="text-foreground/30">Program / Major</span>
                    )}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2 font-mono text-xs text-[var(--accent-purple)]">
                    <Stat label="CGPA" value={education.cgpa ? `${education.cgpa}/${education.cgpaScale}` : "—"} />
                    <Stat label="10th" value={education.tenth || "—"} />
                    <Stat label="12th" value={education.twelfth || "—"} />
                  </div>
                  {education.courses.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {education.courses.map((c, i) => (
                        <span
                          key={c}
                          className="animate-fade-in rounded-full border border-[var(--accent-purple)]/15 bg-[var(--accent-purple-soft)]/60 px-2 py-0.5 text-[10px] font-medium text-[var(--accent-purple)]"
                          style={{ animationDelay: `${i * 40}ms` }}
                        >
                          {c}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </Section>

            {/* PROJECTS */}
            <Section
              id="projects"
              active={isActive("projects")}
              onClick={() => onSectionClick("projects")}
              innerRef={(el) => (refs.current.projects = el)}
              rail="Work"
            >
              {education.projects.length === 0 ? (
                <EmptyTile text="Add a project to showcase what you've built." />
              ) : (
                <ul className="space-y-5">
                  {education.projects.map((p, i) => (
                    <li
                      key={i}
                      className="animate-fade-in relative border-l border-zinc-200 pl-6"
                      style={{ animationDelay: `${i * 60}ms` }}
                    >
                      <span className="absolute -left-[5px] top-1.5 h-[9px] w-[9px] rounded-full bg-[var(--accent-purple)]/40" />
                      <div className="flex items-baseline justify-between gap-4">
                        <h4 className="font-serif text-base font-bold text-foreground">
                          {p.title || "Untitled project"}
                        </h4>
                        {p.link && (
                          <span className="truncate text-[10px] font-mono text-[var(--accent-purple)]">
                            {p.link}
                          </span>
                        )}
                      </div>
                      {p.description && (
                        <p className="mt-1 text-sm leading-relaxed text-foreground/65">
                          {p.description}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Section>

            {/* CERTIFICATIONS */}
            <Section
              id="certifications"
              active={isActive("projects")}
              onClick={() => onSectionClick("projects")}
              innerRef={(el) => (refs.current.certifications = el)}
              rail="Awards"
            >
              {education.certifications.length === 0 ? (
                <p className="text-[13px] italic text-foreground/40">
                  Certifications you've earned will appear here.
                </p>
              ) : (
                <ul className="space-y-2">
                  {education.certifications.map((c, i) => (
                    <li
                      key={i}
                      className="animate-fade-in flex items-baseline justify-between gap-4"
                      style={{ animationDelay: `${i * 50}ms` }}
                    >
                      <span className="text-sm text-foreground">
                        <span className="font-medium">{c.name || "Certification"}</span>
                        {c.issuer && (
                          <span className="text-foreground/55"> · {c.issuer}</span>
                        )}
                      </span>
                      {c.year && (
                        <span className="font-mono text-[11px] text-foreground/40">
                          {c.year}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Section>

            {/* LINKS */}
            <Section
              id="links"
              active={isActive("links")}
              onClick={() => onSectionClick("linksGoals")}
              innerRef={(el) => (refs.current.links = el)}
              rail="Network"
            >
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <LinkCard
                  icon={Linkedin}
                  iconBg="bg-[var(--accent-purple-soft)]"
                  iconFg="text-[var(--accent-purple)]"
                  value={education.linkedin}
                  fallback="linkedin.com/in/…"
                />
                <LinkCard
                  icon={Github}
                  iconBg="bg-zinc-100"
                  iconFg="text-zinc-700"
                  value={education.github}
                  fallback="github.com/…"
                />
                <LinkCard
                  icon={Globe}
                  iconBg="bg-[var(--accent-purple-soft)]"
                  iconFg="text-[var(--accent-purple)]"
                  value={education.portfolio}
                  fallback="your-portfolio.com"
                />
              </div>

              {(goals.dreamCompanies.length > 0 || goals.skillsToBuild.length > 0) && (
                <div className="mt-8 space-y-4">
                  {goals.dreamCompanies.length > 0 && (
                    <div>
                      <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-[var(--accent-purple)]/70">
                        Dream Companies
                      </div>
                      <p className="font-serif text-base text-foreground/85">
                        {goals.dreamCompanies.join("  ·  ")}
                      </p>
                    </div>
                  )}
                  {goals.skillsToBuild.length > 0 && (
                    <div>
                      <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-[var(--accent-purple)]/70">
                        Skills to Build
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {goals.skillsToBuild.map((s, i) => (
                          <span
                            key={s}
                            className="animate-fade-in rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[11px] text-foreground"
                            style={{ animationDelay: `${i * 40}ms` }}
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </Section>
          </div>

          {/* fade footer */}
          <div
            aria-hidden
            className="pointer-events-none sticky bottom-0 h-20 bg-gradient-to-t from-[oklch(0.99_0.005_85)] to-transparent"
          />
        </div>
      </div>
    </div>
  );
}

function Section({
  id,
  active,
  onClick,
  innerRef,
  rail,
  hasRail = true,
  children,
}: {
  id: string;
  active: boolean;
  onClick: () => void;
  innerRef: (el: HTMLElement | null) => void;
  rail?: string;
  hasRail?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      ref={innerRef}
      onClick={onClick}
      className={cn(
        "group/sec relative cursor-pointer transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
        active
          ? "opacity-100 grayscale-0 blur-0"
          : "opacity-40 grayscale blur-[0.5px] hover:opacity-100 hover:grayscale-0 hover:blur-0",
      )}
    >
      {/* active rail bar */}
      <span
        aria-hidden
        className={cn(
          "absolute -left-10 top-0 bottom-0 w-1 origin-top rounded-r-md transition-all duration-500",
          active
            ? "bg-[var(--accent-purple)] opacity-100 shadow-[0_0_18px_color-mix(in_oklch,var(--accent-purple)_50%,transparent)]"
            : "bg-transparent opacity-0",
        )}
      />

      <div className="flex gap-6 md:gap-8">
        {hasRail && (
          <div className="w-12 shrink-0 md:w-24">
            {rail && (
              <h2
                className="border-l border-[var(--accent-purple)]/15 py-2 pl-3 text-[10px] font-bold uppercase tracking-[0.3em] text-[var(--accent-purple)]/70 md:pl-4"
                style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
              >
                {rail}
              </h2>
            )}
          </div>
        )}
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </section>
  );
}

function ContactLine({ value, fallback }: { value: string; fallback: string }) {
  const filled = !!value?.trim();
  return (
    <div className="flex items-center gap-2">
      <span className="h-px w-4 bg-[var(--accent-purple)]/30" />
      {filled ? (
        <span className="animate-fade-in truncate text-foreground">{value}</span>
      ) : (
        <span className="truncate text-foreground/35">{fallback}</span>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <span className="rounded border border-[var(--accent-purple)]/15 bg-[var(--accent-purple-soft)]/40 px-2 py-0.5">
      {label}: {value}
    </span>
  );
}

function LinkCard({
  icon: Icon,
  iconBg,
  iconFg,
  value,
  fallback,
}: {
  icon: React.ComponentType<{ className?: string }>;
  iconBg: string;
  iconFg: string;
  value: string;
  fallback: string;
}) {
  const filled = !!value?.trim();
  return (
    <div className="group/link flex items-center gap-3 rounded border border-[var(--accent-purple)]/10 bg-white p-3 shadow-[2px_2px_0_color-mix(in_oklch,var(--accent-purple)_8%,transparent)] transition-transform duration-300 hover:-translate-y-0.5">
      <div className={cn("grid h-8 w-8 place-items-center rounded", iconBg, iconFg)}>
        <Icon className="h-4 w-4" />
      </div>
      <span
        className={cn(
          "truncate font-mono text-xs",
          filled ? "text-foreground/70" : "text-foreground/35",
        )}
      >
        {filled ? value : fallback}
      </span>
    </div>
  );
}

function EmptyTile({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-zinc-200 p-6 text-center text-sm text-foreground/40">
      <Plus className="h-6 w-6 opacity-30" />
      {text}
    </div>
  );
}

function composeObjective(
  name: string,
  role: string,
  industries: string[],
  oneYear: string,
): string {
  const parts: string[] = [];
  const subject = name?.trim() ? name.trim().split(" ")[0] : "";
  if (role) {
    parts.push(
      subject
        ? `${subject} — aspiring ${role.toLowerCase()}`
        : `Aspiring ${role.toLowerCase()}`,
    );
  }
  if (industries.length > 0) {
    parts.push(`focused on ${industries.join(", ")}`);
  }
  if (oneYear) {
    parts.push(`with a near-term ambition to ${oneYear.toLowerCase()}`);
  }
  if (parts.length === 0) return "";
  return parts.join(", ") + ".";
}
