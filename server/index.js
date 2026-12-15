// The app's one server: the JSON API at /api, and every page at its own path.
// Set NODE_ENV=production to serve the pages `npm run build` wrote, and PORT
// to listen on a port other than 8080.

import express from "express";
import api from "@app/api";
import { listen } from "@app/common/http.js";
import pages from "@app/ui";

const DEFAULT_PORT = 8080;
const PORT = Number(process.env.PORT ?? DEFAULT_PORT);

const server = express();
server.use("/api", api);
server.use(pages);

const { url } = await listen(server, PORT);
console.info(`Server running at ${url}`);
