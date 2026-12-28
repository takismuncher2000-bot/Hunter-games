// Serves the game and passes player positions between people with the same code.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const page = path.join(__dirname, 'index.html');
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  fs.createReadStream(page).pipe(res);
});

const wss = new WebSocketServer({ server, maxPayload: 4096 });
const rooms = new Map();
let nextId = 1;

wss.on('connection', (ws, req) => {
  const name = new URL(req.url, 'http://x').searchParams.get('room') || '';
  if (!/^hg-\d{4}$/.test(name)) return ws.close();
  const id = 'p' + String(nextId++).padStart(8, '0');
  const room = rooms.get(name) || new Set();
  rooms.set(name, room.add(ws));
  const tellOthers = msg => {
    for (const other of room)
      if (other !== ws && other.readyState === 1) other.send(JSON.stringify(msg));
  };
  ws.send(JSON.stringify({ you: id }));
  ws.on('message', data => {
    try { tellOthers({ id, presence: JSON.parse(data) }); } catch (e) {}
  });
  ws.on('error', () => {});
  ws.on('close', () => {
    room.delete(ws);
    tellOthers({ id, left: true });
    if (!room.size) rooms.delete(name);
  });
});

server.listen(process.env.PORT || 3000, '0.0.0.0');
