// Global search (ADM-G-05): the WAI-ARIA combobox with a grouped listbox. Arrow keys move through the results,
// Enter opens one, Escape closes the list (a second Escape clears the field). Ctrl+K (Cmd+K on a Mac) jumps here from
// anywhere (admin-10 C2, WCAG 2.1.4: no one-key shortcut). Below md the field folds into a search button that opens it across the top bar.
import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { RequestError } from "../../api.ts";
import {
  isMacPlatform,
  isSearchShortcut,
  SEARCH_OFFLINE,
  SEARCH_REFUSED,
  searchHint,
  searchKeyLabel,
  searchStatusLine,
} from "../../lib/search-keys.ts";
import { Search, X } from "../icons.tsx";

/** Read once: the shortcut's modifier and its words follow the platform (navigator is the browser's; the tests never render this). */
const MAC =
  typeof navigator !== "undefined" &&
  isMacPlatform(navigator as Navigator & { userAgentData?: { platform?: string } });

export type SearchResult = { id: string; title: string; sub: string; href: string };
export type SearchGroup = { label: string; icon: ReactNode; results: SearchResult[] };

/** How long typing must pause before a search is sent (one request per pause, not per key). */
const DEBOUNCE_MS = 200;

export function GlobalSearch(props: {
  /** Runs the search (the API); throws on failure. Results arrive for the term they were asked for only. */
  search: (q: string) => Promise<SearchGroup[]>;
  placeholder: string;
  /** What the panel says before anything is typed: what can be found. */
  intro: string;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [unfolded, setUnfolded] = useState(false);
  const [found, setFound] = useState<{ term: string; groups: SearchGroup[] } | null>(null);
  // the term whose search failed, and the line for it (C11: the connection, or the server's refusal)
  const [failed, setFailed] = useState<{ term: string; line: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const navigate = useNavigate();
  const { search } = props;

  const term = q.trim();
  useEffect(() => {
    if (term.length < 2) return;
    let live = true;
    const t = setTimeout(() => {
      search(term).then(
        (groups) => {
          if (!live) return;
          setFailed(null);
          setFound({ term, groups });
        },
        (e: unknown) => {
          if (live)
            setFailed({
              term,
              line: e instanceof RequestError && e.code !== "network" ? SEARCH_REFUSED : SEARCH_OFFLINE,
            });
        },
      );
    }, DEBOUNCE_MS);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [term, search]);

  const current = found && found.term === term ? found : null;
  const failure = failed && failed.term === term ? failed.line : null;
  const pending = term.length >= 2 && !current && failure === null;
  const groups = useMemo(
    () => (term.length >= 2 && current ? current.groups.filter((g) => g.results.length) : []),
    [term, current],
  );
  const flat = groups.flatMap((g) => g.results);
  const count = flat.length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isSearchShortcut(e, MAC)) return;
      e.preventDefault();
      setUnfolded(true);
      requestAnimationFrame(() => input.current?.focus());
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // admin-10 L2 (WCAG 2.4.11, 2.4.7): unfolded on a phone, the search covers the top bar's menu button, mark, bell and account; they leave the tab
  // order and the accessibility tree (inert) while it does, so the focus never lands on a control drawn under it. Wider, the field never covers them.
  useEffect(() => {
    const bar = wrap.current?.closest(".topbar");
    if (!unfolded || !bar) return;
    const narrow = matchMedia("(max-width: 47.99rem)");
    const covered = Array.from(bar.children).filter((c) => !c.contains(wrap.current));
    const apply = () => {
      for (const c of covered) (c as HTMLElement).inert = narrow.matches;
    };
    apply();
    narrow.addEventListener("change", apply);
    return () => {
      narrow.removeEventListener("change", apply);
      for (const c of covered) (c as HTMLElement).inert = false;
    };
  }, [unfolded]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  function go(r: SearchResult) {
    setOpen(false);
    setQ("");
    setUnfolded(false);
    navigate(r.href);
  }

  function fold() {
    setOpen(false);
    setUnfolded(false);
    opener.current?.focus();
  }

  return (
    <div className="gsearch" data-unfolded={unfolded || undefined} ref={wrap}>
      <button
        ref={opener}
        type="button"
        className="icon-btn gsearch__open"
        aria-label="Search"
        onClick={() => {
          setUnfolded(true);
          requestAnimationFrame(() => input.current?.focus());
        }}
      >
        <Search />
      </button>
      <div className="gsearch__field">
        <label htmlFor="gsearch-input" className="visually-hidden">
          Search
        </label>
        <Search size={20} />
        <input
          ref={input}
          id="gsearch-input"
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
          aria-describedby="gsearch-hint"
          placeholder={props.placeholder}
          autoComplete="off"
          spellCheck={false}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(-1);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setOpen(true);
              setActive((i) => (count ? (i + 1) % count : -1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((i) => (count ? (i <= 0 ? count - 1 : i - 1) : -1));
            } else if (e.key === "Enter") {
              const r = flat[active] ?? (count === 1 ? flat[0] : undefined);
              if (r) {
                e.preventDefault();
                go(r);
              }
            } else if (e.key === "Escape") {
              if (open && term) setOpen(false);
              else if (q) setQ("");
              else if (unfolded) fold();
            } else if (e.key === "Tab") setOpen(false);
          }}
        />
        <span className="gsearch__key" aria-hidden="true">
          {searchKeyLabel(MAC)}
        </span>
        <button type="button" className="icon-btn gsearch__fold" aria-label="Close search" onClick={fold}>
          <X />
        </button>
        <span id="gsearch-hint" className="visually-hidden">
          {searchHint(MAC)}
        </span>
      </div>
      <div className="gsearch__panel" hidden={!open}>
        <div id={listId} role="listbox" aria-label="Search results" className="gsearch__list">
          {groups.map((g) => {
            const gid = `${listId}-g-${g.label}`;
            return (
              // biome-ignore lint/a11y/useSemanticElements: a group inside a listbox (WAI-ARIA combobox pattern)
              <div key={g.label} role="group" aria-labelledby={gid} className="gsearch__group">
                <div id={gid} role="presentation" className="gsearch__group-label">
                  {g.label}
                </div>
                {g.results.map((r) => {
                  const i = flat.indexOf(r);
                  return (
                    <div
                      key={r.id}
                      id={`${listId}-${i}`}
                      role="option"
                      aria-selected={i === active}
                      className="gsearch__option"
                      tabIndex={-1}
                      onPointerDown={(e) => e.preventDefault()}
                      onClick={() => go(r)}
                      onKeyDown={() => undefined}
                      onMouseMove={() => setActive(i)}
                    >
                      <span className="gsearch__icon">{g.icon}</span>
                      <span className="gsearch__text">
                        <span className="gsearch__title">{r.title}</span>
                        <span className="gsearch__sub">{r.sub}</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
        {term.length < 2 && <p className="gsearch__msg">{props.intro}</p>}
        {pending && <p className="gsearch__msg">Searching…</p>}
        {term.length >= 2 && failure && <p className="gsearch__msg">{failure}</p>}
        {current && count === 0 && <p className="gsearch__msg">Nothing matches “{term}”.</p>}
      </div>
      <p className="visually-hidden" role="status">
        {searchStatusLine({ open, term, pending, failure, count: current ? count : null })}
      </p>
    </div>
  );
}
