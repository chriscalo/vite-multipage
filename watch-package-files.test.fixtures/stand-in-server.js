// Stands in for the server: says it started, then runs until it's stopped.

const AN_HOUR_MS = 60 * 60 * 1000;

console.info("Started");
setInterval(doNothing, AN_HOUR_MS);

function doNothing() {}
