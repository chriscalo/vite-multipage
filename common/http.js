import { isIPv6 } from "node:net";

// Starts `app`, an Express app, listening on `port` at `host`. Resolves with
// the URL and port it listens on and the Node.js server listening, once it's
// listening, or rejects if it can't start, for example when the port is in
// use. Port 0 picks a free port.
export function listen(app, { port, host }) {
  return new Promise(function (resolve, reject) {
    // Express 5 also calls this callback when the server fails to start,
    // passing the error.
    const listener = app.listen(port, host, function (error) {
      if (error) {
        reject(error);
        return;
      }
      const { port } = listener.address();
      resolve({ url: `http://${hostInUrl(host)}:${port}`, port, listener });
    });
  });
};

// A URL writes an IPv6 address in brackets, as in http://[::1]:8080.
function hostInUrl(host) {
  return isIPv6(host) ? `[${host}]` : host;
}
