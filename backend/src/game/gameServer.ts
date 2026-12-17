import { Game, Ninja, type PenguinInfo } from './game.js';
import type { Client } from '../servers/swfServer.js';

export interface Context {
  client: Client;
  seat: number;
  game: Game;
  send: (n: Client | null, msg: string, ...args: Array<string | number>) => void;
}

export type HandlerFunction = (ctx: Context, ...args: Array<string>) => void;

export class GameServer {
  private handlers: Map<string, HandlerFunction>;
  private seats = new Map<Client, number>();
  private clients = new Map<number, Client>();
  private spectators = new Set<Client>();
  private game: Game;
  private canceled = false;

  constructor(
    handlers: Array<[string, HandlerFunction]>,
    penguins: [PenguinInfo, PenguinInfo],
    deck: number[],
    onWin: (winner: string) => void
  ) {
    this.handlers = new Map(handlers);
    this.game = new Game(penguins[0], penguins[1], deck, (n: Ninja) => {
      onWin(n.info.name);
    });
  }

  /**
   * Puts a client in a seat (0 or 1)
   * Replaces previous one
   */
  public attach(client: Client, seat: number) {
    const previous = this.clients.get(seat);
    if (previous !== undefined && previous !== client) {
      this.seats.delete(previous);
    }
    this.seats.set(client, seat);
    this.clients.set(seat, client);
  }

  public attachSpectator(client: Client) {
    this.spectators.add(client);
  }

  public detach(client: Client) {
    const seat = this.seats.get(client);
    this.seats.delete(client);
    this.spectators.delete(client);
    // only free seat it if it's still this client's
    if (seat !== undefined && this.clients.get(seat) === client) {
      this.clients.delete(seat);
    }
  }

  public handle(client: Client, data: string) {
    const seatNumber = this.seats.get(client);
    if (seatNumber === undefined && !this.spectators.has(client)) {
      throw new Error('Client is not attached to this game');
    }

    const array = data.split('%');
    if (array.length < 2 || array[0] != 'xt') {
      throw new Error('Invalid message');
    }

    const handler = this.handlers.get(array[1]);

    if (handler === undefined) {
      throw new Error('Unhandled');
    }

    const ctx: Context = {
      client,
      seat: seatNumber ?? -1,
      game: this.game,
      send: (n, msg, ...args) => {
        const clients = n === null ? [...this.seats.keys(), ...this.spectators.keys()] : [n];
        console.log('Sending: ', msg, args);
        clients.forEach(c => {
          c.send([msg, ...args].join('%'));
        })
      }
    };

    handler(ctx, ...array.slice(2));
  }

  public isFinished() {
    return this.game.isFinished() || this.canceled;
  }

  public forceSetFinished() {
    this.canceled = true;
  }
}