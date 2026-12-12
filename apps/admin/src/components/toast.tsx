// Toasts (docs/06 §5.3): success in a polite `status` region, errors in an `alert` region. Both regions are always
// in the page, so a new message is announced. A toast stays at least 6 s (errors 10 s), pauses while the pointer or
// focus is on it, and has a close button. A toast is never the only place an error appears: the screen that failed
// shows it too.
// admin-10 L10, M9 (WCAG 2.4.11): the stack never sits over the control that has the focus. It stays at the bottom edge unless the focused
// control is under it there; then it moves to the top edge, under the top bar (`data-edge="top"`), and back once the focus moves on.
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Alert, CheckCircle, Info, X } from "./icons.tsx";

type Tone = "success" | "error" | "info";
type Item = { id: number; tone: Tone; text: ReactNode };
type Push = (tone: Tone, text: ReactNode) => void;

const Ctx = createContext<Push | null>(null);

export function useToast(): Push {
  const push = useContext(Ctx);
  if (!push) throw new Error("useToast outside ToastProvider");
  return push;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const next = useRef(1);
  const push = useCallback<Push>((tone, text) => {
    const id = next.current++;
    setItems((list) => [...list.slice(-3), { id, tone, text }]);
  }, []);
  const remove = useCallback((id: number) => setItems((list) => list.filter((t) => t.id !== id)), []);
  const stack = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState<"bottom" | "top">("bottom");
  const place = useCallback(() => {
    const box = stack.current;
    const focused = document.activeElement;
    if (!box || box.childElementCount === 0) return;
    const h = box.getBoundingClientRect().height;
    if (h === 0 || !(focused instanceof HTMLElement) || focused === document.body || box.contains(focused)) {
      setEdge("bottom");
      return;
    }
    const f = focused.getBoundingClientRect();
    const gap = 16;
    const bottomTop = innerHeight - gap - h;
    const topBar = document.querySelector(".topbar")?.getBoundingClientRect().bottom ?? 0;
    const topBottom = topBar + gap / 2 + h;
    const underBottom = f.bottom > bottomTop && f.top < innerHeight;
    const underTop = f.top < topBottom && f.bottom > topBar;
    setEdge(underBottom && !underTop ? "top" : "bottom");
  }, []);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `items` is the trigger: a new toast is placed against the focus as it shows
  useLayoutEffect(() => {
    place();
  }, [items, place]);
  useEffect(() => {
    const later = () => requestAnimationFrame(place);
    document.addEventListener("focusin", later);
    addEventListener("scroll", later, { passive: true });
    addEventListener("resize", later);
    return () => {
      document.removeEventListener("focusin", later);
      removeEventListener("scroll", later);
      removeEventListener("resize", later);
    };
  }, [place]);

  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="toasts" ref={stack} data-edge={edge === "top" ? "top" : undefined}>
        <div role="status" className="toasts__region">
          {items
            .filter((t) => t.tone !== "error")
            .map((t) => (
              <ToastItem key={t.id} item={t} onDone={remove} />
            ))}
        </div>
        <div role="alert" className="toasts__region">
          {items
            .filter((t) => t.tone === "error")
            .map((t) => (
              <ToastItem key={t.id} item={t} onDone={remove} />
            ))}
        </div>
      </div>
    </Ctx.Provider>
  );
}

function ToastItem({ item, onDone }: { item: Item; onDone: (id: number) => void }) {
  const [paused, setPaused] = useState(false);
  const left = useRef(item.tone === "error" ? 10_000 : 6_000);
  useEffect(() => {
    if (paused) return;
    const started = Date.now();
    const t = setTimeout(() => onDone(item.id), left.current);
    return () => {
      clearTimeout(t);
      left.current = Math.max(1_500, left.current - (Date.now() - started));
    };
  }, [paused, item.id, onDone]);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: pausing on hover/focus is a courtesy, not a control
    <div
      className={`toast toast--${item.tone}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span className="toast__icon">
        {item.tone === "success" ? <CheckCircle /> : item.tone === "info" ? <Info /> : <Alert />}
      </span>
      <div className="toast__text">{item.text}</div>
      <button
        type="button"
        className="icon-btn toast__close"
        aria-label="Dismiss"
        onClick={() => onDone(item.id)}
      >
        <X size={16} />
      </button>
    </div>
  );
}
