import { RoomHandler } from "./roomHandler.js";
import { setupHttpServer } from "./httpServer.js";
import { setupWebSocketServer } from "./websocketServer.js";
import { HTTP_PORT, WS_PORT } from "./env.js";

function main(): void {
  const roomHandler = new RoomHandler();

  setupHttpServer(roomHandler, HTTP_PORT).then(() => console.log(`HTTP server listening on :${HTTP_PORT}`));

  setupWebSocketServer(roomHandler, WS_PORT);
  console.log(`WebSocket server listening on :${WS_PORT}`);
}

main();
