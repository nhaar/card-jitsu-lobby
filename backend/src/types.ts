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
  readonly id: string;
  /** Players with websocket connection keyed by sessionId */
  readonly players: Map<string, Player>;
  readonly spectators: Set<Connection>;
  gameServer: GameServer | null;
  readonly music: string;
}
