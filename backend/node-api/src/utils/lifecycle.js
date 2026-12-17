// Process lifecycle flag shared by server.js and the readiness probe: once shutdown starts,
// /readyz answers 503 so a load balancer stops sending new traffic while in-flight requests finish.
let shuttingDown = false;
export const markShuttingDown = () => { shuttingDown = true; };
export const isShuttingDown = () => shuttingDown;
export const resetShuttingDownForTests = () => { shuttingDown = false; };
