// server/websocket.js
import { WebSocketServer } from 'ws';
import dotenv from 'dotenv';
import createSession from './adapters/geminiLive.js';

dotenv.config();

function attachWebSocketServer(httpServer) {
  // ✅ Attach WS to same HTTP server, on a defined path `/ws`
 const wss = new WebSocketServer({ server: httpServer, path: '/ws' });


  wss.on('connection', (ws) => {
    const live = createSession(ws);

    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(data.toString('utf8'));

        if (msg.type === 'start') {
          ws.send(JSON.stringify({ type: 'started' }));
        } else if (msg.type === 'stop') {
          live.signalUserStop();
        } else if (msg.type === 'end_session') {
          live.endSession();
          try { ws.close(); } catch {}
        }
      } catch {
        // Handle binary audio chunks
        if (Buffer.isBuffer(data)) {
          live.sendAudioChunkPcm16(data);
        } else {
          const maybe = Buffer.from(String(data), 'base64');
          live.sendAudioChunkPcm16(maybe);
        }
      }
    });

    ws.on('close', () => live.endSession());
    ws.on('error', () => live.endSession());
  });

  return wss;
}

export default attachWebSocketServer;
