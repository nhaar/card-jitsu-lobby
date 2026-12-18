import { WebSocket, WebSocketServer } from "ws";
import type { Connection } from "./connection.js";
import type { ConnectionRouter } from "./connectionRouter.js";

// How long to wait to write the message before dropping a socket on termination
const FLUSH_TIMEOUT_MS = 1000;

// this heartbeat should suffice most default configrations for proxies
const HEARTBEAT_INTERVAL_MS = 20_000;

/**
 * Starts the websocket server, delegating all logic to the router
 */
export function startSocketServer(
  router: ConnectionRouter,
  port: number
): WebSocketServer {
  const wss = new WebSocketServer({ port });
  /** Connections that were pinged and haven't answered yet */
  const awaitingPong = new WeakSet<WebSocket>();

  wss.on("connection", (ws) => {
    const connection: Connection = {
      send: (message, binary) => {
        if (ws.readyState === WebSocket.OPEN) ws.send(message, { binary: binary });
      },
      close: () => ws.close(),
      terminate: (finalMessage) => {
        if (finalMessage === undefined || ws.readyState !== WebSocket.OPEN) {
          ws.terminate();
          return;
        }
        // the timer looks out for a peer that is not reading messages, which is then force closed
        const timer = setTimeout(() => ws.terminate(), FLUSH_TIMEOUT_MS);
        ws.send(finalMessage, { binary: false }, () => {
          clearTimeout(timer);
          ws.terminate();
        });
      },
    };

    const listener = router.accept(connection);
    ws.on("message", (raw) => listener.onMessage(raw.toString()));
    ws.on("pong", () => awaitingPong.delete(ws));
    ws.on("close", () => listener.onClose());
    ws.on("error", (err) => console.warn("WebSocket error:", err.message));
  });

  // hearbeat, hearbeat, it keeps on pounding
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws.readyState !== WebSocket.OPEN) continue;
      if (awaitingPong.has(ws)) {
        ws.terminate();
        continue;
      }
      awaitingPong.add(ws);
      ws.ping();
    }
  }, HEARTBEAT_INTERVAL_MS);
  wss.on("close", () => clearInterval(heartbeat));

  wss.on("listening", () => console.log(`Socket server listening on :${port}`));
  return wss;
}