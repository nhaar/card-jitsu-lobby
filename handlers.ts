import { Context, HandlerFunction } from "./game-server";
import { Client } from "./server";

function send(client: Client, type: string, ...args: Array<string | number>) {
    client.send([type, ...args].join('%'));
}

function handleEnterGame(ctx: Context) {
    const PLAYER_COUNT = 2;
    send(ctx.client, 'gz', PLAYER_COUNT, PLAYER_COUNT);
    send(ctx.client, 'jz', ctx.seat, 'Ninja', 1, 9);
}

export const handlers: Array<[string, HandlerFunction]> = [
    ['gz', handleEnterGame]
];