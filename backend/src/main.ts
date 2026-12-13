import { RoomHandler } from "./roomHandler.js";
import { setupHttpServer } from "./httpServer.js";
import { HTTP_PORT, WS_PORT } from "./env.js";
import { ConnectionRouter } from "./net/connectionRouter.js";
import { createWebServer } from "./servers/webServer.js";
import { createSwfServer, placeholderSwfHandler } from "./servers/swfServer.js";
import { startSocketServer } from "./net/socketServer.js";

function main(): void {
  const roomHandler = new RoomHandler();

  setupHttpServer(roomHandler, HTTP_PORT).then(() => console.log(`HTTP server listening on :${HTTP_PORT}`));

  const router = new ConnectionRouter({
    web: createWebServer(roomHandler),
    swf: createSwfServer(placeholderSwfHandler),
  });
  startSocketServer(router, WS_PORT);
}

main();