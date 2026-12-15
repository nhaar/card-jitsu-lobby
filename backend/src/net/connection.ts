/**
 * Abstraction of a client connection to a socket server
 */
export interface Connection {
  /**
   * Sends one WebSocket message.
   * 
   * @param message
   * @param binary For clients that use binary frames (Ruffle's socket tunnel)
   */
  send(message: string, binary: boolean): void;
  close(): void;
  /**
   * Shuts the connection down immediately, without waiting for the peer's
   * closing handshake. If given, writes a final message before closing
   */
  terminate(finalMessage?: string): void;
}

/** A listener that handles a connection's life cycle in a socket */
export interface ConnectionListener {
  onMessage(message: string): void;
  onClose(): void;
}

/** Abstraction of a logic server */
export interface LogicalServer {
  /** Called once a connection has identified itself as belonging to this server */
  accept(connection: Connection): ConnectionListener;
}