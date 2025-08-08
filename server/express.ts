/*
 * Express and WebSocket server for the Temporal e‑commerce demo.
 *
 * This module exposes a REST API for creating and cancelling orders, and
 * provides a WebSocket endpoint that broadcasts order status updates to all
 * connected clients.  It also exports a `publishOrderUpdate` helper that
 * activities call to push real‑time updates into the WebSocket stream.
 */

import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { EventEmitter } from 'events';
import { Connection, WorkflowClient } from '@temporalio/client';

// Event emitter used as an in‑process pub/sub bus for order updates
const emitter = new EventEmitter();

// Exported helper to publish updates from activities to WebSocket clients
export function publishOrderUpdate(update: {
  workflowId: string;
  status: string;
  timestamp: number;
}): void {
  emitter.emit('order-update', update);
}

export function startServer(port: number) {
  const app = express();
  const httpServer = createServer(app);
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST', 'OPTIONS'],
    },
  });

  // Middleware
  app.use(cors());
  app.use(express.json());

  // When emitter receives an order update, broadcast it to all WebSocket clients
  emitter.on(
    'order-update',
    (update: { workflowId: string; status: string; timestamp: number }) => {
      io.emit('order-update', update);
    }
  );

  // Temporal connection and client.  Lazily created on first use.
  let temporalClient: WorkflowClient | undefined;

  async function getTemporalClient(): Promise<WorkflowClient> {
    if (!temporalClient) {
      const connection = await Connection.connect(); // defaults to localhost:7233
      temporalClient = new WorkflowClient({ connection });
    }
    return temporalClient;
  }

  // Create an order by starting the workflow
  app.post('/orders', async (req, res) => {
    try {
      const { orderId, items, amount } = req.body;
      if (!orderId || !Array.isArray(items) || items.length === 0) {
        res.status(400).json({ error: 'orderId and items are required' });
        return;
      }
      const client = await getTemporalClient();
      const workflowId = `order-${orderId}-${Date.now()}`;
      const handle = client.createWorkflowHandle('orderWorkflow', {
        args: [{ orderId, items, amount }],
        taskQueue: 'order-queue',
        workflowId,
      });
      await handle.start();
      res.json({
        workflowId: handle.workflowId,
        runId: handle.firstExecutionRunId,
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Failed to start workflow' });
    }
  });

  // Cancel an existing order via signal
  app.post('/orders/:workflowId/cancel', async (req, res) => {
    try {
      const { workflowId } = req.params;
      const client = await getTemporalClient();
      const handle = client.getWorkflowHandle(workflowId);
      await handle.signal('cancelOrder');
      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Failed to cancel workflow' });
    }
  });

  // Query the current status of an order
  app.get('/orders/:workflowId/status', async (req, res) => {
    try {
      const { workflowId } = req.params;
      const client = await getTemporalClient();
      const handle = client.getWorkflowHandle(workflowId);
      const status: string = await handle.query('status');
      res.json({ status });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Failed to query workflow' });
    }
  });

  // Start listening
  httpServer.listen(port, () => {
    console.log(`[express] Server listening on port ${port}`);
  });

  return { app, io };
}
