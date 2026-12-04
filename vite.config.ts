import { createReadStream, existsSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { defineConfig } from "vite";
import { sourceStamp, STAMP_FILE } from "./tests/snapshot-stamp.mjs";

/** Debug mode's build stamp (src/debug/build-info.ts): CI's run number, else
 * the commit count, with the commit and the time it was built. */
function buildInfo() {
  const git = (args: string) => {
    try { return execSync(`git ${args}`, { stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch { return ""; }
  };
  const commit = (process.env.GITHUB_SHA ?? git("rev-parse HEAD")).slice(0, 7) || "unknown";
  return { number: process.env.GITHUB_RUN_NUMBER ?? (git("rev-list --count HEAD") || "dev"), commit, built: new Date().toISOString() };
}
const define = { __BUILD_INFO__: JSON.stringify(buildInfo()) };

/** The dev server (never the build) also serves packed originals at their old
 * URLs from assets/legacy-sprites/, for labs and browser tests that load a
 * sprite from its own file (docs/art/ui-atlas.md). */
const archivedSprites = {
  name: "archived-sprites",
  apply: "serve" as const,
  configureServer(server: { middlewares: { use: (fn: (req: { url?: string }, res: { setHeader: (k: string, v: string) => void }, next: () => void) => void) => void } }) {
    server.middlewares.use((req, res, next) => {
      const path = decodeURIComponent((req.url ?? "").split("?")[0]).match(/\/assets\/((?:style|ui\/frames|themes)\/[^/]+(?:\/[^/]+)?\.png)$/)?.[1];
      const file = path && !path.includes("..") ? `assets/legacy-sprites/${path}` : "";
      if (!file || existsSync(`public/assets/${path}`) || !existsSync(file)) return next();
      res.setHeader("Content-Type", "image/png");
      createReadStream(file).pipe(res as unknown as NodeJS.WritableStream);
    });
  },
};

// `--mode snapshot` builds what the browser snapshot suites (test:render,
// test:ui) run against through `vite preview`: the app as deployed, but
// served from the root so its asset URLs match the dev server's, plus the
// modules the suites import in the page, at fixed names under /snapshot/,
// and the source stamp the suites check the build against.
export default defineConfig(({ mode }) =>
  mode === "snapshot"
    ? {
        base: "/",
        define,
        plugins: [{ name: "source-stamp", closeBundle: () => writeFileSync(STAMP_FILE, sourceStamp()) }],
        build: {
          outDir: "dist-snapshot",
          emptyOutDir: true,
          rollupOptions: {
            input: { index: "index.html", "render-scenes": "tests/render-scenes.ts", save: "src/save/save.ts", state: "src/state.ts" },
            preserveEntrySignatures: "exports-only",
            output: { entryFileNames: (chunk) => (chunk.name === "index" ? "assets/[name]-[hash].js" : "snapshot/[name].js") },
          },
        },
      }
    : { base: "./", define, plugins: [archivedSprites], server: { port: Number(process.env.PORT) || 5173 } },
);
