import type { LogicalServer } from "../net/connection.js";
import type { RoomHandler } from "../roomHandler.js";

const MAX_PENDING_CHARS = 64 * 1024;
const JOIN_TIMEOUT_MS = 10_000;

export interface Client {
  send: (str: string) => void;
}

export type SwfMessageHandler = (client: Client, data: string) => void;

/**
 * format of the first message a SWF sends after IDENTIFY:
 *     JOIN:<roomId>:<sessionId>
 */
const JOIN_PATTERN = /^JOIN:([^:]+):([^:]+)$/;

function parseJoin(data: string): { roomId: string; sessionId: string } | null {
  const match = JOIN_PATTERN.exec(data.trim());
  return match ? { roomId: match[1]!, sessionId: match[2]! } : null;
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
      };
      let pending = "";
      let joined = false;
      let rejected = false;

      const reject = (reason: string): void => {
        rejected = true;
        clearTimeout(joinTimeout);
        console.warn(`[swf] connection rejected: ${reason}`);
        connection.close();
      };

      // drop connections that identified but never join
      const joinTimeout = setTimeout(() => {
        if (!joined) reject("join timeout");
      }, JOIN_TIMEOUT_MS);

      // the first message must join, it is handled here and never reaches `handler`
      const join = (data: string): void => {
        const info = parseJoin(data);
        if (!info) {
          reject("first message was not a valid join");
          return;
        }

        const result = roomHandler.attachSwfClient(info.roomId, info.sessionId, client);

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
          clearTimeout(joinTimeout);
          if (joined) onDisconnect?.(client);
        },
      };
    },
  };
}
