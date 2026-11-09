import { Context, HandlerFunction } from "./game-server";
import { Client } from "./server";

function send(client: Client, type: string, ...args: Array<string | number>) {
    console.log('Sending: ', type, args);
    client.send([type, ...args].join('%'));
}

function handleEnterGame(ctx: Context) {
    const PLAYER_COUNT = 2;
    const info = ctx.game.players[ctx.seat];
    send(ctx.client, 'gz', PLAYER_COUNT, PLAYER_COUNT);
    send(ctx.client, 'jz', ctx.seat, info.name, info.color, info.rank);
}

function handleUpdateSeats(ctx: Context) {
    send(ctx.client, 'uz', ...ctx.game.players.map(({ name, color, rank }, i) => [i, name, color, rank].join('|')));
    send(ctx.client, 'sz');
}

export const handlers: Array<[string, HandlerFunction]> = [
    ['gz', handleEnterGame],
    ['uz', handleUpdateSeats]
];