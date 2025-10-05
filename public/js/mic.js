// public/js/mic.js
import { createWS } from './socket.js'; // Thin WS helper [web:126]

const btnStart = document.getElementById('btnStart'); // Start button [web:126]
const btnEnd = document.getElementById('btnEnd'); // End button [web:126]
const statusEl = document.getElementById('status'); // Status text [web:126]
const micLevelEl = document.getElementById('micLevel'); // VU meter text [web:126]

let ws = null; // WebSocket to backend [web:126]
let mediaStream = null; // Mic MediaStream [web:126]
let audioContext = null; // Web Audio context [web:126]
let processor = null; // AudioWorkletNode or ScriptProcessor [web:126]
let sourceNode = null; // MediaStream source [web:126]

let playbackCtx = null; // AudioContext for playback [web:126]
let playbackQueue = []; // Queue of PCM chunks from agent [web:126]
let playing = false; // Playback state [web:126]

let speaking = false; // VAD state [web:126]
let lastVoiceTs = 0; // Timestamp of last detected voice [web:126]

const SAMPLE_RATE = 16000; // Match server config [web:126]
const FRAME_MS = 40; // 40ms frames ≈ 640 samples@16kHz [web:126]
const FRAME_SAMPLES = Math.floor(SAMPLE_RATE * (FRAME_MS / 1000)); // Samples per frame [web:126]

// Simple energy-based VAD threshold; tune for environment [web:126]
const ENERGY_THRESH = 0.008; // RMS threshold [web:126]
const VOICE_HANG_MS = 250; // Keep sending for 250ms after last voice [web:126]

btnStart.addEventListener('click', async () => {
  btnStart.disabled = true;
  statusEl.textContent = 'Connecting...';
  ws = createWS();
  ws.binaryType = 'arraybuffer'; // Allow sending/receiving binary if needed [web:126]

  ws.onopen = async () => {
    statusEl.textContent = 'Starting live...';
    ws.send(JSON.stringify({ type: 'start' })); // Inform server [web:126]
    await startMic(); // Begin capture [web:126]
    initPlayback(); // Prepare playback audio context [web:126]
    btnEnd.disabled = false;
    statusEl.textContent = 'Live';
  };

  ws.onmessage = (evt) => {
    const data = evt.data;
    try {
      const msg = JSON.parse(data); // Control JSON [web:126]
      if (msg.type === 'agent_audio_chunk') {
        // PCM base64 chunk from agent; decode and queue [web:126]
        const pcm = base64ToFloat32PCM(msg.base64); // Convert to Float32 [-1..1] [web:126]
        playbackQueue.push(pcm);
        maybePlay(); // Start playback loop [web:126]
      } else if (msg.type === 'agent_audio_done') {
        // Optional: mark turn end [web:126]
      } else if (msg.type === 'transcript_partial') {
        // Optional: show partial captions [web:126]
      } else if (msg.type === 'transcript_final') {
        // Optional: show final captions [web:126]
      } else if (msg.type === 'error') {
        console.error('Server error:', msg.detail);
      }
    } catch {
      // If server ever sends raw audio binary, handle here [web:126]
    }
  };

  ws.onclose = () => {
    cleanup();
    statusEl.textContent = 'Closed';
    btnStart.disabled = false;
    btnEnd.disabled = true;
  };

  ws.onerror = () => {
    cleanup();
    statusEl.textContent = 'Error';
    btnStart.disabled = false;
    btnEnd.disabled = true;
  };
});

btnEnd.addEventListener('click', () => {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: 'end_session' })); // Request graceful end [web:126]
  }
  cleanup(); // Local cleanup [web:126]
  statusEl.textContent = 'Ended';
  btnStart.disabled = false;
  btnEnd.disabled = true;
});

// Start mic, downsample to 16k, frame, VAD, and send PCM frames [web:126]
async function startMic() {
  // Request mic at browser native rate; will resample to 16k [web:126]
  mediaStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); // Basic hygiene [web:126]
  audioContext = new (window.AudioContext || window.webkitAudioContext)(); // Capture context [web:126]
  sourceNode = audioContext.createMediaStreamSource(mediaStream); // Source [web:126]

  // Use ScriptProcessor for broad browser support; switch to AudioWorklet if available [web:126]
  const bufSize = 2048; // Processing buffer [web:126]
  processor = audioContext.createScriptProcessor(bufSize, 1, 1); // Mono [web:126]

  let downsampleBuffer = new Float32Array(0); // Accumulate then slice frames [web:126]

  processor.onaudioprocess = (e) => {
    const input = e.inputBuffer.getChannelData(0); // Float32 at device rate [web:126]
    const mono16k = resampleTo16k(input, audioContext.sampleRate); // Downsample [web:126]
    // Append to accumulator [web:126]
    const combined = new Float32Array(downsampleBuffer.length + mono16k.length);
    combined.set(downsampleBuffer);
    combined.set(mono16k, downsampleBuffer.length);
    downsampleBuffer = combined;
    // Frame into 40ms chunks and VAD-gate [web:126]
    while (downsampleBuffer.length >= FRAME_SAMPLES) {
      const frame = downsampleBuffer.slice(0, FRAME_SAMPLES);
      downsampleBuffer = downsampleBuffer.slice(FRAME_SAMPLES);
      const rms = Math.sqrt(frame.reduce((s, v) => s + v * v, 0) / frame.length); // RMS energy [web:126]
      const now = performance.now();
      if (rms > ENERGY_THRESH) {
        speaking = true;
        lastVoiceTs = now;
      } else if (speaking && now - lastVoiceTs > VOICE_HANG_MS) {
        speaking = false; // Stop after hang time [web:126]
      }
      // Send when speaking, or briefly after speech to avoid chopping tails [web:126]
      if (speaking || (now - lastVoiceTs) <= VOICE_HANG_MS) {
        const pcm16 = floatToPCM16(frame); // Convert to int16 PCM [web:126]
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(pcm16); // Send as binary ArrayBuffer [web:126]
        }
      }
      micLevelEl.textContent = rms.toFixed(3); // Simple meter [web:126]
    }
  };

  sourceNode.connect(processor);
  processor.connect(audioContext.destination); // Required in some browsers [web:126]
}

// Playback streamed PCM chunks gaplessly using Web Audio [web:126]
function initPlayback() {
  playbackCtx = new (window.AudioContext || window.webkitAudioContext)(); // Playback context [web:126]
}

function maybePlay() {
  if (playing) return; // Avoid overlapping schedule [web:126]
  playing = true;
  const schedule = () => {
    if (!playbackCtx) { playing = false; return; }
    if (playbackQueue.length === 0) {
      playing = false;
      return;
    }
    const chunk = playbackQueue.shift(); // Float32 PCM [-1..1] [web:126]
    const buffer = playbackCtx.createBuffer(1, chunk.length, SAMPLE_RATE); // Mono [web:126]
    buffer.copyToChannel(chunk, 0);
    const src = playbackCtx.createBufferSource();
    src.buffer = buffer;
    src.connect(playbackCtx.destination);
    src.onended = schedule;
    src.start();
  };
  schedule();
}

// Utils: resample to 16kHz (naive linear) [web:126]
function resampleTo16k(input, inRate) {
  if (inRate === SAMPLE_RATE) return input; // No resample [web:126]
  const ratio = inRate / SAMPLE_RATE;
  const outLen = Math.floor(input.length / ratio);
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const idx = i * ratio;
    const i0 = Math.floor(idx);
    const i1 = Math.min(i0 + 1, input.length - 1);
    const frac = idx - i0;
    out[i] = input[i0] * (1 - frac) + input[i1] * frac;
  }
  return out;
}

// Convert Float32 [-1..1] to PCM16 ArrayBuffer [web:126]
function floatToPCM16(f32) {
  const buf = new ArrayBuffer(f32.length * 2);
  const view = new DataView(buf);
  let offset = 0;
  for (let i = 0; i < f32.length; i++) {
    const s = Math.max(-1, Math.min(1, f32[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
    offset += 2;
  }
  return buf;
}

// Convert base64 PCM16 to Float32 (for playback) [web:126]
function base64ToFloat32PCM(b64) {
  const bin = atob(b64);
  const len = bin.length / 2;
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const lo = bin.charCodeAt(i * 2);
    const hi = bin.charCodeAt(i * 2 + 1);
    const v = (hi << 8) | lo;
    const s = v & 0x8000 ? v - 0x10000 : v;
    out[i] = s / 0x8000;
  }
  return out;
}

function cleanup() {
  try { if (processor) processor.disconnect(); } catch {}
  try { if (sourceNode) sourceNode.disconnect(); } catch {}
  try { if (audioContext) audioContext.close(); } catch {}
  try { if (playbackCtx) playbackCtx.close(); } catch {}
  processor = null;
  sourceNode = null;
  mediaStream && mediaStream.getTracks().forEach(t => t.stop());
  mediaStream = null;
  audioContext = null;
  playbackCtx = null;
  playbackQueue = [];
  playing = false;
  // If WS still open, let server close it on end_session ack [web:126]
}
