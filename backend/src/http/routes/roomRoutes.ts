import { SECRET } from "../../env.js";
import { ValidDeck, type RoomHandler } from "../../roomHandler.js";
import type { Router } from "../router.js";
import { requireString } from "../validation.js";

export function registerRoomRoutes(router: Router, roomHandler: RoomHandler): void {
  router.post("/check", async (ctx) => {
    const body = await ctx.readJson();
    const roomId = requireString(body, "roomId");

    const result = roomHandler.checkAvailable(roomId);
    if (result === true) {
      const name = requireString(body, "name");
      if (roomHandler.isNameTaken(roomId, name)) {
        ctx.json(403, {
          success: false,
          reason: "NAME_TAKEN"
        });
      } else {
        ctx.json(200, {
          success: true
        });
      }
    } else {
      ctx.json(result === "ROOM_NOT_FOUND" ? 404 : 409, {
        success: false,
        reason: result
      });
    }
  });

  router.post('/create', async (ctx) => {
    const body = await ctx.readJson();
    const password = requireString(body, "secret");

    if (password === SECRET) {
      const name = requireString(body, "name");
      const music = requireString(body, "music");
      const added = roomHandler.createRoom(name, music);
      if (added) {
        ctx.json(200, {
          success: true
        });
      } else {
        ctx.json(409, {
          sucess: false,
          reason: "NAME_CONFLICT"
        });
      }
    } else {
      ctx.json(403, {
        success: false,
        reason: "INCORRECT_PASSWORD"
      });
    }
  });
  router.post('/info', async (ctx) => {
    const body = await ctx.readJson();
    const password = requireString(body, "secret");

    if (password === SECRET) {
        ctx.json(200, roomHandler.getRoomInfo());
    } else {
      ctx.json(403, {
        success: false,
        reason: "INCORRECT_PASSWORD"
      });
    }
  });
  router.post('/delete', async (ctx) => {
    const body = await ctx.readJson();
    const password = requireString(body, "secret");

    if (password === SECRET) {
      const name = requireString(body, "name");
      const removed = roomHandler.deleteRoom(name);
      if (removed) {
        ctx.json(200, {
          success: true
        });
      } else {
        ctx.json(404, {
          success: false,
          reason: "ROOM_NOT_FOUND"
        });
      }
    } else {
      ctx.json(403, {
        success: false,
        reason: "INCORRECT_PASSWORD"
      });
    }
  });
  router.post('/deck', async (ctx) => {
    const body = await ctx.readJson();
    const password = requireString(body, "secret");

    if (password === SECRET) {
      const deck = requireString(body, "deck");
      const starterDeck = deck.split(',').map(n => Number(n));
      const validDeck = ValidDeck.buildDeck(starterDeck);
      if (validDeck === null) {
        ctx.json(400, { success: false, reason: "FEW_CARDS" });
        return;
      }
      roomHandler.deck = validDeck;
      ctx.json(200, roomHandler.getRoomInfo());
      return;
    }
    
    ctx.json(403, {
      success: false,
      reason: "INCORRECT_PASSWORD"
    });
  });
}