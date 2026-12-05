// Where a browser test's Chromium comes from: PLAYWRIGHT_EXECUTABLE_PATH
// when set, else a system Chromium where one is installed (Linux and the
// cloud sandboxes), else the installed Edge (PLAYWRIGHT_CHANNEL to choose
// another), as on Windows. Spread into chromium.launch's options.
import { existsSync } from "node:fs";

export function browserTarget() {
  const executablePath = process.env.PLAYWRIGHT_EXECUTABLE_PATH || ["/usr/bin/chromium"].find(existsSync);
  return executablePath ? { executablePath } : { channel: process.env.PLAYWRIGHT_CHANNEL || "msedge" };
}
