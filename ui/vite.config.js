import { globSync } from "node:fs";
import { join, parse } from "node:path";
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import { htmlIncludes } from "@app/common/html-includes.js";

const UI_DIR = import.meta.dirname;
const PAGES_DIR = join(UI_DIR, "pages");

// A function, so each call finds the pages afresh. The development server
// calls it again when a page is added or removed (ui/index.js).
export default defineConfig(function () {
  return {
    root: PAGES_DIR,
    publicDir: join(UI_DIR, "public"),
    appType: "mpa",
    plugins: [vue(), htmlIncludes()],
    build: {
      outDir: join(UI_DIR, "dist"),
      emptyOutDir: true,
      rolldownOptions: {
        input: pageEntryPoints(),
      },
    },
  };
});

// Every HTML file under pages/ is a page, at the same path in the site:
// pages/foo/bar/index.html is /foo/bar/. Adding a page is adding an HTML file,
// with no change here.
export function pageEntryPoints() {
  const pages = globSync("**/*.html", { cwd: PAGES_DIR });
  const entries = pages.map(function (page) {
    const { dir, name } = parse(page);
    return [join(dir, name), join(PAGES_DIR, page)];
  });
  return Object.fromEntries(entries);
};
