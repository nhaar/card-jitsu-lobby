import { Context, HandlerFunction } from "./game-server";

function handleEnterGame(ctx: Context) {
    console.log('Handling enter game');
}

export const handlers: Array<[string, HandlerFunction]> = [
    ['gz', handleEnterGame]
];