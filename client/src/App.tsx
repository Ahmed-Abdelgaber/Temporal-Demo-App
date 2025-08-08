import React, { useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';

// Connect to the WebSocket server when the module is loaded.  The socket
// connection remains open for the lifetime of the application.
const socket: Socket = io('http://localhost:3000');

interface OrderUpdate {
  workflowId: string;
  status: string;
  timestamp: number;
}

export default function App() {
  // Form inputs
  const [orderId, setOrderId] = useState('');
  const [itemsString, setItemsString] = useState('item1,item2');
  const [amount, setAmount] = useState(100);
  // Workflow state
  const [workflowId, setWorkflowId] = useState<string | null>(null);
  const [updates, setUpdates] = useState<OrderUpdate[]>([]);

  // Listen for WebSocket updates
  useEffect(() => {
    const handler = (update: OrderUpdate) => {
      // Only show updates for the active workflow
      if (!workflowId || update.workflowId === workflowId) {
        setUpdates((prev) => [...prev, update]);
      }
    };
    socket.on('order-update', handler);
    return () => {
      socket.off('order-update', handler);
    };
  }, [workflowId]);

  // Create a new order by calling the API
  const createOrder = async () => {
    try {
      const items = itemsString.split(',').map((s) => s.trim()).filter((s) => s);
      const res = await fetch('http://localhost:3000/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, items, amount }),
      });
      const data = await res.json();
      if (res.ok) {
        setWorkflowId(data.workflowId);
        setUpdates([]);
      } else {
        alert(data.error || 'Failed to create order');
      }
    } catch (err) {
      console.error(err);
      alert('Error creating order');
    }
  };

  // Cancel an existing order by calling the API
  const cancelOrder = async () => {
    if (!workflowId) return;
    try {
      const res = await fetch(`http://localhost:3000/orders/${workflowId}/cancel`, {
        method: 'POST',
      });
      if (!res.ok) {
        const data = await res.json();
        alert(data.error || 'Failed to cancel order');
      }
    } catch (err) {
      console.error(err);
      alert('Error cancelling order');
    }
  };

  return (
    <div style={{ margin: '2rem', fontFamily: 'Arial, sans-serif' }}>
      <h1>Temporal E‑commerce Demo</h1>
      <div style={{ marginBottom: '1rem' }}>
        <label>
          Order ID:
          <input
            type="text"
            value={orderId}
            onChange={(e) => setOrderId(e.target.value)}
            style={{ marginLeft: '0.5rem' }}
          />
        </label>
      </div>
      <div style={{ marginBottom: '1rem' }}>
        <label>
          Items (comma separated):
          <input
            type="text"
            value={itemsString}
            onChange={(e) => setItemsString(e.target.value)}
            style={{ marginLeft: '0.5rem' }}
          />
        </label>
      </div>
      <div style={{ marginBottom: '1rem' }}>
        <label>
          Amount:
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(parseFloat(e.target.value))}
            style={{ marginLeft: '0.5rem' }}
          />
        </label>
      </div>
      <button onClick={createOrder} disabled={!orderId} style={{ marginRight: '1rem' }}>
        Create Order
      </button>
      <button onClick={cancelOrder} disabled={!workflowId}>
        Cancel Order
      </button>
      <hr />
      <h2>Order Updates</h2>
      {workflowId ? (
        <ul style={{ listStyleType: 'none', paddingLeft: 0 }}>
          {updates.map((u, idx) => (
            <li key={idx}>
              <strong>{new Date(u.timestamp).toLocaleTimeString()}:</strong> {u.status}
            </li>
          ))}
        </ul>
      ) : (
        <p>No active order.  Create one to see updates.</p>
      )}
    </div>
  );
}