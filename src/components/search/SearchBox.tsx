"use client";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

interface Result {
  kind: string;
  id: string;
  title: string;
  snippet: string;
  url: string;
}

/** Global type-ahead search (FR-013), as an ARIA 1.2 combobox. */
export function SearchBox() {
  const router = useRouter();
  const listId = useId();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      abort.current?.abort();
      abort.current = new AbortController();
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(term)}`, {
          signal: abort.current.signal,
        });
        if (res.ok) {
          setResults((await res.json()).results);
          setOpen(true);
          setActive(-1);
        }
      } catch {
        /* aborted or offline */
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [q]);

  const go = (r: Result) => {
    setOpen(false);
    setQ("");
    router.push(r.url);
  };

  return (
    <div className="relative">
      <label htmlFor={`${listId}-input`} className="sr-only">
        Search CyberMap
      </label>
      <input
        id={`${listId}-input`}
        type="search"
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        placeholder="Search topics, resources, tools…"
        className="w-64 rounded border border-white/20 bg-[var(--bg)] px-3 py-1 text-sm"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onFocus={() => results.length && setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            setActive((a) => Math.min(a + 1, results.length - 1));
            setOpen(true);
            e.preventDefault();
          } else if (e.key === "ArrowUp") {
            setActive((a) => Math.max(a - 1, 0));
            e.preventDefault();
          } else if (e.key === "Enter" && active >= 0 && results[active]) {
            go(results[active]);
            e.preventDefault();
          } else if (e.key === "Escape") setOpen(false);
        }}
      />
      {open && q.trim().length >= 2 && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Search results"
          className="absolute right-0 z-40 mt-1 max-h-96 w-96 overflow-auto rounded border border-white/20 bg-[var(--panel)] shadow-lg"
        >
          {results.length === 0 ? (
            <li
              className="px-3 py-2 text-sm text-[var(--muted)]"
              role="option"
              aria-selected={false}
              aria-disabled
            >
              No matches
            </li>
          ) : (
            results.map((r, i) => (
              <li
                key={`${r.kind}-${r.id}`}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                className={`cursor-pointer px-3 py-2 text-sm ${i === active ? "bg-white/10" : ""}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  go(r);
                }}
              >
                <span className="mr-2 rounded bg-white/10 px-1 text-xs uppercase">{r.kind}</span>
                {r.title}
                <span className="block truncate text-xs text-[var(--muted)]">{r.snippet}</span>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
