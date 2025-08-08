/*
 * Workflows for the Temporal e‑commerce demo.
 *
 * The primary workflow (`orderWorkflow`) orchestrates an order through three
 * activities: checking inventory, processing payment and shipping.  After
 * each stage it calls the `notifyClient` activity to push status updates to
 * the front‑end.  It also demonstrates timers, signals, queries and child
 * workflows.
 */

import {
  proxyActivities,
  defineSignal,
  defineQuery,
  setHandler,
  sleep,
  ChildWorkflowHandle,
  child,
} from '@temporalio/workflow';
import type * as activities from './activities';

// A typed proxy to our activities.  Temporal will automatically schedule
// activities when these functions are called from within a workflow.
const {
  checkInventory,
  processPayment,
  shipOrder,
  notifyClient,
} = proxyActivities<typeof activities>({
  startToCloseTimeout: '5 minutes',
});

// Define a signal that can be used to cancel the order.  Temporal signals
// provide an asynchronous mechanism to send data from external callers into
// running workflows.
export const cancelOrderSignal = defineSignal('cancelOrder');

// Define a query to expose the current status of the workflow to clients.
export const statusQuery = defineQuery<string>('status');

// Input type for the order workflow
export interface OrderInput {
  orderId: string;
  items: string[];
  amount: number;
}

// Child workflow used to handle shipping.  This demonstrates how
// workflows can call other workflows in a hierarchical fashion.
export async function shippingWorkflow(orderId: string): Promise<string> {
  let status = 'Awaiting shipment';
  // Sleep to simulate packing delay
  await sleep(1000);
  status = 'Shipping in progress';
  await notifyClient({ workflowId: orderId, status });
  const result = await shipOrder(orderId);
  status = 'Shipped';
  await notifyClient({ workflowId: orderId, status });
  return result;
}

// Main workflow that orchestrates an order
export async function orderWorkflow(input: OrderInput): Promise<string> {
  const { orderId, items, amount } = input;
  // Workflow state
  let status = 'Created';
  let cancelled = false;

  // Register handlers for signals and queries
  setHandler(cancelOrderSignal, () => {
    cancelled = true;
    status = 'Cancelled';
  });
  setHandler(statusQuery, () => status);

  // Helper to publish status and early exit if cancelled
  const updateStatus = async (newStatus: string) => {
    status = newStatus;
    await notifyClient({ workflowId: orderId, status });
    if (cancelled) {
      return true;
    }
    return false;
  };

  // Initial notification
  await updateStatus(status);

  // Stage 1: inventory
  if (await updateStatus('Checking inventory')) {
    return 'Cancelled';
  }
  const inventoryResult = await checkInventory(orderId, items);

  // Pause briefly to show timers in action
  await sleep(500);

  // Stage 2: payment
  if (await updateStatus('Processing payment')) {
    return 'Cancelled';
  }
  const paymentResult = await processPayment(orderId, amount);

  await sleep(500);

  // Stage 3: shipping – call child workflow
  if (await updateStatus('Starting shipment')) {
    return 'Cancelled';
  }
  // Start the child workflow.  We await the handle instead of using yield to
  // integrate seamlessly with async/await.  The handle exposes a `result()`
  // promise that resolves when the child workflow completes.
  const shippingHandle: ChildWorkflowHandle<string> = await child(shippingWorkflow, {
    args: [orderId],
    workflowId: `${orderId}-shipping-${Date.now()}`,
    taskQueue: 'order-queue',
  });
  const shippingResult = await shippingHandle.result();

  await updateStatus('Complete');
  return shippingResult;
}