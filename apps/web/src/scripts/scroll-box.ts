// The legal pages' table boxes (.prose-table: LegalBlocks, ChangeLog) are a keyboard stop only while they scroll
// (site-10 review finding 5; WCAG 2.1.1 and axe's scrollable-region-focusable). The HTML ships `tabindex="0"`, right
// without JavaScript, where a wide table may scroll; here a box that fits (every stacked table below 48rem, and a wide
// screen's tables) loses it, so Tab never stops on an empty box. Re-checked whenever the box or its table resizes
// (a turned phone, the web font arriving). A focused box keeps its stop until focus leaves.

const boxes = [...document.querySelectorAll<HTMLElement>(".prose-table")];

function sync(box: HTMLElement) {
  if (box.scrollWidth > box.clientWidth) box.tabIndex = 0;
  else if (document.activeElement !== box) box.removeAttribute("tabindex");
}

if (boxes.length > 0 && "ResizeObserver" in window) {
  const observer = new ResizeObserver((entries) => {
    for (const e of entries) {
      const box = (e.target as HTMLElement).closest<HTMLElement>(".prose-table");
      if (box) sync(box);
    }
  });
  for (const box of boxes) {
    observer.observe(box);
    if (box.firstElementChild) observer.observe(box.firstElementChild);
    box.addEventListener("focusout", () => sync(box));
  }
}

// A module (not a global script), so `sync` can't collide with another script's top-level names.
export {};
