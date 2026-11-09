import { WebSocketServer } from 'ws';
import net from 'net';

export interface Client {
  send: (str: string) => void;
}

export function setupServer(handler: (client: Client, data: string) => void) {
  console.log('Server being set up');
  net.createServer((socket) => {
    console.log('Connecting');
    const client: Client = {
      send: (str) => {
        socket.write(str + '\0');
      }
    }
    socket.on('data', (buffer) => {
      const messages = buffer.toString().split('\0');
      messages.forEach(msg => {
        if (msg.length > 0) {
          console.log('Receiving message: ', msg);
          handler(client, msg);
        }
      });
    });
  }).listen(8080);
}