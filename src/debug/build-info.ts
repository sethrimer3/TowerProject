import { DEVLOG } from "../devlog.ts";

/** What vite.config.ts writes into each build: the build number (the CI
 * run's number, else the commit count), the commit, and when it was built. */
declare const __BUILD_INFO__: { number: string; commit: string; built: string } | undefined;

/** The build this page runs, for debug mode's stats; "dev" where no build
 * wrote one (tests). `devlog` is the newest DEVLOG day, the change it ships. */
export function buildInfo() {
  const stamped = typeof __BUILD_INFO__ !== "undefined" ? __BUILD_INFO__ : { number: "dev", commit: "unknown", built: "" };
  return { ...stamped, devlog: DEVLOG[0]?.date ?? "" };
}
