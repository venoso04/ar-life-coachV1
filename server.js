import express from 'express';
import dotenv from 'dotenv';
import path from 'path';  // Path module for correct file paths
import { WebSocketServer } from 'ws';
import http from 'http';
import { fileURLToPath } from 'url';
import {geminiService} from './services/geminiService.js';  // Only import Gemini service
import audioProcessor from './utils/audio-processor.js';  // To handle audio processing
import ConversationManager from './utils/conversation-manager.js';


dotenv.config();

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const geminiApiKey = process.env.GEMINI_API_KEY;
console.log('Gemini API Key:', geminiApiKey);  

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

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

// Handle audio message using Gemini
async function handleAudioMessage(ws, data, conversationManager) {
  try {
    console.log('Audio message received. Processing...');
    console.log('Audio file type:', data.audio ? 'Base64' : 'Unknown'); // Log file type
    
    // Convert base64 to buffer
    const audioBuffer = audioProcessor.base64ToBuffer(data.audio);

    // Log audioBuffer info
    console.log('Audio buffer size:', audioBuffer.length);

    // Convert WebM → WAV before transcription (log the conversion)
    const wavBuffer = await audioProcessor.convertWebMToWav(audioBuffer);
    console.log('Converted audio to WAV. Buffer size:', wavBuffer.length);

    // Use Gemini for speech-to-text (transcription)
    const transcription = await geminiService.transcribeAudio(wavBuffer);
    console.log('Transcription:', transcription);

    ws.send(
      JSON.stringify({
        type: 'transcription',
        text: transcription,
      })
    );

    // Use Gemini for AI response (coaching response)
    ws.send(JSON.stringify({ type: 'status', message: 'جاري التفكير...' }));
    const aiResponse = await geminiService.getCoachingResponse(transcription, conversationManager.getHistory());

    conversationManager.addMessage('user', transcription);
    conversationManager.addMessage('assistant', aiResponse);

    ws.send(
      JSON.stringify({
        type: 'ai_response',
        text: aiResponse,
      })
    );

    // Use Gemini for text-to-speech (Arabic)
    ws.send(JSON.stringify({ type: 'status', message: 'جاري توليد الصوت...' }));
    const audioResponse = await geminiService.textToSpeech(aiResponse);

    console.log('Generated speech audio (size):', audioResponse.length);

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

// Handle text messages using Gemini
async function handleTextMessage(ws, data, conversationManager) {
  try {
    console.log('Text message received:', data.text);

    // Use Gemini for AI coaching response
    const aiResponse = await geminiService.getCoachingResponse(data.text, conversationManager.getHistory());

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

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
