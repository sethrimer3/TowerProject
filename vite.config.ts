import { writeFileSync } from "node:fs";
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
    : { base: "./", define, server: { port: Number(process.env.PORT) || 5173 } },
);
