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

interface SpectateMessage {
  type: "spectate";
  roomId: string;
}

type ClientMessage = JoinMessage | SpectateMessage;

function parseJoin(m: any): JoinMessage | null {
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
  return null;
}

function parseSpectate(m: any): SpectateMessage | null {
  if (m?.type === "spectate" && typeof m.roomId === "string" && m.roomId) {
    return m as SpectateMessage;
  }
  return null;
}

function parseMessage(raw: string): ClientMessage | null {
  let m: any;
  try {
    m = JSON.parse(raw);
  } catch {
    return null;
  }
  return parseJoin(m) ?? parseSpectate(m);
}

function send(connection: Connection, payload: unknown): void {
  connection.send(JSON.stringify(payload), false);
}

function reject(connection: Connection, reason: string): void {
  send(connection, { type: "error", reason });
  connection.close();
}

type Session =
  | { kind: "player"; roomId: string; sessionId: string }
  | { kind: "spectator"; roomId: string };

/** Context for message handlers */
interface ConnectionContext {
  roomHandler: RoomHandler;
  connection: Connection;
  /** Necessary to prevent it from timing out */
  setSession(session: Session): void;
}

/** Handles a player joining a room */
function handleJoin({ roomHandler, connection, setSession }: ConnectionContext, msg: JoinMessage): void {
  const result = roomHandler.addPlayer(msg.roomId, {
    name: msg.name.trim(),
    rank: msg.rank,
    color: msg.color,
    socket: connection,
  });

  if (!result.ok) {
    reject(connection, result.reason);
    return;
  }

  setSession({ kind: "player", roomId: msg.roomId, sessionId: result.player.sessionId });
  if (msg.reservationId) roomHandler.releaseReservation(msg.roomId, msg.reservationId);

  const ready = roomHandler.startGameIfReady(msg.roomId);

  send(connection, {
    type: "joined",
    sessionId: result.player.sessionId,
    ready: ready
  });

  if (ready) notifyGameStarted(roomHandler, msg.roomId, connection);
}

/** Notify all other players the game is starting */
function notifyGameStarted(roomHandler: RoomHandler, roomId: string, joiner: Connection): void {
  for (const player of roomHandler.getPlayers(roomId)) {
    if (player.socket !== joiner) send(player.socket, { type: "ready" });
  }

  for (const spectator of roomHandler.getSpectators(roomId)) {
    send(spectator, { type: "ready" });
  }
}

/** Handle spectator joining the room */
function handleSpectate({ roomHandler, connection, setSession }: ConnectionContext, msg: SpectateMessage): void {
  const result = roomHandler.addSpectator(msg.roomId, connection);
  if (!result.ok) {
    reject(connection, result.reason);
    return;
  }

  setSession({ kind: "spectator", roomId: msg.roomId });
  send(connection, {
    type: "spectating",
    ready: result.ready
  });
}

function leaveRoom(roomHandler: RoomHandler, connection: Connection, session: Session | null): void {
  if (session?.roomId) {
    roomHandler.removeClient(session.roomId, connection);
  }
}

/** Creates the web server that handles the room joining */
export function createWebServer(roomHandler: RoomHandler): LogicalServer {
  return {
    accept(connection): ConnectionListener {
      let session: Session | null = null;

      // drop connections that identified but never join or spectate
      const joinTimeout = setTimeout(() => {
        if (!session) connection.close();
      }, JOIN_TIMEOUT_MS);

      const ctx: ConnectionContext = {
        roomHandler,
        connection,
        setSession(s) {
          session = s;
          clearTimeout(joinTimeout);
        },
      };

      return {
        onMessage(raw) {
          if (session) return;

          const msg = parseMessage(raw);
          if (!msg) {
            send(connection, { type: "error", reason: "INVALID_JOIN_MESSAGE" });
            return;
          }

          switch (msg.type) {
            case "join":
              handleJoin(ctx, msg);
              break;
            case "spectate":
              handleSpectate(ctx, msg);
              break;
          }
        },

        onClose() {
          clearTimeout(joinTimeout);
          leaveRoom(roomHandler, connection, session);
        },
      };
    },
  };
}