/*
 * Temporal worker registration.
 *
 * This file registers all workflows and activities with the Temporal worker and
 * starts polling the `order-queue` task queue.  Workers are long‑lived
 * processes that execute workflow and activity code on behalf of the Temporal
 * server.
 */

import { Worker } from '@temporalio/worker';
import * as activities from './activities';

export async function runWorker() {
  const worker = await Worker.create({
    workflowsPath: require.resolve('./workflows'),
    activities,
    taskQueue: 'order-queue',
  });
  console.log('[worker] Worker started, polling task queue "order-queue"');
  await worker.run();
}

// If this module is executed directly via `ts-node src/worker.ts` then
// immediately start the worker.  When imported (e.g. by `src/index.ts`) the
// caller can invoke `runWorker` at an appropriate time.
if (require.main === module) {
  runWorker().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}