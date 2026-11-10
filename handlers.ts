import { Context, HandlerFunction } from "./game-server";

function handleEnterGame(ctx: Context) {
    const PLAYER_COUNT = 2;
    const info = ctx.game.players[ctx.seat].info;
    ctx.send(ctx.client, 'gz', PLAYER_COUNT, PLAYER_COUNT);
    ctx.send(ctx.client, 'jz', ctx.seat, info.name, info.color, info.rank);
}

function handleUpdateSeats(ctx: Context) {
    ctx.send(ctx.client, 'uz', ...ctx.game.players.map(({ info }, i) => [i, info.name, info.color, info.rank].join('|')));
    ctx.send(ctx.client, 'sz');
}

function handleDeal(ctx: Context, amount: number) {
    const cards = ctx.game.deal(ctx.seat, amount);
    ctx.send(ctx.game.players, 'zm', 'deal', ctx.seat, ...cards);
}

function handleMove(ctx: Context, ...args: Array<string | number>) {
    const action = args[0];
    switch (action) {
        case 'deal':
            handleDeal(ctx, Number(args[1]));
            break;
    }
}

export const handlers: Array<[string, HandlerFunction]> = [
    ['gz', handleEnterGame],
    ['uz', handleUpdateSeats],
    ['zm', handleMove]
];