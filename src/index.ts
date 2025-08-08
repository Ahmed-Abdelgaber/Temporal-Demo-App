/*
 * Application entry point.  This module starts the Express server (which
 * provides the HTTP API and WebSocket) and concurrently launches the
 * Temporal worker that executes workflows and activities.
 */

import { runWorker } from './worker';
import { startServer } from '../server/express';

async function main() {
  // Start the Express HTTP/WebSocket server on port 3000
  startServer(3000);
  console.log('[server] HTTP server started on http://localhost:3000');

  // Start the Temporal worker.  Do not await it here since it runs
  // indefinitely; instead run it in the background and let Node keep
  // processing both the worker and the HTTP server.
  runWorker().catch((err) => {
    console.error('[worker] Error starting worker', err);
    process.exit(1);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});