import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { academicTerms, currentAcademicTerm, type AcademicTerm } from "./mock-data";

type Ctx = {
  term: AcademicTerm;
  termId: string;
  setTermId: (id: string) => void;
  terms: AcademicTerm[];
  /** A finished semester: its results stay visible but nothing new can be started. */
  isArchived: boolean;
};

const AcademicTermContext = createContext<Ctx | null>(null);

export function AcademicTermProvider({ children }: { children: ReactNode }) {
  const [termId, setTermId] = useState<string>(currentAcademicTerm.id);
  const value = useMemo<Ctx>(() => {
    const term = academicTerms.find((t) => t.id === termId) ?? currentAcademicTerm;
    return {
      term,
      termId: term.id,
      setTermId,
      terms: academicTerms,
      isArchived: term.id !== currentAcademicTerm.id,
    };
  }, [termId]);
  return (
    <AcademicTermContext.Provider value={value}>{children}</AcademicTermContext.Provider>
  );
}

export function useAcademicTerm(): Ctx {
  const ctx = useContext(AcademicTermContext);
  if (!ctx) {
    // Fallback so child components rendered outside provider still work
    return {
      term: currentAcademicTerm,
      termId: currentAcademicTerm.id,
      setTermId: () => {},
      terms: academicTerms,
      isArchived: false,
    };
  }
  return ctx;
}
