// The app's one server: the JSON API at /api, and every page at its own path.
// Set NODE_ENV=production to serve the pages `npm run build` wrote, PORT to
// listen on a port other than 8080, and HOST to listen on an address other
// than localhost, such as 0.0.0.0 to accept connections from other machines.

import express from "express";
import api from "@app/api";
import { listen } from "@app/common/http.js";
import pages from "@app/ui";

const DEFAULT_PORT = 8080;
const PORT = Number(process.env.PORT ?? DEFAULT_PORT);
const DEFAULT_HOST = "localhost";
const HOST = process.env.HOST ?? DEFAULT_HOST;

const server = express();
server.use("/api", api);
server.use(pages);

const { url } = await listen(server, { port: PORT, host: HOST });
console.info(`Server running at ${url}`);
