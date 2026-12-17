// A Vite plugin that composes HTML pages from shared fragments when Vite
// builds them. A page writes
// `<link rel="include" href="!/includes/head.html"/>`, and the plugin replaces
// that element with the contents of the file the `href` names, before Vite
// processes the page. The `href` resolves the way an import from the page
// would: relative to the page, or from its package root with `!/`, through the
// `"!": "file:./"` entry in the package's `"dependencies"`. HTML uses `!/`
// rather than `#/`, because an `href` that starts with `#` marks a spot on the
// same page. A fragment can include other fragments.
//
// The plugin tells Vite about every fragment it reads, so a build that
// watches for changes (`vite build --watch`) rebuilds the pages when a
// fragment changes.

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { JSDOM } from "jsdom";

export function htmlIncludes() {
  return {
    name: "html-includes",
    transformIndexHtml: {
      order: "pre",
      handler(html, { filename }) {
        const build = this;
        const dom = new JSDOM(html);
        const { document } = dom.window;
        inlineIncludes(document, filename, readFragment);
        return dom.serialize();
        
        function readFragment(fragmentPath) {
          build.addWatchFile(fragmentPath);
          return readFileSync(fragmentPath, "utf8");
        }
      },
    },
  };
};

// Replaces each include link under `node` with the fragment it names, read
// with `readFragment`. `contextPath` is the file `node` came from, which
// relative `href`s start from.
function inlineIncludes(node, contextPath, readFragment) {
  const document = node.ownerDocument ?? node;
  const links = node.querySelectorAll(`link[rel="include"][href]`);
  for (const link of links) {
    const href = link.getAttribute("href");
    const fragmentPath = createRequire(contextPath).resolve(href);
    const template = document.createElement("template");
    template.innerHTML = readFragment(fragmentPath);
    inlineIncludes(template.content, fragmentPath, readFragment);
    link.replaceWith(template.content);
  }
}
