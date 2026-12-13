import { WebSocket, WebSocketServer } from "ws";
import type { Connection } from "./connection.js";
import type { ConnectionRouter } from "./connectionRouter.js";

/**
 * Starts the websocket server, delegating all logic to the router
 */
export function startSocketServer(router: ConnectionRouter, port: number): WebSocketServer {
  const wss = new WebSocketServer({ port });

  wss.on("connection", (ws) => {
    const connection: Connection = {
      send: (message, binary) => {
        if (ws.readyState === WebSocket.OPEN) ws.send(message, { binary: binary });
      },
      close: () => ws.close(),
    };

    const listener = router.accept(connection);
    ws.on("message", (raw) => listener.onMessage(raw.toString()));
    ws.on("close", () => listener.onClose());
    ws.on("error", (err) => console.warn("WebSocket error:", err.message));
  });

  wss.on("listening", () => console.log(`Socket server listening on :${port}`));
  return wss;
}