const http = require('http');
const { Server } = require('socket.io');
const config = require('./config');
const { createApp } = require('./app');
const { setupSocket } = require('./socket');
const { setIo } = require('./services/realtime');
const { migrate } = require('./migrate');

function createServer() {
  const app = createApp();
  const server = http.createServer(app);
  const io = new Server(server, {
    cors: { origin: config.corsOrigins.length ? config.corsOrigins : '*' },
  });
  setupSocket(io);
  setIo(io);
  return { app, server, io };
}

async function start() {
  await migrate();
  const { server } = createServer();
  server.listen(config.port, () => {
    console.log(`Dem API sur http://localhost:${config.port} (auth : ${config.authMode})`);
  });
}

if (require.main === module) {
  start().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { createServer };
