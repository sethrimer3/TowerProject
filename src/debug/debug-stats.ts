import { SAVE_KEY } from "../config.ts";
import { buildInfo } from "./build-info.ts";
import { DRAWING, canvasesSeen, installCanvasProbe } from "./canvas-probe.ts";

/** How many recent frame times the percentiles are taken over. */
const RECENT = 600;
/** A gap between frames longer than this (ms) is a pause (a hidden page, a
 * modal alert), not a slow frame: it starts the timing afresh. */
const PAUSE_MS = 1000;
/** How often the frames-a-second reading is taken (ms). */
const WINDOW_MS = 1000;
/** How often the overlay redraws (ms). */
const OVERLAY_MS = 500;
/** The errors kept, newest last. */
const ERRORS_KEPT = 20;

/** What debug mode reads, besides the frames, when it shows or exports. */
export type DebugSources = {
  /** The renderer's canvas, view, theme and cache sizes. */
  renderer(): Record<string, unknown>;
  /** The run and page: mode, tab, floor, seed. */
  game(): Record<string, unknown>;
  /** The settings, exported whole. */
  settings(): Record<string, unknown>;
};

/** One count over the frames: the last frame's, the average and the peak. */
type Tallied = { last: number; sum: number; peak: number };

/** The p-th fraction (0..1) of `sorted`, which is sorted ascending. */
export function percentile(sorted: ArrayLike<number>, p: number) {
  if (!sorted.length) return 0;
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1))];
}

const round = (n: number, places = 1) => (Number.isFinite(n) ? Math.round(n * 10 ** places) / 10 ** places : 0);

/** Debug mode (Settings, Dev Mode, Debug mode): times every frame and
 * gathers what each drew, shows the most useful of it in an overlay at the
 * top right, and builds the full report the Export and Copy buttons give.
 * The frame loop calls `frame` once a frame, with that frame's counts. */
export class DebugStats {
  private on = false;
  private since = 0;
  private last = 0;
  private frames = 0;
  private timed = 0;
  private pauses = 0;
  private minGap = Infinity;
  private maxGap = 0;
  private over33 = 0;
  private over100 = 0;
  private recent = new Float64Array(RECENT);
  private recentCount = 0;
  private windowStart = 0;
  private windowFrames = 0;
  private fps = 0;
  private lowFps = Infinity;
  private highFps = 0;
  private counts = new Map<string, Tallied>();
  private counted = 0;
  private longTasks = { count: 0, totalMs: 0, longestMs: 0 };
  private errors: { at: string; message: string }[] = [];
  private element: HTMLElement | null = null;
  private shownAt = 0;
  private observer: PerformanceObserver | null = null;
  private listening = false;
  /** The latest frame's sources, which the export reads. */
  private sources: DebugSources = { renderer: () => ({}), game: () => ({}), settings: () => ({}) };

  /** Whether debug mode is on (counting this frame). */
  get active() {
    return this.on;
  }

  /** Takes a frame at `time` with its `counts`, while `on`; turning off
   * hides the overlay and forgets everything gathered. */
  frame(time: number, on: boolean, counts: Record<string, number>, sources: DebugSources) {
    if (!on) {
      if (this.on) this.stop();
      return;
    }
    if (!this.on) this.start(time);
    this.sources = sources;
    const gap = time - this.last;
    this.last = time;
    if (gap > PAUSE_MS) {
      this.pauses++;
      this.windowStart = time;
      this.windowFrames = 0;
    } else if (gap > 0) {
      this.frames++;
      this.timed += gap;
      this.minGap = Math.min(this.minGap, gap);
      this.maxGap = Math.max(this.maxGap, gap);
      if (gap > 33.4) this.over33++;
      if (gap > 100) this.over100++;
      this.recent[this.recentCount++ % RECENT] = gap;
      this.windowFrames++;
      if (time - this.windowStart >= WINDOW_MS) {
        this.fps = (this.windowFrames * 1000) / (time - this.windowStart);
        this.lowFps = Math.min(this.lowFps, this.fps);
        this.highFps = Math.max(this.highFps, this.fps);
        this.windowStart = time;
        this.windowFrames = 0;
      }
    }
    this.tally(counts);
    if (time - this.shownAt >= OVERLAY_MS) {
      this.shownAt = time;
      this.show(this.overlayText(sources));
    }
  }

  private start(time: number) {
    this.reset();
    this.on = true;
    this.since = this.last = this.windowStart = time;
    installCanvasProbe();
    this.listen();
  }

  private stop() {
    this.on = false;
    if (this.element) this.element.hidden = true;
    this.observer?.disconnect();
    this.observer = null;
    this.reset();
  }

  /** Forgets every frame and count gathered (the Reset button). */
  reset() {
    this.frames = this.timed = this.pauses = this.maxGap = this.over33 = this.over100 = 0;
    this.minGap = Infinity;
    this.recentCount = this.windowFrames = this.fps = this.highFps = this.counted = 0;
    this.lowFps = Infinity;
    this.counts.clear();
    this.longTasks = { count: 0, totalMs: 0, longestMs: 0 };
    this.errors = [];
    if (this.on) this.since = this.windowStart = this.last = typeof performance !== "undefined" ? performance.now() : 0;
  }

  private tally(counts: Record<string, number>) {
    let drawCalls = 0;
    for (const [name, n] of Object.entries(counts)) if (DRAWING.has(name.slice(7))) drawCalls += n;
    const all: Record<string, number> = { ...counts, drawCalls };
    // A count missing this frame was 0 in it.
    for (const [name, t] of this.counts) if (!(name in all)) t.last = 0;
    for (const [name, n] of Object.entries(all)) {
      const t = this.counts.get(name) ?? { last: 0, sum: 0, peak: 0 };
      t.last = n;
      t.sum += n;
      t.peak = Math.max(t.peak, n);
      this.counts.set(name, t);
    }
    this.counted++;
  }

  /** Errors and long tasks, gathered while debug mode is on. */
  private listen() {
    if (typeof window === "undefined") return;
    if (!this.listening) {
      this.listening = true;
      const keep = (message: string) => {
        if (!this.on) return;
        this.errors.push({ at: new Date().toISOString(), message: message.slice(0, 300) });
        if (this.errors.length > ERRORS_KEPT) this.errors.shift();
      };
      window.addEventListener("error", (e) => keep(`${e.message} (${e.filename}:${e.lineno})`));
      window.addEventListener("unhandledrejection", (e) => keep(`Unhandled rejection: ${String(e.reason)}`));
    }
    try {
      if (typeof PerformanceObserver !== "undefined" && PerformanceObserver.supportedEntryTypes?.includes("longtask")) {
        this.observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            this.longTasks.count++;
            this.longTasks.totalMs += entry.duration;
            this.longTasks.longestMs = Math.max(this.longTasks.longestMs, entry.duration);
          }
        });
        this.observer.observe({ type: "longtask" });
      }
    } catch {
      this.observer = null;
    }
  }

  /** The frame times: frames a second (now, average, lowest and highest
   * one-second reading) and the frames' lengths. */
  timing() {
    const n = Math.min(this.recentCount, RECENT), sorted = Array.from(this.recent.subarray(0, n)).sort((a, b) => a - b);
    return {
      fps: {
        current: round(this.fps),
        average: round(this.timed ? (this.frames * 1000) / this.timed : 0),
        lowest: round(this.lowFps === Infinity ? 0 : this.lowFps),
        highest: round(this.highFps),
      },
      frameMs: {
        min: round(this.minGap === Infinity ? 0 : this.minGap, 2),
        average: round(this.frames ? this.timed / this.frames : 0, 2),
        max: round(this.maxGap, 2),
        p50: round(percentile(sorted, 0.5), 2),
        p95: round(percentile(sorted, 0.95), 2),
        p99: round(percentile(sorted, 0.99), 2),
        over33ms: this.over33,
        over100ms: this.over100,
        sampled: n,
      },
    };
  }

  /** Each count: the last frame's, the average a frame and the peak. */
  perFrame() {
    const out: Record<string, { last: number; average: number; peak: number }> = {};
    for (const name of [...this.counts.keys()].sort()) {
      const t = this.counts.get(name)!;
      out[name] = { last: t.last, average: round(this.counted ? t.sum / this.counted : 0, 2), peak: t.peak };
    }
    return out;
  }

  private last1(name: string) {
    return this.counts.get(name)?.last ?? 0;
  }

  private sumOf(prefix: string) {
    let n = 0;
    for (const [name, t] of this.counts) if (name.startsWith(prefix)) n += t.last;
    return n;
  }

  /** The overlay's few lines: build, frame rate, frame times, draw calls,
   * the board's pieces, shadows and particles, canvas and memory. */
  overlayText(sources: DebugSources) {
    const { fps, frameMs } = this.timing(), r = safely(sources.renderer), g = safely(sources.game), build = buildInfo(), memory = heap();
    return [
      `Build ${build.number} · ${build.commit} · ${g.tab ?? "?"}`,
      `FPS ${fps.current} · avg ${fps.average} · lo ${fps.lowest} · hi ${fps.highest}`,
      `Frame ${frameMs.average} ms · p95 ${frameMs.p95} · max ${frameMs.max}`,
      `Draw calls ${this.last1("drawCalls")} · images ${this.last1("canvas.drawImage")} · saves ${this.last1("canvas.save")}`,
      `Entities ${this.sumOf("entities.")} · enemies ${this.last1("entities.enemy")} · torches ${this.last1("torches")}`,
      `Shadows ${this.last1("shadows.cast")} cast · ${this.last1("shadows.enemy")} enemy · ${this.last1("shadows.casters")} casters`,
      `Particles ${this.sumOf("particles.")} · popups ${this.last1("popups")} · glows ${this.last1("glows")}`,
      `Canvas ${r.canvasBacking ?? "?"} · ${r.tilesAcross ?? "?"} tiles · dpr ${round(Number(r.devicePixelRatio ?? 1), 2)}`,
      `Theme ${r.uiTheme ?? "?"}/${r.gameTheme ?? "?"}${memory ? ` · heap ${memory.usedMB}/${memory.limitMB} MB` : ""}`,
    ].join("\n");
  }

  /** Everything gathered, as one object: the export. */
  report(now = Date.now(), sources = this.sources) {
    return {
      exported: new Date(now).toISOString(),
      build: buildInfo(),
      session: {
        seconds: round(((typeof performance !== "undefined" ? performance.now() : this.last) - this.since) / 1000),
        frames: this.frames,
        pauses: this.pauses,
      },
      ...this.timing(),
      perFrame: this.perFrame(),
      renderer: safely(sources.renderer),
      game: safely(sources.game),
      display: display(),
      device: device(),
      memory: { jsHeap: heap(), domNodes: typeof document !== "undefined" ? document.getElementsByTagName("*").length : 0,
        canvasesInPage: typeof document !== "undefined" ? document.getElementsByTagName("canvas").length : 0, canvasesWithContext: canvasesSeen(),
        saveBytes: saveBytes() },
      longTasks: { ...this.longTasks, totalMs: round(this.longTasks.totalMs), longestMs: round(this.longTasks.longestMs) },
      errors: [...this.errors],
      settings: safely(sources.settings),
    };
  }

  private show(text: string) {
    if (typeof document === "undefined") return;
    if (!this.element) {
      this.element = document.createElement("pre");
      this.element.id = "debug-overlay";
      this.element.setAttribute("aria-hidden", "true");
      document.body.append(this.element);
    }
    this.element.hidden = false;
    this.element.textContent = text;
  }
}

/** `read()`, or what it threw, so one broken source never loses the export. */
function safely(read: () => Record<string, unknown>): Record<string, unknown> {
  try {
    return read();
  } catch (e) {
    return { error: String(e) };
  }
}

/** The JavaScript heap in MB, where the browser tells it (Chromium only). */
function heap() {
  const m = (typeof performance !== "undefined" ? (performance as Performance & { memory?: { usedJSHeapSize: number; totalJSHeapSize: number; jsHeapSizeLimit: number } }).memory : undefined);
  if (!m) return null;
  const mb = (n: number) => Math.round(n / 1048576);
  return { usedMB: mb(m.usedJSHeapSize), totalMB: mb(m.totalJSHeapSize), limitMB: mb(m.jsHeapSizeLimit) };
}

function display() {
  if (typeof window === "undefined") return {};
  return {
    devicePixelRatio: window.devicePixelRatio,
    viewport: `${window.innerWidth}x${window.innerHeight}`,
    screen: `${screen.width}x${screen.height}`,
    colorDepth: screen.colorDepth,
    orientation: screen.orientation?.type ?? "",
    standalone: matchMedia("(display-mode: standalone)").matches,
    reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
    visibility: document.visibilityState,
  };
}

let gpu: string | undefined;
/** The graphics card's name, as WebGL tells it, read once. */
function gpuName() {
  if (gpu !== undefined) return gpu;
  gpu = "";
  try {
    const gl = document.createElement("canvas").getContext("webgl");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    gpu = gl ? String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : "no WebGL";
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    gpu = "unknown";
  }
  return gpu;
}

function device() {
  if (typeof navigator === "undefined") return {};
  const nav = navigator as Navigator & { deviceMemory?: number };
  return {
    userAgent: nav.userAgent,
    platform: nav.platform,
    languages: [...(nav.languages ?? [])],
    cores: nav.hardwareConcurrency,
    deviceMemoryGB: nav.deviceMemory ?? null,
    touchPoints: nav.maxTouchPoints,
    gpu: gpuName(),
  };
}

/** The saved game's size in localStorage, in bytes (UTF-16 doubles them). */
function saveBytes() {
  try {
    return (localStorage.getItem(SAVE_KEY)?.length ?? 0) * 2;
  } catch {
    return 0;
  }
}

/** The game's one debug mode, which the frame loop feeds and the Settings
 * page's Export and Copy buttons read. */
export const debugStats = new DebugStats();
