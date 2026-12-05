/** The game's own tooltips, in place of the browser's: an element's tip is
 * its `data-tip` text (the interface never sets `title`), or, for elements
 * a rich tip is registered for (`registerTip`), HTML the game builds when
 * the tip opens (a hand card's info, its Tap row coloured). A mouse shows
 * it after resting on the element a moment; a touch or pen shows it on a
 * long press, which then clicks nothing, and it stays a moment after the
 * finger lifts. A press anywhere else, a scroll, or leaving the element
 * puts it away. */

/** How long a mouse rests on an element before its tip shows (ms). */
const HOVER_MS = 500;
/** How long a press is held before it shows the tip instead of clicking (ms). */
export const HOLD_MS = 450;
/** How far a held press may wander before it counts as a drag (px). */
const HOLD_SLOP = 10;
/** How long a tip a long press showed stays once the finger lifts (ms). */
const LINGER_MS = 2500;

/** A rich tip: the HTML for element `el`, or "" for none. */
type RichTip = (el: HTMLElement) => string;
const rich: { selector: string; html: RichTip }[] = [];

/** Elements matching `selector` show the HTML `html` gives as their tip,
 * built each time the tip opens, before any `data-tip` they carry. */
export function registerTip(selector: string, html: RichTip) {
  rich.push({ selector, html });
}

/** The element under `target` that has a tip, and its tip as HTML or text. */
function tipOf(target: EventTarget | null): { el: HTMLElement; html?: string; text?: string } | null {
  if (!(target instanceof Element)) return null;
  for (const { selector, html } of rich) {
    const el = target.closest<HTMLElement>(selector);
    const built = el && html(el);
    if (el && built) return { el, html: built };
  }
  const el = target.closest<HTMLElement>("[data-tip]");
  return el?.dataset.tip ? { el, text: el.dataset.tip } : null;
}

let box: HTMLElement | null = null, shownFor: HTMLElement | null = null, timer = 0, hideTimer = 0;
/** A long press showed a tip: the click its release makes is swallowed. */
let held = false, start: { x: number; y: number } | null = null, touching = false;

function show(tip: NonNullable<ReturnType<typeof tipOf>>) {
  if (!box) {
    box = document.createElement("div");
    box.id = "game-tip";
    box.className = "game-tip";
    box.setAttribute("role", "tooltip");
    document.body.append(box);
  }
  if (tip.html !== undefined) box.innerHTML = tip.html;
  else box.textContent = tip.text ?? "";
  box.hidden = false;
  shownFor = tip.el;
  // Above the element, inside the screen; below it when there is no room above.
  const r = tip.el.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight;
  box.style.left = `${Math.max(6, Math.min(innerWidth - w - 6, r.left + r.width / 2 - w / 2))}px`;
  box.style.top = `${r.top - h - 8 >= 6 ? r.top - h - 8 : Math.min(innerHeight - h - 6, r.bottom + 8)}px`;
}

/** Puts the tip away (and any tip waiting to show). */
export function hideTip() {
  clearTimeout(timer);
  clearTimeout(hideTimer);
  shownFor = null;
  if (box) box.hidden = true;
}

/** Whether a tip is open over `el`. */
export const tipShownFor = (el: Element) => !!box && !box.hidden && shownFor === el;

/** Listens on the whole document, once. */
export function installTips(doc: Document = document) {
  doc.addEventListener("pointerover", (e) => {
    if (e.pointerType !== "mouse") return;
    const tip = tipOf(e.target);
    if (!tip) return;
    if (shownFor === tip.el) return;
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      const now = tipOf(e.target);
      if (now) show(now);
    }, HOVER_MS);
  });
  doc.addEventListener("pointerout", (e) => {
    if (e.pointerType !== "mouse") return;
    const tip = tipOf(e.target);
    if (tip && e.relatedTarget instanceof Node && tip.el.contains(e.relatedTarget)) return;
    hideTip();
  });
  doc.addEventListener("pointerdown", (e) => {
    held = false;
    touching = e.pointerType !== "mouse";
    if (!touching) return hideTip();
    hideTip();
    const tip = tipOf(e.target);
    if (!tip) return;
    start = { x: e.clientX, y: e.clientY };
    timer = window.setTimeout(() => {
      const now = tipOf(e.target);
      if (!now) return;
      held = true;
      show(now);
    }, HOLD_MS);
  }, { capture: true });
  doc.addEventListener("pointermove", (e) => {
    if (!start || e.pointerType === "mouse") return;
    if (Math.abs(e.clientX - start.x) > HOLD_SLOP || Math.abs(e.clientY - start.y) > HOLD_SLOP) {
      start = null;
      if (!held) clearTimeout(timer);
    }
  }, { capture: true });
  for (const type of ["pointerup", "pointercancel"] as const) doc.addEventListener(type, (e) => {
    if (e.pointerType === "mouse") return;
    start = null;
    clearTimeout(timer);
    if (held) hideTimer = window.setTimeout(hideTip, LINGER_MS);
  }, { capture: true });
  // The release of a long press that showed a tip clicks nothing.
  doc.addEventListener("click", (e) => {
    if (!held) return;
    held = false;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, { capture: true });
  // The touch's own menu stays shut while a tip is held open.
  doc.addEventListener("contextmenu", (e) => { if (held || (touching && tipOf(e.target))) e.preventDefault(); });
  doc.addEventListener("scroll", hideTip, { capture: true, passive: true });
}
