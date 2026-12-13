import type { Connection, ConnectionListener, LogicalServer } from "./connection.js";
import { parseIdentifyFrame } from "./identify.js";

const IDENTIFY_TIMEOUT_MS = 10_000;

/** This router will forward the connection to different logical servers, based on what the client identifies itself as */
export class ConnectionRouter {
  private readonly servers: Map<string, LogicalServer>;

  constructor(servers: Record<string, LogicalServer>) {
    this.servers = new Map(Object.entries(servers));
  }

  /** Connecting a new socket */
  accept(connection: Connection): ConnectionListener {
    let delegate: ConnectionListener | null = null;
    let rejected = false;

    const reject = (): void => {
      rejected = true;
      clearTimeout(timer);
      connection.close();
    };

    // drop connections that never identify
    const timer = setTimeout(() => {
      if (!delegate && !rejected) {
        rejected = true;
        connection.close();
      }
    }, IDENTIFY_TIMEOUT_MS);

    return {
      onMessage: (message) => {
        if (rejected) return;
        if (delegate) {
          delegate.onMessage(message);
          return;
        }

        const { serverId, remainder } = parseIdentifyFrame(message);
        if (!serverId) {
          reject();
          return;
        }

        const server = this.servers.get(serverId);
        if (!server) {
          reject();
          return;
        }

        clearTimeout(timer);
        delegate = server.accept(connection);
        if (remainder.length > 0) delegate.onMessage(remainder);
      },
      onClose: () => {
        clearTimeout(timer);
        delegate?.onClose();
      },
    };
  }
}