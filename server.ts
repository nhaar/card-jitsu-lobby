import { WebSocketServer } from 'ws';
import net from 'net';

net.createServer((socket) => {
    console.log('Connecting');
    socket.on('data', (buffer) => {
        console.log('Receiving message: ', buffer.toString());
    });
}).listen(8080);