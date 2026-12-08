import { useCallback, useEffect, useState } from "react";

/** Position of a highlighted run, in percentages of the page box. */
export type HighlightRect = {
  page: number;
  x: number;
  y: number;
  w: number;
  h: number;
};

export type Highlight = {
  id: string;
  text: string;
  /** Optional anchor info: page for documents, seconds for video. */
  page?: number;
  t?: number;
  /** Painted back onto the rendered page when present. */
  rects?: HighlightRect[];
  createdAt: number;
};

const keyFor = (materialId: string) => `study:highlights:${materialId}`;

function read(materialId: string): Highlight[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(keyFor(materialId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Highlight[]) : [];
  } catch {
    return [];
  }
}

const SYNC_EVENT = "study:highlights:changed";

function write(materialId: string, list: Highlight[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(keyFor(materialId), JSON.stringify(list));
  } catch {
    /* noop */
  }
  // Keep every mounted copy of the list (e.g. the focus-mode Notes button)
  // in sync with the one that just changed.
  queueMicrotask(() =>
    window.dispatchEvent(new CustomEvent(SYNC_EVENT, { detail: materialId })),
  );
}

export function useHighlights(materialId: string) {
  const [items, setItems] = useState<Highlight[]>([]);

  useEffect(() => {
    setItems(read(materialId));
    const onSync = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      if (id && id !== materialId) return;
      setItems(read(materialId));
    };
    window.addEventListener(SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [materialId]);

  const add = useCallback(
    (h: Omit<Highlight, "id" | "createdAt">) => {
      setItems((prev) => {
        const next = [
          ...prev,
          { ...h, id: `h-${Date.now()}-${prev.length}`, createdAt: Date.now() },
        ];
        write(materialId, next);
        return next;
      });
    },
    [materialId],
  );

  const remove = useCallback(
    (id: string) => {
      setItems((prev) => {
        const next = prev.filter((h) => h.id !== id);
        write(materialId, next);
        return next;
      });
    },
    [materialId],
  );

  const clear = useCallback(() => {
    setItems([]);
    write(materialId, []);
  }, [materialId]);

  return { items, add, remove, clear };
}
