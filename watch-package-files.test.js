// Runs a stand-in for the server the way `npm run dev` runs the real one, with
// Node's watch mode and watch-package-files.js, and checks that it restarts
// when each package file changes.

import { describe, before, after, test } from "node:test";
import { spawn } from "node:child_process";
import { on, once } from "node:events";
import { utimesSync } from "node:fs";
import { createInterface } from "node:readline";
import rootPackage from "#/package.json" with { type: "json" };

const ROOT = import.meta.dirname;
const STAND_IN_SERVER = "watch-package-files.test.fixtures/stand-in-server.js";
const STARTED = "Started";
// How long to wait for a restart. Node waits a moment after a change before
// it restarts, and a busy machine is slower.
const RESTART_TIMEOUT_MS = 10_000;

const PACKAGE_FILES = [
  "package.json",
  "package-lock.json",
  ...rootPackage.workspaces.map(function (workspace) {
    return `${workspace}/package.json`;
  }),
];

describe("node --watch with watch-package-files.js", function () {
  let server;
  
  before(async function () {
    server = startStandInServer();
    await server.started();
  });
  
  after(function () {
    return server.stop();
  });
  
  for (const file of PACKAGE_FILES) {
    test(`restarts the server when ${file} changes`, async function () {
      const restarted = server.started();
      // Touching the file is a change to Node's watcher. It leaves the
      // contents alone, so the other tests, which run at the same time and
      // read these files, never see one half-written.
      const now = new Date();
      utimesSync(`${ROOT}/${file}`, now, now);
      await restarted;
    });
  }
});

// Starts the stand-in server under Node's watch mode, loading
// watch-package-files.js first, as `npm run dev` does. Returns `started()`,
// which resolves the next time the stand-in says it started, and `stop()`.
function startStandInServer() {
  const child = spawn(process.execPath, [
    "--watch",
    "--watch-preserve-output",
    "--import",
    "./watch-package-files.js",
    STAND_IN_SERVER,
  ], {
    cwd: ROOT,
    stdio: ["ignore", "pipe", "inherit"],
  });
  const lines = createInterface({ input: child.stdout });
  return { started, stop };
  
  // Fails with a timeout error if the stand-in doesn't start in time.
  async function started() {
    const signal = AbortSignal.timeout(RESTART_TIMEOUT_MS);
    for await (const [line] of on(lines, "line", { signal })) {
      if (line === STARTED) {
        return;
      }
    }
  }
  
  async function stop() {
    child.kill();
    await once(child, "exit");
  }
}
