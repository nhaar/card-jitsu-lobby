import { randomUUID } from "node:crypto";
import type { Connection } from "./net/connection.js";
import type { Player, Room } from "./types.js";

export const MAX_PLAYERS = 2;
export const RESERVATION_TTL_MS = 30_000;
export const DEFAULT_ROOM_ID = "room-1";

export interface NewPlayerData {
  name: string;
  rank: number;
  color: number;
  socket: Connection;
}

export type AddPlayerResult =
  | { ok: true; player: Player }
  | { ok: false; reason: "ROOM_NOT_FOUND" | "ROOM_FULL" };

export type ReserveResult =
  | { ok: true; reservationId: string; expiresAt: number }
  | { ok: false; reason: "ROOM_NOT_FOUND" | "ROOM_FULL" };

export class RoomHandler {
  private rooms = new Map<string, Room>();

  constructor() {
    // hardcoded room until this is implemented
    this.rooms.set(DEFAULT_ROOM_ID, this.buildRoom(DEFAULT_ROOM_ID));
  }

  /** To be implemented later. */
  createRoom(): never {
    throw new Error("createRoom is not implemented yet");
  }

  getRoom(roomId: string): Room | undefined {
    return this.rooms.get(roomId);
  }

  getPlayers(roomId: string): Player[] {
    const room = this.rooms.get(roomId);
    return room ? [...room.players.values()] : [];
  }

  /**
   * Adds a player to a room and generates their unique sessionId.
   * Only checks actual players, NOT reservations.
   */
  addPlayer(roomId: string, data: NewPlayerData): AddPlayerResult {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, reason: "ROOM_NOT_FOUND" };
    if (room.players.size >= MAX_PLAYERS) return { ok: false, reason: "ROOM_FULL" };

    const player: Player = {
      sessionId: randomUUID(),
      name: data.name,
      rank: data.rank,
      color: data.color,
      socket: data.socket,
    };
    room.players.set(player.sessionId, player);
    return { ok: true, player };
  }

  removePlayer(roomId: string, sessionId: string): void {
    this.rooms.get(roomId)?.players.delete(sessionId);
  }

  /**
   * Attempts to "reserve" a room, which means see if there is an available slot
   * from the players who already joined or who signaled they want to join
   */
  reserveSeat(roomId: string): ReserveResult {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, reason: "ROOM_NOT_FOUND" };

    this.pruneExpiredReservations(room);
    if (room.players.size + room.reservations.size >= MAX_PLAYERS) {
      return { ok: false, reason: "ROOM_FULL" };
    }

    const reservationId = randomUUID();
    const expiresAt = Date.now() + RESERVATION_TTL_MS;
    room.reservations.set(reservationId, expiresAt);
    return { ok: true, reservationId, expiresAt };
  }

  releaseReservation(roomId: string, reservationId: string): void {
    this.rooms.get(roomId)?.reservations.delete(reservationId);
  }

  private pruneExpiredReservations(room: Room): void {
    const now = Date.now();
    for (const [id, expiresAt] of room.reservations) {
      if (expiresAt <= now) room.reservations.delete(id);
    }
  }

  private buildRoom(id: string): Room {
    return { id, players: new Map(), reservations: new Map() };
  }
}