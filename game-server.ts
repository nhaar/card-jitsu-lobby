import { Game } from "./game";
import { Client } from "./server";

export interface Context {
  client: Client;
  seat: number;
  game: Game;
}

export type HandlerFunction = (ctx: Context, ...args: Array<string>) => void;

export class GameServer {
  private handlers: Map<string, HandlerFunction>;
  private seats = new Map<Client, number>();
  private game: Game;
  
  constructor(handlers: Array<[string, HandlerFunction]>) {
    this.handlers = new Map(handlers);
    this.game = new Game({
      name: 'Rockhopper',
      color: 5,
      rank: 2
    }, {
      name: 'Gary',
      color: 1,
      rank: 9
    });
  }

  public handle(client: Client, data: string) {
    const seatNumber = this.seats.get(client);
    if (seatNumber === undefined) {
      const targetSeatNumber = Number(data);
      if (!Number.isNaN(targetSeatNumber)) {
        this.seats.set(client, targetSeatNumber);
      } else {
        throw new Error('First message received is not a number');
      }

      return;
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
      seat: seatNumber,
      game: this.game
    };

    handler(ctx, ...array.slice(2));
  }
}