/** How often the counter shows a new reading, in ms. */
const PERIOD_MS = 1000;

/** What the counter shows for a second of frames: how many came, and the
 * longest gap between two of them (a hitch the average hides). */
export function fpsReading(frames: number, elapsedMs: number, longestGapMs: number) {
  const fps = elapsedMs > 0 ? Math.round((frames * 1000) / elapsedMs) : 0;
  return `${fps} FPS · ${Math.round(longestGapMs)} ms`;
}

/** The Display FPS setting's counter, at the screen's top right: frames a
 * second, refreshed once a second, and the longest frame in that second.
 * The frame loop calls `frame` once a display frame; the counter's element
 * is made the first time it shows and hidden while the setting is off. */
export class FpsMeter {
  private element: HTMLElement | null = null;
  private start = 0;
  private last = 0;
  private frames = 0;
  private longest = 0;

  frame(time: number, shown: boolean) {
    if (!shown) {
      if (this.element) this.element.hidden = true;
      this.start = 0;
      return;
    }
    if (!this.start || time - this.last > 4 * PERIOD_MS) {
      // Just turned on, or back from a hidden page: count afresh.
      this.start = this.last = time;
      this.frames = this.longest = 0;
      this.show("… FPS");
      return;
    }
    this.frames++;
    this.longest = Math.max(this.longest, time - this.last);
    this.last = time;
    if (time - this.start < PERIOD_MS) return;
    this.show(fpsReading(this.frames, time - this.start, this.longest));
    this.start = time;
    this.frames = this.longest = 0;
  }

  private show(text: string) {
    if (typeof document === "undefined") return;
    if (!this.element) {
      this.element = document.createElement("div");
      this.element.id = "fps-meter";
      this.element.setAttribute("aria-hidden", "true");
      document.body.append(this.element);
    }
    this.element.hidden = false;
    this.element.textContent = text;
  }
}
