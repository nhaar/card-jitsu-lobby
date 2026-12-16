/**
 * Environment configuration
 * This file must be swapped at BUILD time when deploying
 */
export interface Env {
  /** Full URL to the server that listens to the POST requests */
  readonly webServerUrl: string;
  /** Full URL to the websocket server */
  readonly webSocketUrl: string;

}

export const env: Env = {
  webServerUrl: 'http://localhost:4000',
  webSocketUrl: 'ws://localhost:8080'
};