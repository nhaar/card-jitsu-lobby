import { WebSocketServer } from 'ws';
import net from 'net';

export function setupServer() {
  console.log('Server being set up');
  net.createServer((socket) => {
    console.log('Connecting');
    socket.on('data', (buffer) => {
      console.log('Receiving message: ', buffer.toString());
    });
  }).listen(8080);
}