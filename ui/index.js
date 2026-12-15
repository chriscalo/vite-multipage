// The pages, as an Express app that serves the files Vite builds into
// ui/dist/, and the files in ui/public/. In production, `npm run build` writes
// ui/dist/ first. In development, Vite builds the pages here and rebuilds them
// on every change.

import { watch } from "node:fs";
import express from "express";
import compression from "compression";

const PRODUCTION = process.env.NODE_ENV === "production";
const VITE_CONFIG = `${import.meta.dirname}/vite.config.js`;
const PUBLIC_DIR = `${import.meta.dirname}/public`;
const PAGES_DIR = `${import.meta.dirname}/pages`;
const BUILT_PAGES_DIR = `${import.meta.dirname}/dist`;

const pages = express();
export default pages;

pages.use(compression());
// Files in ui/public/ are served as they are, so they never wait for a build,
// and a file added or changed there is served at once. The build copies them
// into ui/dist/ too, so ui/dist/ holds the whole site.
pages.use(express.static(PUBLIC_DIR));
if (!PRODUCTION) {
  pages.use(buildOnChange());
}
pages.use(express.static(BUILT_PAGES_DIR, { setHeaders: revalidateHtml }));

// Development middleware: builds the pages into ui/dist/ and rebuilds them on
// every change, the way `vite build --watch` does. It holds each request until
// the build running at the time finishes, so a page never comes from a
// half-written ui/dist/. A failed build leaves the last good pages in place,
// and Vite prints the error.
//
// Vite's watcher rebuilds only the pages it started with, so adding or
// removing a page stops it and starts a new one with the new list of pages.
function buildOnChange() {
  let building = startBuilding();
  restartWhenPagesChange();
  
  return async function (req, res, next) {
    await latestBuildFinished();
    next();
  };
  
  // Resolves once the latest build has finished. A request that waited on a
  // build that a new list of pages replaced waits on the new build too.
  async function latestBuildFinished() {
    const build = await building;
    await build.finished();
    if (build !== await building) {
      await latestBuildFinished();
    }
  }
  
  async function restartWhenPagesChange() {
    const { pageEntryPoints } = await import(VITE_CONFIG);
    let pages = pageList();
    watch(PAGES_DIR, { recursive: true }, function () {
      const pagesNow = pageList();
      if (pagesNow !== pages) {
        pages = pagesNow;
        building = building.then(stopBuilding).then(startBuilding);
      }
    });
    
    function pageList() {
      return Object.keys(pageEntryPoints()).sort().join("\n");
    }
  }
}

// Starts Vite's build in watch mode. Resolves with `finished()`, which
// resolves when the build running at the time ends, and `stop()`.
async function startBuilding() {
  // Vite is a development dependency, so only development loads it.
  const { build } = await import("vite");
  // Node imports the config here, rather than Vite, so `node --watch`
  // restarts the server when the config or a file it imports changes.
  const { default: viteConfig } = await import(VITE_CONFIG);
  const config = viteConfig();
  const watcher = await build({
    ...config,
    configFile: false,
    build: { ...config.build, watch: {} },
  });
  
  // The build running now, or the last one to run.
  let latest = Promise.withResolvers();
  let running = true;
  watcher.on("event", function (event) {
    if (event.code === "START" && !running) {
      latest = Promise.withResolvers();
      running = true;
    }
    if (event.code === "END" || event.code === "ERROR") {
      running = false;
      latest.resolve();
    }
  });
  
  return {
    finished() {
      return latest.promise;
    },
    async stop() {
      await watcher.close();
      latest.resolve();
    },
  };
}

function stopBuilding(build) {
  return build.stop();
}

// A page's HTML names its scripts and styles by content hash, so the browser
// checks for a new page on every visit and can keep the rest.
function revalidateHtml(res, filePath) {
  if (filePath.endsWith(".html")) {
    res.setHeader("Cache-Control", "no-cache");
  }
}
