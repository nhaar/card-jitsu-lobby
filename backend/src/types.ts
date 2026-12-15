import type { Connection } from "./net/connection.js";
import type { GameServer } from "./game/gameServer.js";

export interface Player {
  sessionId: string;
  name: string;
  rank: number;
  color: number;
  socket: Connection;
  seat: number;
}

export interface Room {
  id: string;
  /** Players with websocket connection keyed by sessionId */
  players: Map<string, Player>;
  /** reservationId -> expiry timestamp (ms) */
  reservations: Map<string, number>;
  spectators: Set<Connection>;
  gameServer: GameServer | null;
}
