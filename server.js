import { WebSocketServer } from 'ws';
import http from 'http';
import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

import speechmaticsService from './services/speechmatics.js';
import elevenlabsService from './services/elevenlabs.js';
import openaiService from './services/openai.js';
import ConversationManager from './utils/conversation-manager.js';
import audioProcessor from './utils/audio-processor.js';


dotenv.config();

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

// Middleware
app.use(express.json());
app.use(express.static('public'));

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Store active conversations
const conversations = new Map();

// WebSocket connection handling
wss.on('connection', (ws) => {
  console.log('Client connected');

  const conversationId = Date.now().toString();
  const conversationManager = new ConversationManager(conversationId);
  conversations.set(conversationId, conversationManager);

  ws.on('message', async (message) => {
    try {
      const data = JSON.parse(message);

      if (data.type === 'audio') {
        await handleAudioMessage(ws, data, conversationManager);
      } else if (data.type === 'text') {
        await handleTextMessage(ws, data, conversationManager);
      }
    } catch (error) {
      console.error('Error processing message:', error);
      ws.send(
        JSON.stringify({
          type: 'error',
          message: 'حدث خطأ في معالجة رسالتك',
        })
      );
    }
  });

  ws.on('close', () => {
    console.log('Client disconnected');
    conversations.delete(conversationId);
  });

  // Send initial greeting
  ws.send(
    JSON.stringify({
      type: 'connected',
      conversationId: conversationId,
      message: 'مرحباً! أنا مدرب حياتك الشخصي. كيف يمكنني مساعدتك اليوم؟',
    })
  );
});

async function handleAudioMessage(ws, data, conversationManager) {
  try {
const audioBuffer = audioProcessor.base64ToBuffer(data.audio);

// Convert WebM → WAV before transcription
const wavBuffer = await audioProcessor.convertWebMToWav(audioBuffer);

const transcription = await speechmaticsService.transcribe(wavBuffer);
    ws.send(
      JSON.stringify({
        type: 'transcription',
        text: transcription,
      })
    );

    // Step 2: Get AI Response
    ws.send(JSON.stringify({ type: 'status', message: 'جاري التفكير...' }));
    const aiResponse = await openaiService.getCoachingResponse(
      transcription,
      conversationManager.getHistory()
    );

    conversationManager.addMessage('user', transcription);
    conversationManager.addMessage('assistant', aiResponse);

    ws.send(
      JSON.stringify({
        type: 'ai_response',
        text: aiResponse,
      })
    );

    // Step 3: Text to Speech (Arabic)
    ws.send(JSON.stringify({ type: 'status', message: 'جاري توليد الصوت...' }));
    const audioResponse = await elevenlabsService.textToSpeech(aiResponse);

    ws.send(
      JSON.stringify({
        type: 'audio_response',
        audio: audioProcessor.bufferToBase64(audioResponse),
      })
    );
  } catch (error) {
    console.error('Audio processing error:', error);
    ws.send(
      JSON.stringify({
        type: 'error',
        message: 'حدث خطأ أثناء معالجة الصوت',
      })
    );
  }
}

async function handleTextMessage(ws, data, conversationManager) {
  try {
    const aiResponse = await openaiService.getCoachingResponse(
      data.text,
      conversationManager.getHistory()
    );

    conversationManager.addMessage('user', data.text);
    conversationManager.addMessage('assistant', aiResponse);

    ws.send(
      JSON.stringify({
        type: 'ai_response',
        text: aiResponse,
      })
    );
  } catch (error) {
    console.error('Text processing error:', error);
    ws.send(
      JSON.stringify({
        type: 'error',
        message: 'حدث خطأ أثناء معالجة النص',
      })
    );
  }
}

// REST endpoints
app.get('/health', (req, res) => {
  res.json({ status: 'healthy' });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

// Cleanup old audio files every hour
setInterval(() => {
  audioProcessor.cleanupOldFiles();
}, 60 * 60 * 1000);

// add cleanup method call here

// Initial cleanup on startup
audioProcessor.cleanupOldFiles();
