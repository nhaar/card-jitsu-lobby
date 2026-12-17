import type { HandlerFunction, Context } from "./gameServer.js";

import { COLOR_DISCARD_POWER_CARDS, ELEMENT_BLOCK_POWER_CARDS, ELEMENT_DISCARD_POWER_CARDS, Ninja, ON_PLAYED_POWER_CARDS, SELF_EFFECT_POWER_CARDS } from "./game.js";

const GAME_FINISHED_TIMER_MS = 10_000;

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
    ctx.send(null, 'zm', 'deal', ctx.seat, ...cards);
}

function handlePick(ctx: Context, sessionId: number) {
    const ninja = ctx.game.getNinja(ctx.seat);
    const opponent = ctx.game.getOther(ctx.seat);

    ninja.choose(sessionId);
    ctx.send(null, 'zm', 'pick', ctx.seat, sessionId);

    if (opponent.hasChosen()) {
        const winner = ctx.game.judgeWinner();

        const winningHand = ctx.game.getWinningHand();

        const ninjas = [ninja, opponent];

        ninjas.forEach((n) => {
            const otherN = ctx.game.getOther(n.seat);
            const chosenCard = ctx.game.getCard(n.getChosen());

            if (ON_PLAYED_POWER_CARDS.has(chosenCard.powerId) || (chosenCard.powerId > 0 && n.seat === winner)) {
                const cardsToDiscard: number[] = [];
                if (chosenCard.powerId === 1) {
                    ctx.game.setValueSwap();
                } else if (chosenCard.powerId === 2) {
                    ctx.game.alterModifier(n.seat, 2);
                } else if (chosenCard.powerId === 3) {
                    ctx.game.alterModifier(otherN.seat, -2);
                }

                const colorToDiscard = COLOR_DISCARD_POWER_CARDS[chosenCard.powerId];
                if (colorToDiscard !== undefined) {
                    Object.values(otherN.getScores()).forEach((cards) => {
                        cards.forEach((sessionId) => {
                        if (ctx.game.getCard(sessionId).color === colorToDiscard) {
                            cardsToDiscard.push(sessionId);
                        }
                        })
                    });
                    otherN.removeCards(cardsToDiscard);
                }
                const elementToDiscard = ELEMENT_DISCARD_POWER_CARDS[chosenCard.powerId];
                if (elementToDiscard !== undefined) {
                const cards = otherN.getScores()[elementToDiscard];
                const last = cards[cards.length - 1];
                cardsToDiscard.push(last);
                otherN.removeCards(cardsToDiscard);
                }

                // element blocking
                const elementToBlock = ELEMENT_BLOCK_POWER_CARDS[chosenCard.powerId];
                if (elementToBlock !== undefined) {
                    otherN.blockElement(elementToBlock);
                }

                const [sender, recipient] =  SELF_EFFECT_POWER_CARDS.has(chosenCard.powerId) ? [n.seat, n.seat] : [n.seat, otherN.seat];
                ctx.send(null, 'zm', 'power', sender, recipient, chosenCard.powerId, ...cardsToDiscard);
            }
            n.unchoose();
        });

        ctx.send(null, 'zm', 'judge', winner);

        if (winningHand !== undefined) {
            ctx.send(null, 'czo', 0, winningHand.seat, ...winningHand.cards);
            setTimeout(() => {
                ctx.game.onWin(ctx.game.getNinja(winningHand.seat));
            }, GAME_FINISHED_TIMER_MS);
        }
    }
}

function handleMove(ctx: Context, ...args: Array<string | number>) {
    // IGNORE ALL SPECTATORS
    if (ctx.seat === -1) {
        return;
    }
    const action = args[0];
    switch (action) {
        case 'deal':
            handleDeal(ctx, Number(args[1]));
            break;
        case 'pick':
            handlePick(ctx, Number(args[1]));
            break;
    }
}

export const gameHandlers: Array<[string, HandlerFunction]> = [
    ['gz', handleEnterGame],
    ['uz', handleUpdateSeats],
    ['zm', handleMove]
];