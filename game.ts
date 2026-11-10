import { Card, CARDS } from "./cards";

interface PenguinInfo {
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

export class Ninja {
  public readonly info: PenguinInfo;
  public readonly hand: Hand;
  public readonly seat: number;
  private cardsOnHand: number[] = [];
  private sessionToCard = new Map<number, number>();

  constructor(info: PenguinInfo, seat: number) {
    this.info = info;
    this.seat = seat;
    this.hand = new Hand([1, 6, 9, 14, 17, 20, 22, 23, 26, 73, 89, 81]);
  }

  draw(id: number): number {
    this.cardsOnHand.push(id);
    const cardId = this.hand.draw();
    this.sessionToCard.set(id, cardId);
    return cardId;
  }
}

export class Game {
  private n1: Ninja;
  private n2: Ninja;
  private highestId = 0;
  private cards = new Map<number, Card>();

  constructor(p1: PenguinInfo, p2: PenguinInfo) {
    this.n1 = new Ninja(p1, 0);
    this.n2 = new Ninja(p2, 1);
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
}