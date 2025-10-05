// server/adapters/geminiLive.js
import WebSocketServer  from 'ws';
import {LIVE_WS_URL, SYSTEM_PROMPT, AUDIO_CONFIG} from '../config/gemini.js';

import dotenv from 'dotenv';
dotenv.config();
/**
 * Creates and manages a Gemini Live session bound to a single client socket. [web:126]
 * @param {WebSocketServer} clientSocket - The browser WS connection for this user. [web:126]
 * @returns {object} controls for sending audio and closing session. [web:126]
 */
function createSession(clientSocket, opts = {}) {
  const session = {
    ready: false,
    closed: false,
    // Connect to Gemini Live via WS with the API key in query string [web:126]
    gws: new WebSocketServer(LIVE_WS_URL),
    bufferOutQueue: [], // If client not ready, queue audio-out chunks [web:126]
  };

  // Send a start message with system prompt and audio configuration per docs [web:126]
  function sendStart() {
    if (session.closed || session.gws.readyState !== WebSocketServer.OPEN) return; // Guard [web:126]
    const startMessage = {
      // The exact schema may vary slightly; follow current Live API docs [web:126]
      setup: {
        response: {
          // Enable audio out in the stream [web:126]
          audioConfig: {
            audioEncoding: AUDIO_CONFIG.outputEncoding, // "linear16" PCM [web:126]
            sampleRateHertz: AUDIO_CONFIG.outputSampleRateHz // 16 kHz [web:126]
          }
        },
        // Provide system instruction for dialect and style [web:127]
        systemInstruction: {
          parts: [{ text: SYSTEM_PROMPT }] // System context for Masri [web:127]
        }
      }
    };
    session.gws.send(JSON.stringify(startMessage)); // Kick off live session [web:126]
  }

  // Handle events from Gemini Live [web:126]
  session.gws.on('open', () => {
    session.ready = true;
    sendStart(); // Initialize session with audio out + system prompt [web:126]
    // Optionally inform the client that backend live session is ready [web:126]
    try { clientSocket.send(JSON.stringify({ type: 'live_ready' })); } catch {}
  });

  session.gws.on('message', (data) => {
    // Messages include audio deltas, final audio markers, and optional transcript parts [web:126]
    // Parse incrementally; messages may be JSON or binary - Live API typically uses JSON frames [web:126]
    try {
      const msg = JSON.parse(data.toString('utf8')); // Parse control frames [web:126]
      // Example routing; adjust to actual event names from docs [web:126]
      if (msg.audio && msg.audio.chunk) {
        // Binary audio base64 or array; normalize and forward to client [web:126]
        const base64 = msg.audio.chunk; // Assume base64 PCM chunk [web:126]
        clientSocket.send(JSON.stringify({ type: 'agent_audio_chunk', base64 })); // Stream out [web:126]
      }
      if (msg.audio && msg.audio.done) {
        clientSocket.send(JSON.stringify({ type: 'agent_audio_done' })); // Turn end [web:126]
      }
      if (msg.transcript && msg.transcript.partial) {
        clientSocket.send(JSON.stringify({ type: 'transcript_partial', text: msg.transcript.partial })); // Optional captions [web:126]
      }
      if (msg.transcript && msg.transcript.final) {
        clientSocket.send(JSON.stringify({ type: 'transcript_final', text: msg.transcript.final })); // Final caption [web:126]
      }
      if (msg.error) {
        clientSocket.send(JSON.stringify({ type: 'error', detail: msg.error })); // Propagate errors [web:126]
      }
    } catch {
      // In case Gemini sends raw audio frames in binary future variants [web:126]
      // If needed, base64-encode and forward as agent_audio_chunk here [web:126]
    }
  });

  session.gws.on('close', () => {
    session.closed = true;
    try { clientSocket.send(JSON.stringify({ type: 'live_closed' })); } catch {}
  });

  session.gws.on('error', (err) => {
    try { clientSocket.send(JSON.stringify({ type: 'error', detail: String(err && err.message || err) })); } catch {}
  });

  // Forward mic frames to Gemini Live [web:126]
  function sendAudioChunkPcm16(pcmBuffer) {
    if (session.closed || session.gws.readyState !== WebSocketServer.OPEN) return; // Guard [web:126]
    // Package audio chunk per Live API input schema; PCM frames + metadata [web:126]
    const audioIn = {
      // Exact fields follow docs; typically "input" or "event" with audio payload [web:126]
      input: {
        audio: {
          audioEncoding: AUDIO_CONFIG.inputEncoding, // linear16 [web:126]
          sampleRateHertz: AUDIO_CONFIG.sampleRateHz, // 16k [web:126]
          // For transport, send base64; client records PCM and server sends as base64 [web:126]
          data: pcmBuffer.toString('base64')
        }
      }
    };
    session.gws.send(JSON.stringify(audioIn)); // Stream upstream [web:126]
  }

  // Optional: signal end-of-user-turn (if not relying on pure VAD) [web:126]
  function signalUserStop() {
    if (session.closed || session.gws.readyState !== WebSocketServer.OPEN) return; // Guard [web:126]
    const mark = { input: { event: 'user_stopped_speaking' } }; // Example control [web:126]
    session.gws.send(JSON.stringify(mark)); // Helps model respond sooner [web:126]
  }

  function endSession() {
    try { session.gws.close(); } catch {}
    session.closed = true; // Mark closed [web:126]
  }

  return {
    sendAudioChunkPcm16, // For server WS handler [web:126]
    signalUserStop, // If your UI sends a 'stop' message [web:126]
    endSession // On client disconnect/end [web:126]
  };
}

export default createSession; // Export adapter [web:126]
