import type { LogicalServer } from "../net/connection.js";

const MAX_PENDING_CHARS = 64 * 1024;

export interface Client {
  send: (str: string) => void;
}

export type SwfMessageHandler = (client: Client, data: string) => void;


/**
 * Create a server for the Card-Jitsu SWFs (through Ruffle)
 */
export function createSwfServer(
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

      return {
        onMessage(chunk) {
          pending += chunk;
          const messages = pending.split("\0");
          pending = messages.pop() ?? ""; // incomplete tail, wait for the rest

          for (const data of messages) {
            if (data.length === 0) continue;
            console.log("Receiving message: ", data);
            handler(client, data);
          }

          if (pending.length > MAX_PENDING_CHARS) connection.close();
        },
        onClose: () => onDisconnect?.(client),
      };
    },
  };
}

// placeholder
export const placeholderSwfHandler: SwfMessageHandler = (client, data) => {
  console.log("[swf placeholder] got:", data);
  client.send(`echo:${data}`);
};