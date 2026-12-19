const http = require('http');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 8080;

// Respon HTTP biasa agar health-check Railway selalu OK
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('JarakJauh relay aktif');
});

const wss = new WebSocketServer({ server });
const rooms = new Map();

wss.on('connection', (ws) => {
  let myRoom = null;
  let isHost = false;

  ws.on('message', (data, isBin) => {
    if (!isBin) {
      let msg;
      try { msg = JSON.parse(data.toString()); } catch { return; }

      if (msg.type === 'REGISTER_HOST' && msg.roomId) {
        myRoom = String(msg.roomId).trim();
        isHost = true;
        const r = rooms.get(myRoom) || {};
        r.host = ws;
        rooms.set(myRoom, r);
        return;
      }

      if (msg.type === 'JOIN_ROOM' && msg.roomId) {
        myRoom = String(msg.roomId).trim();
        isHost = false;
        const r = rooms.get(myRoom) || {};
        r.client = ws;
        rooms.set(myRoom, r);
        if (r.host && r.host.readyState === 1) {
          r.host.send(data.toString());
        }
        return;
      }
    }

    const r = rooms.get(myRoom);
    const peer = isHost ? r?.client : r?.host;
    if (peer && peer.readyState === 1) {
      peer.send(data, { binary: isBin });
    }
  });

  ws.on('close', () => {
    if (!myRoom) return;
    const r = rooms.get(myRoom);
    if (!r) return;
    if (isHost && r.host === ws) r.host = null;
    if (!isHost && r.client === ws) r.client = null;
    if (!r.host && !r.client) rooms.delete(myRoom);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Relay listening on port ${PORT}`);
});
