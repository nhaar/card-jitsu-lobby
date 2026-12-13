import type { WebSocket } from "ws";

export interface Player {
  sessionId: string;
  name: string;
  rank: number;
  color: number;
  socket: WebSocket;
}

export interface Room {
  id: string;
  /** Players with websocket connection keyed by sessionId */
  players: Map<string, Player>;
  /** reservationId -> expiry timestamp (ms) */
  reservations: Map<string, number>;
}
