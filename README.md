# vite-vue-mpa

A reference app for a Node.js server and a Vite-built Vue 3 multipage app (MPA)
in one repository. One Express server serves every page and a JSON API, in
development and in production alike.

## Run it

Use Node 26.15.0 (pinned for [Volta](https://volta.sh) in `package.json`), or
any Node that `engines` allows.

```sh
npm install
npm run dev    # serve the pages and API on localhost:8080, rebuild on change
npm test       # start the real server and check every page and the API
npm run build  # build the pages into ui/dist/
npm start      # serve ui/dist/ and the API in production mode
```

`PORT` picks another port: `PORT=3000 npm run dev`. The server listens on
`localhost`; `HOST=0.0.0.0 npm start` accepts connections from other machines
too.

## How it fits together

```
vite-vue-mpa/
├── package.json        workspaces, and the dev, build, start and test scripts
├── watch-package-files.js  makes `npm run dev` restart on package changes
├── server/
│   └── index.js        the one Express server: mounts the API and the pages
├── api/
│   └── index.js        the JSON API, an Express app mounted at /api
├── ui/
│   ├── index.js        the pages, an Express app that serves ui/dist/
│   ├── vite.config.js  finds every page and builds it into ui/dist/
│   ├── pages/          one folder per page: its index.html, script, component
│   │   ├── index.html          /
│   │   ├── foo/index.html      /foo/
│   │   └── foo/bar/index.html  /foo/bar/
│   ├── components/     Vue components the pages share
│   ├── includes/       HTML fragments the pages share, such as head.html
│   ├── style/          Sass
│   └── public/         files copied as they are, such as favicon.ico
└── common/
    ├── http.js         listen(): start a server and wait until it listens
    └── html-includes.js  htmlIncludes(): the Vite plugin for ui/includes/
```

### 1. Every HTML file under `ui/pages/` is a page

`ui/vite.config.js` sets `appType: "mpa"` and lists every `*.html` file under
`ui/pages/` as an entry point of the build, using Node's built-in `globSync`. A
page's path in the site is its path under `ui/pages/`:
`ui/pages/foo/bar/index.html` is `/foo/bar/`. To add a page, add an HTML file;
the config doesn't change.

Pages share markup through HTML includes. A page writes `<link rel="include"
href="!/includes/head.html"/>`, and the `htmlIncludes()` plugin in
`common/html-includes.js` puts the contents of `ui/includes/head.html` in its
place when Vite builds the page. `!/` is the root of `ui/`, as section 3
explains.

### 2. One Node server serves the pages and the API

`server/index.js` is an Express app that mounts two other Express apps, each its
own package:

```js
server.use("/api", api);
server.use(pages);
```

`api` answers `/api/...` with JSON. `pages` serves the pages Vite built into
`ui/dist/`. In production, `npm run build` builds them first. In development,
the `pages` app runs Vite's build itself and rebuilds the pages a change
touches, the way `vite build --watch` does, and holds each request until the
build running at the time finishes, so a page never comes from a half-written
`ui/dist/`. Development and production serve pages the same way, from
`ui/dist/`, so what works in one works in the other.

### 3. One npm workspace per part

The root `package.json` lists four workspaces, each a package with its own
dependencies:

- `@app/server` (`server/`): the Node server.
- `@app/api` (`api/`): the JSON API.
- `@app/ui` (`ui/`): the pages and their Vite build. Vite, the Vue plugin and
  Sass are development dependencies, so `npm ci --omit=dev` leaves them out of a
  production install.
- `@app/common` (`common/`): helpers the others use.

A package imports another by its name, as in `import { listen } from
"@app/common/http.js"`, and its own files from its root with `#/`, through the
`"#/*": "./*"` entry in its `package.json` `"imports"`: `#/components/Nav.vue`
in `ui/` is `ui/components/Nav.vue`. See [Import from the
root][import-from-root].

HTML that Vite builds can't use `#/`, because an `href` that starts with `#`
marks a spot on the same page. So `ui/` reaches its own root from HTML as `!/`
instead, through the `"!": "file:./"` entry in its `package.json`
`"dependencies"`: npm links `node_modules/!` to `ui/`, and
`!/includes/head.html` is `ui/includes/head.html`. The entry is in
`"dependencies"`, not `"devDependencies"`, so a production install keeps it.
`ui/package.json` has `"main"` and no `"exports"`, because with `"exports"`
only the paths it lists would resolve through `!/`. JavaScript in `ui/` keeps
using `#/`.

## The development loop

`npm run dev` runs the server under Node's own watch mode:

```sh
NODE_ENV=development node --watch --watch-preserve-output --inspect \
  --import ./watch-package-files.js server/index.js
```

Two watchers share the work:

- **Vite** rebuilds the pages when a page, component, stylesheet or include
  changes. The server keeps running. Reload the page to see the change.
- **Node** (`--watch`) restarts the server when a file it imported changes:
  anything in `server/`, `api/` or `common/`, `ui/index.js`, and
  `ui/vite.config.js`, which `ui/index.js` imports itself for this reason. Node
  prints the file that changed. The restarted server builds the pages again.
- **Node** also restarts the server when a `package.json` file or
  `package-lock.json` changes. Node reads those files without importing them,
  so `watch-package-files.js`, which `npm run dev` loads first, imports them
  for Node to watch. This covers a change to a package's `"imports"` or
  `"exports"`, and `npm install` adding, removing or upgrading a dependency,
  since that rewrites `package-lock.json`.

Nothing restarts when `ui/dist/` changes, because Node never imports it.
`--watch-preserve-output` keeps earlier output on screen across restarts, and
`--inspect` lets a debugger attach.

**Repository rules:** agents never turn off, weaken or bypass this repository’s
rules or settings. Only the owner turns a rule off, by hand, as the escape
hatch.

[import-from-root]: https://chriscalo.github.io/dev-skills/skills/nodejs/modules/modules#import-from-the-root
