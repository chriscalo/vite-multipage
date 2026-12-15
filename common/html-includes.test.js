import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { htmlIncludes } from "#/html-includes.js";

const FIXTURES = `${import.meta.dirname}/html-includes.test.fixtures`;
const PAGE = `${FIXTURES}/page.html`;

test("replaces includes with their fragments, nested ones too", function () {
  const { html } = transformPage();
  assert.ok(html.includes(`<meta charset="utf-8">`));
  assert.ok(html.includes(`<link rel="icon" href="/favicon.ico">`));
  assert.ok(html.includes("<title>Page</title>"));
  assert.ok(!html.includes(`rel="include"`));
});

test("tells the build to watch every fragment it reads", function () {
  const { watchedFiles } = transformPage();
  assert.deepEqual(watchedFiles, [
    `${FIXTURES}/head.html`,
    `${FIXTURES}/icons/icon.html`,
  ]);
});

// Runs the plugin on the fixture page the way a Vite build does. Returns the
// page it produced and the files it asked the build to watch.
function transformPage() {
  const watchedFiles = [];
  const build = {
    addWatchFile(file) {
      watchedFiles.push(file);
    },
  };
  const { handler } = htmlIncludes().transformIndexHtml;
  const html = handler.call(build, readFileSync(PAGE, "utf8"), {
    filename: PAGE,
  });
  return { html, watchedFiles };
}
