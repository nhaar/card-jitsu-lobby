import { randomUUID } from "node:crypto";
import type { Connection } from "./net/connection.js";
import type { Player, Room } from "./types.js";
import type { PenguinInfo } from "./game/game.js";
import { GameServer, type HandlerFunction } from "./game/gameServer.js";
import { gameHandlers as defaultGameHandlers } from "./game/handlers.js";
import type { Client } from "./servers/swfServer.js";
import { CARDS, STARTER_DECK } from "./game/cards.js";

export const MAX_PLAYERS = 2;
export const DEFAULT_ROOM_ID = "room-1";

type TerminationReasonAbrupt = "DELETED" | "CANCELED";
type TerminationReasonFinished = "FINISHED";

/** Message that is sent to web sockets upon the room being closed */
type TerminationMessage = {
  type: "terminated";
  reason: TerminationReasonAbrupt;
} | {
  type: "terminated";
  reason: TerminationReasonFinished;
  winner: string;
}; 

export interface NewPlayerData {
  name: string;
  rank: number;
  color: number;
  socket: Connection;
}

type CantJoinError = "ROOM_NOT_FOUND" | "ROOM_FULL" | "NAME_TAKEN";

export type AddPlayerResult =
  | { ok: true; player: Player }
  | { ok: false; reason: CantJoinError };

export type AddSpectatorResult =
  | { 
    ok: true;
    /** whether the room's game has already started */
    ready: boolean 
  }
  | { ok: false; reason: "ROOM_NOT_FOUND" };

export type AttachSwfClientResult =
  | { ok: true }
  | { ok: false; reason: "ROOM_NOT_FOUND" | "SESSION_NOT_FOUND" | "GAME_NOT_STARTED" };

/** Fisher-Yates shuffle (returns a new array). */
function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

export class ValidDeck {
  public static readonly MIN: number = 5;

  private constructor(private deck: number[]) {}

  /** Returns null if the deck has too few valid cards */
  public static buildDeck(deck: number[]): ValidDeck | null {
    deck = deck.filter(n => CARDS.get(n) !== undefined);
    if (deck.length < ValidDeck.MIN) {
      return null;
    }
    return new ValidDeck(deck);
  }

  public getCards(): number[] {
    return [...this.deck];
  }
}

export class RoomHandler {
  private rooms = new Map<string, Room>();
  /** map client -> their game */
  private swfGames = new Map<Client, GameServer>();
  private gamesToRooms = new Map<GameServer, Room>();
  /** Game message handlers */
  private gameHandlers: Array<[string, HandlerFunction]>;
  public deck: ValidDeck = ValidDeck.buildDeck(STARTER_DECK) as ValidDeck;

  constructor(gameHandlers: Array<[string, HandlerFunction]> = defaultGameHandlers) {
    this.gameHandlers = gameHandlers;
  }

  createRoom(name: string): boolean {
    if (this.rooms.has(name)) {
      return false;
    }
    this.rooms.set(name, this.buildRoom(name));
    return true;
  }

  /**
   * Frees room from memory and notify clients of the reason
   * Returns true if room existed
   */
  private cleanRoom(name: string, message: TerminationMessage): boolean {
    const room = this.rooms.get(name);
    if (!room) return false;

    this.rooms.delete(name);
    
    const webConnections = [...[...room.players.values()].map((p) => p.socket), ...room.spectators];

    for (const connection of webConnections) {
      connection.terminate(JSON.stringify(message));
    }
    
    for (const [client, game] of this.swfGames) {
      // .close() has the responsibility of freeing from memory
      if (game === room.gameServer) client.close();
    }

    if (room.gameServer) {
      this.gamesToRooms.delete(room.gameServer);
    }

    return true;
  }

  /**
   * Deletes a room and frees everything from memory
   * Returns false if the room doesn't exist
   */
  deleteRoom(name: string): boolean {
    return this.cleanRoom(name, { type: "terminated", reason: "DELETED" });
  }

  getRoomInfo() {
    return {
      rooms: [...this.rooms.entries()].map(([room, info]) => ({
      name: room,
      players: info.players.size,
      inProgress: info.gameServer !== null,
      spectators: info.spectators.size
    }))};
  }

  getRoom(roomId: string): Room | undefined {
    return this.rooms.get(roomId);
  }

  getPlayers(roomId: string): Player[] {
    const room = this.rooms.get(roomId);
    return room ? [...room.players.values()] : [];
  }

  /**
   * Starts the room's game once it is full: seats the players randomly (0 or 1)
   * and creates the room's GameServer. Returns true if the game is running,
   * including when it was already started (seats are never reshuffled).
   */
  startGameIfReady(roomId: string): boolean {
    const room = this.rooms.get(roomId);
    if (!room) return false;
    if (room.gameServer) return true;
    if (room.players.size < MAX_PLAYERS) return false;

    const seated = shuffle([...room.players.values()]);
    seated.forEach((player, seat) => {
      player.seat = seat;
    });

    const penguins = seated.map((p): PenguinInfo => ({
      name: p.name,
      rank: p.rank,
      color: p.color
    }));
    room.gameServer = new GameServer(
      this.gameHandlers,
      [penguins[0], penguins[1]],
      this.deck.getCards(),
      (winner: string) => {
        this.cleanRoom(room.id, { type: "terminated", reason: "FINISHED", winner });
      }
    );
    this.gamesToRooms.set(room.gameServer, room);
    return true;
  }

  checkAvailable(roomId: string): true | CantJoinError {
    const room = this.rooms.get(roomId);
    if (!room) return 'ROOM_NOT_FOUND';
    if (room.players.size >= MAX_PLAYERS) return 'ROOM_FULL';
    return true;
  }

  /**
   * Adds a player to a room and generates their unique sessionId
   */
  addPlayer(roomId: string, data: NewPlayerData): AddPlayerResult {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, reason: "ROOM_NOT_FOUND" };
    if (room.players.size >= MAX_PLAYERS) return { ok: false, reason: "ROOM_FULL" };
    if (this.isNameTaken(roomId, data.name)) return { ok: false, reason: "NAME_TAKEN" };

    const player: Player = {
      sessionId: randomUUID(),
      name: data.name,
      rank: data.rank,
      color: data.color,
      socket: data.socket,
      seat: -1
    };
    room.players.set(player.sessionId, player);
    return { ok: true, player };
  }

  removeClient(roomId: string, connection: Connection): void {
    const room = this.rooms.get(roomId);
    if (room) {
      room.players.forEach((p, session) => {
        if (p.socket === connection) {
          room.players.delete(session);
        }
      });
    }
    this.rooms.get(roomId)?.spectators.delete(connection);
  }

  addSpectator(roomId: string, connection: Connection): AddSpectatorResult {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, reason: "ROOM_NOT_FOUND" };

    room.spectators.add(connection);
    return { ok: true, ready: room.gameServer !== null };
  }

  getSpectators(roomId: string): Connection[] {
    const room = this.rooms.get(roomId);
    return room ? [...room.spectators] : [];
  }

  private buildRoom(id: string): Room {
    return { id, players: new Map(), spectators: new Set(), gameServer: null };
  }

  /**
   * Seat the client to the respective seat in the game server
   * 
   * If the session given is null, then it attaches as a spectator
   */
  attachSwfClient(roomId: string, sessionId: string | null, client: Client): AttachSwfClientResult {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, reason: "ROOM_NOT_FOUND" };

    if (!room.gameServer) return { ok: false, reason: "GAME_NOT_STARTED" };

    if (sessionId !== null) {
      const player = room.players.get(sessionId);
      if (!player) return { ok: false, reason: "SESSION_NOT_FOUND" };

      const seat = player.seat;
      if (seat === undefined) return { ok: false, reason: "GAME_NOT_STARTED" };

      room.gameServer.attach(client, seat);
    } else {
      room.gameServer.attachSpectator(client);
    }

    this.swfGames.set(client, room.gameServer);
    return { ok: true };
  }

  /**
   * Routes a message from a SWF client to its game
   */
  handleSwfMessage(client: Client, data: string): void {
    const gameServer = this.swfGames.get(client);
    if (!gameServer) {
      console.warn("[game] message from a client that is not attached to a game:", data);
      return;
    }

    try {
      gameServer.handle(client, data);
    } catch (err) {
      console.error("[game] error while handling message:", data, err);
    }
  }

  detachSwfClient(client: Client): void {
    const gameServer = this.swfGames.get(client);
    if (!gameServer) return;
    gameServer.detach(client);
    this.swfGames.delete(client);
  }

  cancelIfInGame(client: Client): void {
    const gameServer = this.swfGames.get(client);
    if(gameServer && !gameServer.isFinished()) {
      const room = this.gamesToRooms.get(gameServer)?.id;
      // force set to prevent a loop
      gameServer.forceSetFinished();
      if (room !== undefined) {
        this.cleanRoom(room, { type: "terminated", reason: "CANCELED" });
      }
    }
  }

  public isNameTaken(roomId: string, name: string): boolean {
    const room = this.rooms.get(roomId);
    if (room) {
      for (const player of room.players.values()) {
        if (player.name === name) {
          return true;
        }
      }
    }

    return false;
  }
}