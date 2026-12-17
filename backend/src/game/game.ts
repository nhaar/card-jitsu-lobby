import { Card, CardColor, CardElement, CARDS } from "./cards.js";

export interface PenguinInfo {
  name: string;
  color: number;
  rank: number;
}

function randomInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1) + min);
}

class Hand {
  private _canDrawCards: number[];
  private _cantDrawCards: number[];
  
  constructor(cards: number[]) {
    this._canDrawCards = [...cards];
    this._cantDrawCards = [];
  }

  draw(): number {
    if (this._canDrawCards.length === 0) {
      this._canDrawCards = this._cantDrawCards;
      this._cantDrawCards = [];
    }
    if (this._canDrawCards.length === 0) {
      throw new Error('Cannot draw a card while every card is held');
    }
    const index = randomInt(0, this._canDrawCards.length - 1);
    return this._canDrawCards.splice(index, 1)[0];
  }

  discard(card: number): void {
    this._cantDrawCards.push(card);
  }
}

export function iterateEntries<Key extends string, Value>(obj: Partial<Record<Key, Value>> | Record<Key, Value>, callback: (key: Key, value: Value) => void) {
  Object.entries(obj).forEach((pair) => {
    const [key, value] = pair;
    callback(key as Key, value as Value);
  });
}

export class Ninja {
  public readonly info: PenguinInfo;
  public readonly hand: Hand;
  public readonly seat: number;
  private cardsOnHand: number[] = [];
  private chosen: number | null = null;
  private sessionToCard = new Map<number, number>();
  private scores: Record<CardElement, number[]> = {
      'f': [],
      'w': [],
      's': []
    };
  private blockedElement: CardElement | null = null;

  constructor(info: PenguinInfo, seat: number, deck: number[]) {
    this.info = info;
    this.seat = seat;
    this.hand = new Hand([...deck]);
  }

  draw(id: number): number {
    this.cardsOnHand.push(id);
    const cardId = this.hand.draw();
    this.sessionToCard.set(id, cardId);
    return cardId;
  }

  choose(id: number): void {
    const cardId = this.sessionToCard.get(id);
    if (cardId === undefined) {
      throw new Error('Couldn\'t find card');
    }
    this.sessionToCard.delete(id);
    this.hand.discard(cardId);
    this.chosen = id;
    this.cardsOnHand = this.cardsOnHand.filter(i => i !== id);
  }

  hasChosen() {
    return this.chosen !== null;
  }

  public getChosen() {
    if (this.chosen === null) {
      throw new Error('Has not chosen card');
    }
    return this.chosen;
  }

  score(element: CardElement, id: number): void {
    this.scores[element].push(id);
  }

  unblockElement() {
    this.blockedElement = null;
  }

  blockElement(element: CardElement) {
    this.blockedElement = element;
  }

  unchoose() {
    this.chosen = null;
  }

  getScores() {
    return this.scores;
  }

  removeCards(cards: number[]): void {
    const toDiscard = new Set(cards);
    iterateEntries(this.scores, (element, cards) => {
      this.scores[element] = cards.filter((id) => !toDiscard.has(id));
    });
  }
}



const REPLACEMENT_POWER_CARDS: Record<number, [CardElement, CardElement] | undefined> = {
  16: ['w', 'f'],
  17: ['s', 'w'],
  18: ['f', 's']
};

export const RULES: Record<CardElement, CardElement> = {
  'f': 's',
  'w': 'f',
  's': 'w'
};

export const COLOR_DISCARD_POWER_CARDS: Record<number, CardColor | undefined> = {
  7: 'r',
  8: 'b',
  9: 'g',
  10: 'y',
  11: 'o',
  12: 'p'
};

export const ON_PLAYED_POWER_CARDS = new Set([1, 16, 17, 18]);

export const ELEMENT_DISCARD_POWER_CARDS: Record<number, CardElement | undefined> = {
  4: 's',
  5: 'w',
  6: 'f'
};

export const ELEMENT_BLOCK_POWER_CARDS: Record<number, CardElement | undefined> = {
  13: 's',
  14: 'f',
  15: 'w'
};

export const SELF_EFFECT_POWER_CARDS = new Set([2]);

export function getWinner(firstElement: CardElement, secondElement: CardElement, firstValue: number, secondValue: number): -1 | 0 | 1 {
  if (firstElement === secondElement) {
    if (firstValue === secondValue) {
      return -1;
    } else {
      if (firstValue > secondValue) {
        return 0;
      } else {
        return 1;
      }
    }
  } else if (RULES[firstElement] === secondElement) {
    return 0;
  } else {
    return 1;
  }
}

export class Game {
  private n1: Ninja;
  private n2: Ninja;
  private highestId = 0;
  private cards = new Map<number, Card>();
  private valueModifier: [number, number] = [0, 0];
  private swapValue: boolean = false;
  public readonly onWin: (winner: Ninja) => void;
  private finished = false;

  constructor(
    p1: PenguinInfo,
    p2: PenguinInfo,
    deck: number[],
    onWin: (winner: Ninja) => void
  ) {
    this.n1 = new Ninja(p1, 0, deck);
    this.n2 = new Ninja(p2, 1, deck);
    this.onWin = (winner: Ninja) => {
      this.finished = true;
      onWin(winner);
    };
  }

  public get players() {
    return [this.n1, this.n2];
  }

  draw(ninja: Ninja): string {
    this.highestId++;
    const card = ninja.draw(this.highestId) ?? -1;
    const cardInfo = CARDS.getStrict(card);
    this.cards.set(this.highestId, cardInfo);
    return `${this.highestId}|${[
    cardInfo.id,
    cardInfo.element,
    cardInfo.value,
    cardInfo.color,
    cardInfo.powerId
    ].join('|')}`;
  }

  public deal(seat: number, amount: number) {
    const ninja = seat == 0 ? this.n1 : this.n2;
    return new Array(amount).fill(null).map(() => this.draw(ninja));
  }

  public getNinja(seat: number) {
    if (seat === -1) {
      throw new Error('Fetching spectator ninja');
    }
    return this.players[seat];
  }

  public getOther(seat: number) {
    if (seat === -1) {
      throw new Error('Fetching spectator ninja');
    }

    return this.players[(seat + 1) % 2];
  }

  private removeColorDuplicates(cards: number[]) {
    const colors = new Set<CardColor>();
    const noDuplicates: number[] = [];
    cards.forEach(card => {
      const color = this.getCard(card).color;
      if (!colors.has(color)) {
        noDuplicates.push(card);
        colors.add(color);
      }
    })
    return noDuplicates;
  }

  public setValueSwap() {
    this.swapValue = true;
  }

  public alterModifier(seat: number, delta: number) {
    this.valueModifier[seat] += delta;
  }

  public getWinningHand(): {
    seat: number;
    cards: number[];
    oneElement: boolean;
  } | undefined {
    let i = 0;
    for (const ninja of this.players) {

      // check for elemental win
      for (const [_, cards] of Object.entries(ninja.getScores())) {
        const noDupe = this.removeColorDuplicates(cards);
        if (noDupe.length >= 3) {
          return {
            seat: i,
            cards: noDupe.slice(0, 3),
            oneElement: true
          }
        }
      }
  
      // check for all elements win
      const combos = Array.from(Object.values(ninja.getScores()).map(set => [...set])).reduce<number[][]>((acc, current) => {
        return acc.flatMap(a => current.map(b => [...a, b]));
      }, [[]]);
  
      for (const combo of combos) {
        const noDupes = this.removeColorDuplicates(combo);
        if (noDupes.length >= 3) {
          return {
            seat: i,
            cards: noDupes.slice(0, 3),
            oneElement: false
          }
        }
      }
      
      i++;
    }
    return undefined;
  }

  public getCard(sessionId: number): Card {
    const card = this.cards.get(sessionId);
    if (card === undefined) {
      throw new Error('Invalid card id');
    }
    return card;
  }

  public judgeWinner(): number {
    const cards = this.players.map((n) => n.getChosen());
    const cardInfo = cards.map(id => this.getCard(id));
    const elements = cardInfo.map((c) => c.element);

    // applying element replacement from powercards
    cardInfo.forEach((card, i) => {
      const replacement = REPLACEMENT_POWER_CARDS[card.powerId];
      if (replacement !== undefined) {
        const [original, target] = replacement;
        const other = (i + 1) % 2;
        if (elements[other] === original) {
          elements[other] = target;
        }
      }
    });
    const [firstElement, secondElement] = elements;

    // adding modifier from power cards
    let [firstValue, secondValue] = cardInfo.map((card, i) => card.value + this.valueModifier[i]);
    this.valueModifier = [0, 0];
    if (this.swapValue) {
      [firstValue, secondValue] = [secondValue, firstValue];
    }

    const winIndex = getWinner(firstElement, secondElement, firstValue, secondValue);

    if (winIndex !== -1) {
      this.players[winIndex].score(cardInfo[winIndex].element, cards[winIndex]);
    }

    // resetting effects
    if (this.swapValue) {
      this.swapValue = false;
    }
    this.players.forEach(n => n.unblockElement());

    return winIndex;
  }

  public isFinished() {
    return this.finished;
  }
}