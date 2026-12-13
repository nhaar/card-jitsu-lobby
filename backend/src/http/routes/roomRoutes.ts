import type { RoomHandler } from "../../roomHandler.js";
import type { Router } from "../router.js";
import { requireString } from "../validation.js";

export function registerRoomRoutes(router: Router, roomHandler: RoomHandler): void {
  router.post("/reserve", async (ctx) => {
    const body = await ctx.readJson();
    const roomId = requireString(body, "roomId");

    const result = roomHandler.reserveSeat(roomId);
    if (result.ok) {
      ctx.json(200, {
        success: true,
        reservationId: result.reservationId,
        expiresAt: result.expiresAt,
      });
    } else {
      ctx.json(result.reason === "ROOM_NOT_FOUND" ? 404 : 409, {
        success: false,
        reason: result.reason,
      });
    }
  });
}