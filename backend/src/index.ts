import http from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { initSocket } from './lib/socket.js';

const app = createApp();
const server = http.createServer(app);

initSocket(server);

server.listen(env.port, () => {
  console.log(`Cadence API & WebSocket server running at http://localhost:${env.port}`);
});

