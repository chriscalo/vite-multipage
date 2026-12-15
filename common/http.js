// Starts `app`, an Express app, listening on `port` on localhost. Resolves
// with the URL and port it listens on, once it's listening, or rejects if it
// can't start, for example when the port is in use. Port 0 picks a free port.
export function listen(app, port) {
  return new Promise(function (resolve, reject) {
    // Express 5 also calls this callback when the server fails to start,
    // passing the error.
    const listener = app.listen(port, "localhost", function (error) {
      if (error) {
        reject(error);
        return;
      }
      const { port } = listener.address();
      resolve({ url: `http://localhost:${port}`, port });
    });
  });
};
