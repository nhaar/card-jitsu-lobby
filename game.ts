interface PenguinInfo {
    name: string;
    color: number;
    rank: number;
}

export class Game {
    private p1: PenguinInfo;
    private p2: PenguinInfo;

    constructor(p1: PenguinInfo, p2: PenguinInfo) {
        this.p1 = p1;
        this.p2 = p2;
    }

    public get players() {
        return [this.p1, this.p2];
    }
}