// Starts the real server, the way `npm start` and `npm run dev` do, and checks
// what it serves: every page, the API, and a 404 for anything else.

import { describe, before, after, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { copyFileSync, mkdirSync, rmSync } from "node:fs";
import { createInterface } from "node:readline";
import { setTimeout } from "node:timers/promises";

const ROOT = `${import.meta.dirname}/..`;
const BUILT_PAGES = `${ROOT}/ui/dist`;
const FIXTURES = `${import.meta.dirname}/index.test.fixtures`;
const SERVER_READY = "Server running at ";
const ADDED_PAGE = `${ROOT}/ui/pages/added-by-test`;
const ADDED_PUBLIC_FILE = `${ROOT}/ui/public/added-by-test.txt`;
// How long to wait for the server to serve a page it hasn't built yet, and
// how often to ask. Building takes seconds on a busy machine.
const BUILD_TIMEOUT_MS = 60_000;
const RETRY_INTERVAL_MS = 500;
const APP_NAME_META = `<meta name="application-name" content="Vite Vue MPA">`;

const PAGES = [
  { path: "/", title: "Home" },
  { path: "/foo/", title: "Foo" },
  { path: "/foo/bar/", title: "Foo Bar" },
];

describe("in production", function () {
  let server;
  
  before(async function () {
    execFileSync("npm", ["run", "build"], { cwd: ROOT, stdio: "ignore" });
    server = await startServer("production");
  });
  
  after(function () {
    return server.stop();
  });
  
  for (const page of PAGES) {
    test(`serves the ${page.title} page at ${page.path}`, async function () {
      const response = await fetch(new URL(page.path, server.url));
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("cache-control"), "no-cache");
      const html = await response.text();
      assert.ok(html.includes(`<title>${page.title}</title>`));
      // The shared fragment in ui/includes/head.html replaced the include.
      assert.ok(html.includes(APP_NAME_META));
      assert.ok(!html.includes(`rel="include"`));
    });
  }
  
  test("serves the files in ui/public/", async function () {
    const response = await fetch(new URL("/logo.png", server.url));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "image/png");
  });
  
  test("answers the API with JSON that no one caches", async function () {
    const response = await fetch(new URL("/api/hello?name=Test", server.url));
    assert.equal(response.status, 200);
    assert.ok(response.headers.get("cache-control").includes("no-store"));
    assert.deepEqual(await response.json(), { message: "Hello, Test!" });
  });
  
  test("answers an unknown API route with a JSON 404", async function () {
    const response = await fetch(new URL("/api/nothing", server.url));
    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), {
      error: "No API route for GET /nothing",
    });
  });
  
  test("answers an unknown page with a 404", async function () {
    const response = await fetch(new URL("/nothing/", server.url));
    assert.equal(response.status, 404);
  });
});

describe("in development", function () {
  let server;
  
  before(async function () {
    // With no pages built, only the server's own build can produce them.
    rmSync(BUILT_PAGES, { recursive: true, force: true });
    server = await startServer("development");
  });
  
  after(function () {
    return server.stop();
  });
  
  test("holds the first request until the first build ends", async function () {
    const response = await fetch(new URL("/foo/bar/", server.url));
    assert.equal(response.status, 200);
    assert.ok((await response.text()).includes("<title>Foo Bar</title>"));
  });
  
  test("serves a file added to ui/public/ at once", async function () {
    copyFileSync(`${FIXTURES}/added-public-file.txt`, ADDED_PUBLIC_FILE);
    try {
      const url = new URL("/added-by-test.txt", server.url);
      const response = await fetch(url);
      assert.equal(response.status, 200);
      assert.equal(await response.text(), "Added by a test.\n");
    } finally {
      rmSync(ADDED_PUBLIC_FILE, { force: true });
    }
  });
  
  test("serves a page added while it runs", async function () {
    mkdirSync(ADDED_PAGE, { recursive: true });
    copyFileSync(`${FIXTURES}/added-page.html`, `${ADDED_PAGE}/index.html`);
    try {
      const url = new URL("/added-by-test/", server.url);
      const response = await fetchOnceFound(url);
      assert.equal(response.status, 200);
      assert.ok((await response.text()).includes("<title>Added</title>"));
    } finally {
      rmSync(ADDED_PAGE, { recursive: true, force: true });
    }
  });
});

// Fetches `url` until it's found, and resolves with the response. The server
// holds a request while it builds, so the BUILD_TIMEOUT_MS deadline covers each
// request too: a build that never ends fails the test with a timeout instead
// of hanging it.
async function fetchOnceFound(url) {
  const signal = AbortSignal.timeout(BUILD_TIMEOUT_MS);
  let response = await fetch(url, { signal });
  while (response.status === 404) {
    await setTimeout(RETRY_INTERVAL_MS, undefined, { signal });
    response = await fetch(url, { signal });
  }
  return response;
}

// Starts server/index.js with NODE_ENV set to `environment`, on a free port.
// Resolves once it's listening, with its URL and a function that stops it.
async function startServer(environment) {
  const child = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT,
    env: { ...process.env, NODE_ENV: environment, PORT: "0" },
    stdio: ["ignore", "pipe", "inherit"],
  });
  const url = await serverUrl(child);
  return { url, stop };
  
  async function stop() {
    child.kill();
    await once(child, "exit");
  }
}

// Resolves with the URL the server prints once it's listening. Keeps reading
// what the server prints after that, so it never waits on a full pipe.
function serverUrl(child) {
  return new Promise(function (resolve, reject) {
    const lines = createInterface({ input: child.stdout });
    lines.on("line", function (line) {
      if (line.startsWith(SERVER_READY)) {
        resolve(line.slice(SERVER_READY.length));
      }
    });
    child.once("exit", function () {
      reject(new Error("The server stopped before it started listening."));
    });
  });
}
