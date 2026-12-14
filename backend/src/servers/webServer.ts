import type { Connection, ConnectionListener, LogicalServer } from "../net/connection.js";
import type { RoomHandler } from "../roomHandler.js";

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

function send(connection: Connection, payload: unknown): void {
  connection.send(JSON.stringify(payload), false);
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

/** Creates the web server that handles the room joining */
export function createWebServer(roomHandler: RoomHandler): LogicalServer {
  return {
    accept(connection): ConnectionListener {
      let session: { roomId: string; sessionId: string } | null = null;

      // drop connections that identified but never join
      const joinTimeout = setTimeout(() => {
        if (!session) connection.close();
      }, JOIN_TIMEOUT_MS);

      return {
        onMessage(raw) {
          if (session) return;

          const msg = parseJoin(raw);
          if (!msg) {
            send(connection, { type: "error", reason: "INVALID_JOIN_MESSAGE" });
            return;
          }

          const result = roomHandler.addPlayer(msg.roomId, {
            name: msg.name.trim(),
            rank: msg.rank,
            color: msg.color,
            socket: connection,
          });

          if (!result.ok) {
            send(connection, { type: "error", reason: result.reason });
            connection.close();
            return;
          }

          clearTimeout(joinTimeout);
          session = { roomId: msg.roomId, sessionId: result.player.sessionId };
          if (msg.reservationId) roomHandler.releaseReservation(msg.roomId, msg.reservationId);

          const ready = roomHandler.startGameIfReady(msg.roomId);

          send(connection, {
            type: "joined",
            sessionId: result.player.sessionId,
            ready: ready
          });

          if (ready) {
            const otherPlayer = roomHandler.getPlayers(msg.roomId).filter(p => {
              return p.socket !== connection
            })[0];
            send(otherPlayer.socket, {
              type: "ready"
            });
          }
        },

        onClose() {
          clearTimeout(joinTimeout);
          if (session) roomHandler.removePlayer(session.roomId, session.sessionId);
        },
      };
    },
  };
}