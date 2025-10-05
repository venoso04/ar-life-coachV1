// server/config/gemini.js
import dotenv from 'dotenv';
dotenv.config();


const GEMINI_API_KEY = process.env.GEMINI_API_KEY; // API key for Live API [web:126]
if (!GEMINI_API_KEY) {
  console.warn('Missing GEMINI_API_KEY in environment'); // Basic sanity check [web:126]
}

export const LIVE_WS_URL =
  'wss://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-live:streamGenerateContent?key=' +
  encodeURIComponent(GEMINI_API_KEY);

export const SYSTEM_PROMPT = [
  'You are a helpful life coach responding in Egyptian Arabic (Masri).',
  'Use colloquial phrasing, short speech-friendly sentences, and avoid MSA unless quoting.',
  'Do not add diacritics. Mirror Arabizi only if the user uses it.'
].join(' ');

export const AUDIO_CONFIG = {
  inputEncoding: 'linear16',
  sampleRateHz: 16000,
  outputEncoding: 'linear16',
  outputSampleRateHz: 16000
};
