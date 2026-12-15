// Loaded ahead of the server by `npm run dev`, through `node --import`.
//
// Node's watch mode restarts the server when a file the server imported
// changes. Node reads the package.json files and package-lock.json but never
// imports them, so on its own it doesn't restart when they change. Importing
// them here makes Node watch them too. The server then restarts when a
// package's "imports" or "exports" change, and when `npm install` adds,
// removes or upgrades a dependency, since that rewrites package-lock.json.

import rootPackage from "#/package.json" with { type: "json" };

await importJson("#/package-lock.json");
for (const workspace of rootPackage.workspaces) {
  await importJson(`#/${workspace}/package.json`);
}

function importJson(specifier) {
  return import(specifier, { with: { type: "json" } });
}
