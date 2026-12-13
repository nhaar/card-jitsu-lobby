import http from "node:http";
import type { RoomHandler } from "./roomHandler.js";
import { Router } from "./http/router.js";
import { registerRoutes } from "./http/routes/index.js";

const CORS_ORIGIN = process.env.CORS_ORIGIN ?? "*";

function applyCors(res: http.ServerResponse): void {
  res.setHeader("Access-Control-Allow-Origin", CORS_ORIGIN);
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

/**
 * Setups the HTTP server
 */
export function setupHttpServer(roomHandler: RoomHandler, port: number): Promise<void> {
  return new Promise((res) => {
    const router = new Router();
    registerRoutes(router, { roomHandler });
  
    http.createServer((req, res) => {
      applyCors(res);
  
      // CORS preflight: answer immediately, no routing needed
      if (req.method === "OPTIONS") {
        res.writeHead(204).end();
        return;
      }
  
      void router.handle(req, res);
    }).listen(port, () => res());
  });
}