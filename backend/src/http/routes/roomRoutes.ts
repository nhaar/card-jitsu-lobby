import type { RoomHandler } from "../../roomHandler.js";
import type { Router } from "../router.js";
import { requireString } from "../validation.js";

export function registerRoomRoutes(router: Router, roomHandler: RoomHandler): void {
  router.post("/check", async (ctx) => {
    const body = await ctx.readJson();
    const roomId = requireString(body, "roomId");

    const result = roomHandler.checkAvailable(roomId);
    if (result === true) {
      ctx.json(200, {
        success: true
      });
    } else {
      ctx.json(result === "ROOM_NOT_FOUND" ? 404 : 409, {
        success: false,
        reason: result,
      });
    }
  });
}