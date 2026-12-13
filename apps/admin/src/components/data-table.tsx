// Lists (docs/06 §5.3 DataTable and FilterBar; ADM-G-03). A plain <table> with a caption, `scope` headers and
// sortable columns (`aria-sort` on the header, a button inside it); below `md` the same rows render as cards that
// keep every label. Paging is keyset ("Previous" / "Next" from a cursor; no page numbers, no total count). Filters
// are chips that toggle (aria-pressed) and live in the URL, so a filtered list can be bookmarked and shared.
// FX-3 (A3 1): a table wider than its box scrolls sideways inside it and is then a keyboard stop named by its caption.
import { type ReactNode, useId, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  ChevronLeft,
  ChevronRight,
  Filter,
  Search,
  X,
} from "./icons.tsx";
import { useScrollRegion } from "./scroll-region.ts";

export type SortDir = "asc" | "desc";
export type Sort = { key: string; dir: SortDir };

export type Column<T> = {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  sortable?: boolean | undefined;
  align?: "end" | undefined;
  /** In the card layout (below md): the card's title, or hidden (shown elsewhere in the card). Default: a fact. */
  card?: "title" | "hidden" | undefined;
  width?: string | undefined;
};

export function DataTable<T>(props: {
  caption: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  sort?: Sort | undefined;
  onSort?: ((key: string) => void) | undefined;
  loading?: boolean | undefined;
  skeletonRows?: number | undefined;
  /** Shown instead of the table when there are no rows (and not loading). */
  empty?: ReactNode | undefined;
  actions?: ((row: T) => ReactNode) | undefined;
  /** A short line under each card title (e.g. the email under a name). */
  cardSub?: ((row: T) => ReactNode) | undefined;
  /**
   * M7.3: the rows that close the list (a period's totals), in the table's foot and as the last cards; drawn as a ledger's total (a rule above, a double rule
   * below). Not shown while loading or when the list is empty.
   */
  totals?: T[] | undefined;
}) {
  const { columns, rows, loading } = props;
  const [scrollRef, region] = useScrollRegion<HTMLDivElement>(props.caption);
  // The empty state sits where the table would, with the table's spacing (never touching the filters above it).
  if (!loading && rows.length === 0 && props.empty)
    return <div className="dtable dtable--empty">{props.empty}</div>;
  const n = props.skeletonRows ?? 5;
  const title = columns.find((c) => c.card === "title") ?? columns[0];
  const facts = columns.filter((c) => c !== title && c.card !== "hidden");
  const totals = !loading && rows.length > 0 ? (props.totals ?? []) : [];

  return (
    <div className="dtable" aria-busy={loading || undefined} ref={scrollRef} {...region}>
      {loading && (
        <p className="visually-hidden" role="status">
          Loading {props.caption.toLowerCase()}
        </p>
      )}
      <table className="dtable__table">
        <caption className="visually-hidden">{props.caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => {
              const sorted = props.sort?.key === c.key ? props.sort.dir : null;
              return (
                <th
                  key={c.key}
                  scope="col"
                  className={c.align === "end" ? "num" : undefined}
                  style={c.width ? { width: c.width } : undefined}
                  aria-sort={
                    c.sortable
                      ? sorted === "asc"
                        ? "ascending"
                        : sorted === "desc"
                          ? "descending"
                          : "none"
                      : undefined
                  }
                >
                  {c.sortable && props.onSort ? (
                    <button type="button" className="dtable__sort" onClick={() => props.onSort?.(c.key)}>
                      {c.header}
                      {sorted === "asc" ? (
                        <ArrowUp size={16} />
                      ) : sorted === "desc" ? (
                        <ArrowDown size={16} />
                      ) : (
                        <span className="dtable__sort-idle">
                          <ArrowUpDown size={16} />
                        </span>
                      )}
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              );
            })}
            {props.actions && (
              <th scope="col" className="dtable__actions-h">
                <span className="visually-hidden">Actions</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: n }, (_, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: placeholders
                // biome-ignore lint/a11y/noAriaHiddenOnFocusable: placeholder rows hold nothing focusable or readable
                <tr key={i} aria-hidden="true" className="dtable__skeleton">
                  {columns.map((c, j) => (
                    <td key={c.key}>
                      <span className="skeleton" style={{ width: `${[62, 38, 46, 54][(i + j) % 4]}%` }} />
                    </td>
                  ))}
                  {props.actions && <td />}
                </tr>
              ))
            : rows.map((r) => (
                <tr key={props.rowKey(r)}>
                  {columns.map((c, j) =>
                    j === 0 ? (
                      <th key={c.key} scope="row" className={c.align === "end" ? "num" : undefined}>
                        {c.cell(r)}
                      </th>
                    ) : (
                      <td key={c.key} className={c.align === "end" ? "num" : undefined}>
                        {c.cell(r)}
                      </td>
                    ),
                  )}
                  {props.actions && <td className="dtable__actions">{props.actions(r)}</td>}
                </tr>
              ))}
        </tbody>
        {totals.length > 0 && (
          <tfoot>
            {totals.map((r) => (
              <tr key={props.rowKey(r)} className="dtable__total">
                {columns.map((c, j) =>
                  j === 0 ? (
                    <th key={c.key} scope="row" className={c.align === "end" ? "num" : undefined}>
                      {c.cell(r)}
                    </th>
                  ) : (
                    <td key={c.key} className={c.align === "end" ? "num" : undefined}>
                      {c.cell(r)}
                    </td>
                  ),
                )}
                {props.actions && <td />}
              </tr>
            ))}
          </tfoot>
        )}
      </table>

      {/* Below md: the same rows as cards, every value with its label. */}
      <ul className="dcards" aria-label={props.caption}>
        {loading
          ? Array.from({ length: Math.min(n, 3) }, (_, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: placeholders
              <li key={i} className="dcard" aria-hidden="true">
                <span className="skeleton" style={{ width: "55%" }} />
                <span className="skeleton" style={{ width: "80%" }} />
                <span className="skeleton" style={{ width: "40%" }} />
              </li>
            ))
          : [...rows, ...totals].map((r, i) => (
              <li key={props.rowKey(r)} className={i >= rows.length ? "dcard dcard--total" : "dcard"}>
                <div className="dcard__head">
                  <div className="dcard__title">
                    {title?.cell(r)}
                    {props.cardSub && <div className="dcard__sub">{props.cardSub(r)}</div>}
                  </div>
                  {props.actions && i < rows.length && (
                    <div className="dcard__actions">{props.actions(r)}</div>
                  )}
                </div>
                <dl className="dcard__facts">
                  {facts.map((c) => (
                    <div key={c.key}>
                      <dt>{c.header}</dt>
                      <dd>{c.cell(r)}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
      </ul>
    </div>
  );
}

/** Keyset paging: where you are, Previous / Next, and the page size (25 or 50, ADM-G-03). */
export function Pager(props: {
  from: number;
  to: number;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  pageSize: number;
  onPageSize: (n: number) => void;
  noun: string;
}) {
  // admin-10 C14: ids of its own (two lists on one page never share one)
  const sizeId = useId();
  return (
    <nav className="pager" aria-label="Pages">
      <p className="pager__where">
        {props.to === 0
          ? `No ${props.noun}`
          : `${props.noun[0]?.toUpperCase()}${props.noun.slice(1)} ${props.from}–${props.to}`}
      </p>
      <div className="pager__size">
        <label htmlFor={sizeId}>Rows per page</label>
        <select id={sizeId} value={props.pageSize} onChange={(e) => props.onPageSize(Number(e.target.value))}>
          <option value={25}>25</option>
          <option value={50}>50</option>
        </select>
      </div>
      <div className="pager__buttons">
        <button type="button" className="btn btn--secondary" disabled={!props.hasPrev} onClick={props.onPrev}>
          <ChevronLeft size={20} />
          Previous
        </button>
        <button type="button" className="btn btn--secondary" disabled={!props.hasNext} onClick={props.onNext}>
          Next
          <ChevronRight size={20} />
        </button>
      </div>
    </nav>
  );
}

export type ChipGroup = {
  key: string;
  label: string;
  options: { value: string; label: string }[];
  selected: string[];
};

/** Search plus chip groups. Every chip is a toggle button; "Clear filters" appears when anything is set. A list the API can't
 * search (care plans) leaves `searchLabel` out and gets the chips alone. */
export function FilterBar(props: {
  searchLabel?: string | undefined;
  query?: string | undefined;
  onQuery?: ((q: string) => void) | undefined;
  groups: ChipGroup[];
  onToggle: (group: string, value: string) => void;
  onClear: () => void;
  /** "4 users match", read out politely when it changes. */
  result: string;
  /** A modifier for a screen's own layout of the bar (e.g. "filters--leads"). */
  className?: string | undefined;
  /** Filters that aren't chips (a select with many options), drawn after the chip groups and folded with them on phones. */
  extra?: ReactNode | undefined;
  /** How many of the `extra` filters are set (for "Clear filters" and the phone button's count). */
  extraOn?: number | undefined;
  /** admin-10 R11: the filters are the screen's own defaults (Approvals opens on "Pending"), so "Clear filters" has nothing of the person's to clear. */
  atDefault?: boolean | undefined;
}) {
  const extraOn = props.extraOn ?? 0;
  const query = props.query ?? "";
  const active = query !== "" || props.groups.some((g) => g.selected.length > 0) || extraOn > 0;
  const on = props.groups.reduce((n, g) => n + g.selected.length, 0) + extraOn;
  const [open, setOpen] = useState(false);
  // admin-10 C14: every id from useId; C15: the toggle controls the chip groups it shows and hides, not the section around itself
  const baseId = useId();
  const groupId = (key: string) => `${baseId}-chips-${key}`;
  // M6–M7 audit AU17 (B2 6): one chip group and nothing else (no search, no extra field) lays out in one column, so its chips run the panel's width
  // instead of wrapping inside the first column of the search-and-groups grid.
  const single = !props.searchLabel && props.groups.length === 1 && props.extra === undefined;
  const classes = ["filters", single ? "filters--single" : "", props.className ?? ""]
    .filter(Boolean)
    .join(" ");
  return (
    <section className={classes} aria-label="Filters" data-open={open || undefined}>
      {props.searchLabel && (
        <div className="filters__search">
          <label htmlFor={`${baseId}-q`}>{props.searchLabel}</label>
          <div className="field-icon">
            <Search size={20} />
            <input
              id={`${baseId}-q`}
              type="search"
              value={query}
              onChange={(e) => props.onQuery?.(e.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
          </div>
        </div>
      )}
      <button
        type="button"
        className="btn btn--secondary filters__toggle"
        aria-expanded={open}
        aria-controls={props.groups.map((g) => groupId(g.key)).join(" ") || undefined}
        onClick={() => setOpen((o) => !o)}
      >
        <Filter size={20} />
        {on ? `Filters (${on} on)` : "Filters"}
      </button>
      {props.groups.map((g) => (
        // biome-ignore lint/a11y/useSemanticElements: a set of toggle buttons, not form controls in a fieldset
        <div
          key={g.key}
          id={groupId(g.key)}
          className="chips"
          role="group"
          aria-labelledby={`${groupId(g.key)}-label`}
        >
          <span className="chips__label" id={`${groupId(g.key)}-label`}>
            {g.label}
          </span>
          <div className="chips__row">
            {g.options.map((o) => {
              const on = g.selected.includes(o.value);
              return (
                <button
                  key={o.value}
                  type="button"
                  className="chip"
                  aria-pressed={on}
                  onClick={() => props.onToggle(g.key, o.value)}
                >
                  {on && <Check size={16} />}
                  {o.label}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {props.extra}
      <div className="filters__foot">
        <p className="filters__result" role="status">
          {props.result}
        </p>
        {active && !props.atDefault && (
          <button type="button" className="btn btn--text" onClick={props.onClear}>
            <X size={16} />
            Clear filters
          </button>
        )}
      </div>
    </section>
  );
}
