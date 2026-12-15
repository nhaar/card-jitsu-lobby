/**
 * Environment configuration
 * This file must be swapped at BUILD time when deploying
 */
export interface Env {
  /** Full URL to the server that listens to the POST requests */
  readonly webServerUrl: string;
  /** IP to the server that handles the WebSockets */
  readonly serverIp: string;
  /** Port of the server that handles the WebSockets */
  readonly serverPort: number;

}

export const env: Env = {
  webServerUrl: 'http://localhost:4000',
  serverIp: '127.0.0.1',
  serverPort: 8080
};