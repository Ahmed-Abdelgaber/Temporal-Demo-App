/*
 * Activities for the Temporal e‑commerce demo.
 *
 * Each activity simulates part of an order lifecycle: checking inventory, processing
 * payment and shipping the order.  A helper activity, `notifyClient`, publishes
 * status updates to all connected WebSocket clients via the Express server.
 */

import { publishOrderUpdate } from '../server/express';

// Simulate a delay by returning a Promise that resolves after `ms` milliseconds
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Randomly throw an error with the given probability.  This demonstrates
 * Temporal's automatic activity retry mechanism; if an activity throws, the
 * workflow will retry it according to the default retry policy.
 */
function maybeFail(probability = 0.2) {
  if (Math.random() < probability) {
    throw new Error('Simulated activity failure');
  }
}

/**
 * Check that the requested items are in stock.  Fails randomly to
 * demonstrate retry behaviour.
 */
export async function checkInventory(orderId: string, items: string[]): Promise<string> {
  console.log(`[activities] Checking inventory for order ${orderId}`);
  await delay(1000 + Math.random() * 1000);
  maybeFail(0.1);
  console.log(`[activities] Inventory available for order ${orderId}`);
  return 'Inventory available';
}

/**
 * Process payment for an order.  Fails randomly to demonstrate retries.
 */
export async function processPayment(orderId: string, amount: number): Promise<string> {
  console.log(`[activities] Processing payment for order ${orderId}`);
  await delay(1500 + Math.random() * 1000);
  maybeFail(0.15);
  console.log(`[activities] Payment successful for order ${orderId}`);
  return 'Payment successful';
}

/**
 * Ship the order.  This is invoked from a child workflow to demonstrate child
 * workflow composition.  Fails randomly to demonstrate retries.
 */
export async function shipOrder(orderId: string): Promise<string> {
  console.log(`[activities] Shipping order ${orderId}`);
  await delay(2000 + Math.random() * 1000);
  maybeFail(0.1);
  console.log(`[activities] Order ${orderId} shipped`);
  return 'Order shipped';
}

/**
 * Notify the front‑end about a change in order status.  The workflow invokes
 * this activity whenever the status changes.  It delegates to the Express
 * server, which broadcasts updates over WebSockets.
 */
export async function notifyClient(args: { workflowId: string; status: string }): Promise<void> {
  const { workflowId, status } = args;
  console.log(`[activities] Notifying client: ${workflowId} -> ${status}`);
  publishOrderUpdate({ workflowId, status, timestamp: Date.now() });
}