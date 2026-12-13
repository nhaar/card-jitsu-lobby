import { WebSocket, WebSocketServer } from "ws";
import type { RoomHandler } from "./roomHandler.js";

const JOIN_TIMEOUT_MS = 10_000;

interface JoinMessage {
  type: "join";
  roomId: string;
  name: string;
  rank: number;
  color: number;
  /** Optional: release the reserved seat if player is going through website normally */
  reservationId?: string;
}

function send(socket: WebSocket, payload: unknown): void {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(payload));
}

function parseJoin(raw: string): JoinMessage | null {
  try {
    const m = JSON.parse(raw);
    if (
      m?.type === "join" &&
      typeof m.roomId === "string" && m.roomId &&
      typeof m.name === "string" && m.name.trim() && m.name.length <= 32 &&
      typeof m.rank === "number" &&
      typeof m.color === "number" &&
      (m.reservationId === undefined || typeof m.reservationId === "string")
    ) {
      return m as JoinMessage;
    }
  } catch {
  }
  return null;
}

export function setupWebSocketServer(roomHandler: RoomHandler, port: number): WebSocketServer {
  const wss = new WebSocketServer({ port });

  wss.on("connection", (socket) => {
    let session: { roomId: string; sessionId: string; } | null = null;

    // drop connections that never identify
    const joinTimeout = setTimeout(() => {
      if (!session) socket.close(4000, "Join timeout");
    }, JOIN_TIMEOUT_MS);

    socket.on("message", (raw) => {
      if (session) return;

      const msg = parseJoin(raw.toString());
      if (!msg) {
        send(socket, { type: "error", reason: "INVALID_JOIN_MESSAGE" });
        return;
      }

      const result = roomHandler.addPlayer(msg.roomId, {
        name: msg.name.trim(),
        rank: msg.rank,
        color: msg.color,
        socket,
      });

      if (!result.ok) {
        send(socket, { type: "error", reason: result.reason });
        socket.close(4001, result.reason);
        return;
      }

      clearTimeout(joinTimeout);
      session = { roomId: msg.roomId, sessionId: result.player.sessionId };
      if (msg.reservationId) roomHandler.releaseReservation(msg.roomId, msg.reservationId);

      send(socket, {
        type: "joined",
        roomId: msg.roomId,
        sessionId: result.player.sessionId,
      });
    });

    socket.on("close", () => {
      clearTimeout(joinTimeout);
      if (session) roomHandler.removePlayer(session.roomId, session.sessionId);
    });
  });

  return wss;
}
