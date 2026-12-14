import type { LogicalServer } from "../net/connection.js";
import type { RoomHandler } from "../roomHandler.js";
import { createSwfServer } from "./swfServer.js";

/**
 * Create the SWF server wired to also handle the game messages
 */
export function createSwfGameServer(roomHandler: RoomHandler): LogicalServer {
  return createSwfServer(
    roomHandler,
    (client, data) => roomHandler.handleSwfMessage(client, data),
    (client) => roomHandler.detachSwfClient(client),
  );
}