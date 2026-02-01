import { WebSocketServer as WebSocketServerClass, WebSocket } from "ws";
import { IncomingMessage } from "http";

/**
 * Enterprise WebSocket Service for Real-time Updates
 */
export class WebSocketService {
  private wss: any = null;
  private clients: Map<string, Set<WebSocket>> = new Map();
  private heartbeatInterval: NodeJS.Timeout | null = null;

  /**
   * Initialize WebSocket server
   */
  initialize(server: any) {
    this.wss = new WebSocketServerClass({ server, path: "/ws" });

    this.wss.on("connection", (ws: WebSocket, req: IncomingMessage) => {
      const url = new URL(req.url || "", `http://${req.headers.host}`);
      const channel = url.searchParams.get("channel") || "default";

      // Add client to channel
      if (!this.clients.has(channel)) {
        this.clients.set(channel, new Set());
      }
      this.clients.get(channel)!.add(ws);

      console.log(`[WebSocket] Client connected to channel: ${channel}`);

      // Send welcome message
      this.sendToClient(ws, {
        type: "connected",
        channel,
        timestamp: new Date().toISOString(),
      });

      // Handle incoming messages
      ws.on("message", (message: string) => {
        try {
          const data = JSON.parse(message.toString());
          this.handleMessage(ws, channel, data);
        } catch (error) {
          console.error("[WebSocket] Invalid message:", error);
        }
      });

      // Handle disconnect
      ws.on("close", () => {
        this.clients.get(channel)?.delete(ws);
        console.log(`[WebSocket] Client disconnected from channel: ${channel}`);
      });

      // Handle errors
      ws.on("error", (error) => {
        console.error("[WebSocket] Error:", error);
      });

      // Setup heartbeat for this client
      ws.isAlive = true;
      ws.on("pong", () => {
        ws.isAlive = true;
      });
    });

    // Start heartbeat to detect dead connections
    this.startHeartbeat();

    console.log("[WebSocket] Server initialized");
  }

  /**
   * Handle incoming message from client
   */
  private handleMessage(ws: WebSocket, channel: string, data: any) {
    switch (data.type) {
      case "ping":
        this.sendToClient(ws, { type: "pong", timestamp: new Date().toISOString() });
        break;

      case "subscribe":
        // Subscribe to additional channels
        const channels = data.channels || [];
        channels.forEach((ch: string) => {
          if (!this.clients.has(ch)) {
            this.clients.set(ch, new Set());
          }
          this.clients.get(ch)!.add(ws);
        });
        break;

      case "unsubscribe":
        // Unsubscribe from channels
        const channelsToUnsub = data.channels || [];
        channelsToUnsub.forEach((ch: string) => {
          this.clients.get(ch)?.delete(ws);
        });
        break;

      default:
        console.warn("[WebSocket] Unknown message type:", data.type);
    }
  }

  /**
   * Broadcast to all clients in a channel
   */
  broadcast(channel: string, data: any) {
    const clients = this.clients.get(channel);
    if (!clients) return;

    const message = JSON.stringify({
      ...data,
      timestamp: new Date().toISOString(),
    });

    clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  }

  /**
   * Send to specific client
   */
  private sendToClient(ws: WebSocket, data: any) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(data));
    }
  }

  /**
   * Broadcast pipeline execution updates
   */
  broadcastPipelineUpdate(pipelineId: string, data: {
    status: string;
    progress: number;
    recordsProcessed: number;
    recordsFailed: number;
    message?: string;
  }) {
    this.broadcast(`pipeline:${pipelineId}`, {
      type: "pipeline_update",
      pipelineId,
      ...data,
    });
  }

  /**
   * Broadcast schema updates
   */
  broadcastSchemaUpdate(connectionId: string, data: {
    tables: any[];
    timestamp: string;
  }) {
    this.broadcast(`schema:${connectionId}`, {
      type: "schema_update",
      connectionId,
      ...data,
    });
  }

  /**
   * Broadcast system alerts
   */
  broadcastAlert(data: {
    level: "info" | "warning" | "error" | "success";
    title: string;
    message: string;
  }) {
    this.broadcast("alerts", {
      type: "alert",
      ...data,
    });
  }

  /**
   * Start heartbeat to detect dead connections
   */
  private startHeartbeat() {
    this.heartbeatInterval = setInterval(() => {
      if (!this.wss) return;

      this.wss.clients.forEach((ws: any) => {
        if (ws.isAlive === false) {
          return ws.terminate();
        }

        ws.isAlive = false;
        ws.ping();
      });
    }, 30000); // Every 30 seconds
  }

  /**
   * Get connection stats
   */
  getStats() {
    const stats: Record<string, number> = {};

    this.clients.forEach((clients, channel) => {
      stats[channel] = clients.size;
    });

    return {
      totalChannels: this.clients.size,
      totalClients: Array.from(this.clients.values()).reduce((sum, clients) => sum + clients.size, 0),
      channels: stats,
    };
  }

  /**
   * Shutdown WebSocket server
   */
  shutdown() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }

    if (this.wss) {
      this.wss.clients.forEach((ws: WebSocket) => {
        ws.close();
      });
      this.wss.close();
    }

    console.log("[WebSocket] Server shutdown");
  }
}

// Extend WebSocket interface
declare module "ws" {
  interface WebSocket {
    isAlive?: boolean;
  }
}

// Singleton instance
let wsInstance: WebSocketService | null = null;

export function getWebSocketService(): WebSocketService {
  if (!wsInstance) {
    wsInstance = new WebSocketService();
  }
  return wsInstance;
}
