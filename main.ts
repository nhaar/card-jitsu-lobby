import { GameServer } from "./game-server";
import { handlers } from "./handlers";
import { setupServer } from "./server";

function main() {
    const gameServer = new GameServer(handlers);
    setupServer((client, data) => gameServer.handle(client, data));
}

main();