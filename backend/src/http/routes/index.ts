import type { RoomHandler } from "../../roomHandler.js";
import type { Router } from "../router.js";
import { registerRoomRoutes } from "./roomRoutes.js";

/** Route dependencies for a module */
export interface RouteDeps {
  roomHandler: RoomHandler;
}

/** Place where new modules are wired */
export function registerRoutes(router: Router, deps: RouteDeps): void {
  registerRoomRoutes(router, deps.roomHandler);
}