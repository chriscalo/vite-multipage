import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { listen } from "#/http.js";

for (const host of ["localhost", "127.0.0.1", "::1"]) {
  test(`listens at ${host}, with a URL that reaches it`, async function () {
    const app = express();
    app.get("/", function (req, res) {
      res.send("listening");
    });
    const server = await listen(app, { port: 0, host });
    try {
      const response = await fetch(server.url);
      assert.equal(await response.text(), "listening");
    } finally {
      server.listener.close();
    }
  });
}
