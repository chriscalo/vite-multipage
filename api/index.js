// The JSON API, as an Express app. The server mounts it at /api, so the route
// `/hello` here answers `/api/hello`.

import express from "express";
import nocache from "nocache";

const api = express();
export default api;

api.set("json spaces", 2);

// API answers change with every request, so no browser or proxy keeps them.
api.use(nocache());

api.get("/hello", function hello(req, res) {
  const name = req.query.name ?? "friend";
  res.json({ message: `Hello, ${name}!` });
});

// An unknown API route answers with JSON too, instead of falling through to
// the pages.
api.use(function notFound(req, res) {
  res.status(404).json({ error: `No API route for ${req.method} ${req.path}` });
});
