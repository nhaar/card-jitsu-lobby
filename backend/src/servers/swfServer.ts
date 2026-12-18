import type { LogicalServer } from "../net/connection.js";
import type { RoomHandler } from "../roomHandler.js";

const MAX_PENDING_CHARS = 64 * 1024;
const JOIN_TIMEOUT_MS = 10_000;

export interface Client {
  send: (str: string) => void;
  /** Closes the connection without sending anything */
  close: () => void;
}

export type SwfMessageHandler = (client: Client, data: string) => void;

/**
 * format of the first message a SWF sends after IDENTIFY, either:
 *     JOIN:<roomId>:<sessionId>    to play
 *     SPECTATE:<roomId>            to watch the room's game
 */
const JOIN_PATTERN = /^JOIN:([^:]+):([^:]+)$/;
const SPECTATE_PATTERN = /^SPECTATE:([^:]+)$/;

type JoinRequest =
  | { kind: "player"; roomId: string; sessionId: string }
  | { kind: "spectator"; roomId: string };

function parseJoinRequest(data: string): JoinRequest | null {
  const text = data.trim();

  const player = JOIN_PATTERN.exec(text);
  if (player) return { kind: "player", roomId: player[1]!, sessionId: player[2]! };

  const spectator = SPECTATE_PATTERN.exec(text);
  if (spectator) return { kind: "spectator", roomId: spectator[1]! };

  return null;
}

/**
 * Create a server for the Card-Jitsu SWFs (through Ruffle)
 */
export function createSwfServer(
  roomHandler: RoomHandler,
  handler: SwfMessageHandler,
  onDisconnect?: (client: Client) => void,
): LogicalServer {
  // Ruffle specific details:
  // Incoming messages are \0 terminated an may hold multiple of them, so the data is buffered
  // Outgoing messages are set as binary with \0 terminating
  return {
    accept(connection) {
      const client: Client = {
        send: (str) => connection.send(str + "\0", true),
        close: () => connection.terminate(),
      };
      let pending = "";
      let joined = false;
      let rejected = false;
      let spectator = false;

      const reject = (reason: string): void => {
        rejected = true;
        clearTimeout(joinTimeout);
        console.warn(`[swf] connection rejected: ${reason}`);
        connection.close();
      };

      // drop connections that identified but never join or spectate
      const joinTimeout = setTimeout(() => {
        if (!joined) reject("join timeout");
      }, JOIN_TIMEOUT_MS);

      // the first message must join or spectate
      const join = (data: string): void => {
        const request = parseJoinRequest(data);
        if (!request) {
          reject("first message was not a valid join or spectate request");
          return;
        }

        // a null session attaches the client as a spectator
        const result = roomHandler.attachSwfClient(
          request.roomId,
          request.kind === "player" ? request.sessionId : null,
          client,
        );

        if (request.kind === "spectator") {
          spectator = true;
        }

        if (!result.ok) {
          reject(result.reason);
          return;
        }

        joined = true;
        clearTimeout(joinTimeout);
      };

      return {
        onMessage(chunk) {
          if (rejected) return;
          pending += chunk;
          const messages = pending.split("\0");
          pending = messages.pop() ?? ""; // incomplete tail, wait for the rest

          for (const data of messages) {
            if (rejected) return;
            if (data.length === 0) continue;
            console.log("Receiving message: ", data);

            if (!joined) {
              join(data);
              continue;
            }
            handler(client, data);
          }

          if (pending.length > MAX_PENDING_CHARS) connection.close();
        },
        onClose: () => {
          if (!spectator) {
            roomHandler.cancelIfInGame(client);
          }
          clearTimeout(joinTimeout);
          if (joined) onDisconnect?.(client);
        },
      };
    },
  };
}