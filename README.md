# Temporal E‑commerce Demo (TypeScript)

This project demonstrates many of the key features of [Temporal](https://temporal.io/) through a simple e‑commerce order workflow. It uses the Temporal TypeScript SDK to implement workflows and activities, exposes an HTTP API via Express, delivers real‑time updates to a React front‑end via WebSockets and illustrates timers, signals, queries, child workflows and retries.

## Features Demonstrated

- **Workflows & Activities** – The `orderWorkflow` orchestrates several activities: checking inventory, processing payment and shipping the order. Each activity is implemented in `src/activities.ts` and registered with the worker.
- **Timers** – The workflow pauses between steps using `sleep` to simulate long‑running operations.
- **Signals** – You can cancel an order from the API which sends a signal to the running workflow.
- **Queries** – The workflow exposes a query to return the current status of the order.
- **Child Workflows** – Shipping is handled by a separate `shippingWorkflow`, illustrating how workflows can be composed.
- **Real‑Time Notifications** – An activity (`notifyClient`) publishes status updates to all WebSocket clients connected to the Express server. This makes it easy to push real‑time updates to the React front‑end.
- **React Front‑end** – A minimal React application (in `client/`) allows you to create an order, view its progress in real time and cancel it while it is running.

## Project Structure

```
ecommerce-app/
│
├── src/                # Temporal workflows and activities
│   ├── activities.ts   # Activity definitions (inventory check, payment, shipping, notification)
│   ├── workflows.ts    # Workflow definitions (order workflow, child shipping workflow)
│   ├── worker.ts       # Worker entry point registering workflows & activities
│   └── index.ts        # Node entry point starting Express & the Temporal worker
│
├── server/             # Express server & WebSocket setup
│   └── express.ts      # HTTP API and WebSocket server
│
├── client/             # React front‑end (TypeScript, Vite or CRA assumed)
│   ├── src/
│   │   ├── App.tsx     # Main React component with order form and live status feed
│   │   └── index.tsx   # React entry point
│   ├── package.json    # Declares client dependencies (react, socket.io-client, etc.)
│   └── tsconfig.json   # TypeScript configuration for the client
│
├── package.json        # Top‑level package with dependencies for Temporal, Express and server
├── tsconfig.json       # TypeScript configuration for the worker and server
└── README.md           # This file
```

## Running the Example

1. **Install Temporal:** You need a running Temporal server. The simplest way is to run the Temporal CLI via Docker:

   ```
   docker network create temporal-network

   docker run -d --name temporal-postgres --network temporal-network
   -e POSTGRES_USER=temporal -e POSTGRES_PASSWORD=temporal  -e POSTGRES_DB=temporal -p 5431:5432 postgres:13

   docker run --rm -d --name temporal --network temporal-network -e DB=postgres12 -e POSTGRES_SEEDS=temporal-postgres -e DB_PORT=5432 -e POSTGRES_USER=temporal -e POSTGRES_PWD=temporal -p 7233:7233 temporalio/auto-setup:latest

   docker run --rm -d --name temporal-web --network temporal-network -e TEMPORAL_GRPC_ENDPOINT=temporal:7233 -e TEMPORAL_PERMIT_WRITE_API=true -p 8088:8088 temporalio/web:latest

   ```

2. **Install dependencies** in both the root and client folders:

   ```bash
   # In the root of this repository
   npm install
   # Then for the React client
   cd client
   npm install
   ```

3. **Start the worker and API server**:

   ```bash
   npm run start
   ```

   This will start the Temporal worker, the Express server on `http://localhost:3000` and a WebSocket at the same port.

4. **Start the React development server**:

   ```bash
   cd client
   npm start
   ```

5. **Create an order** via the front‑end. The UI lets you enter an order ID, then displays status updates in real time. Click “Cancel Order” to send a signal to the running workflow.
