import axios from 'axios';
import dotenv from 'dotenv';
import { GoogleGenerativeAI } from '@google/generative-ai';

dotenv.config();

const geminiApiKey = process.env.GEMINI_API_KEY;
const genAI = new GoogleGenerativeAI(geminiApiKey);

// Transcribe audio using the dedicated Cloud Speech-to-Text API
export async function transcribeAudio(audioBuffer) {
  try {
    const audioBase64 = audioBuffer.toString('base64');
    const response = await axios.post(
      `https://speech.googleapis.com/v1/speech:recognize?key=${geminiApiKey}`,
      {
        config: {
          encoding: 'LINEAR16',
          sampleRateHertz: 16000,
          languageCode: 'ar-XA',
        },
        audio: {
          content: audioBase64,
        },
      }
    );
    if (response.data.results && response.data.results.length > 0) {
      return response.data.results[0].alternatives[0].transcript;
    } else {
      return '';
    }
  } catch (error) {
    console.error('Google Speech-to-Text Error:', error.response ? error.response.data.error : error.message);
    throw new Error('Failed to transcribe audio');
  }
}

// Get AI response (coaching)
async function getCoachingResponse(text, history) {
  try {
    // Updated to use current available model
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

    const chatHistory = history.map(item => ({
      role: item.role,
      parts: [{ text: item.content }],
    }));

    const chat = model.startChat({ history: chatHistory });
    const result = await chat.sendMessage(text);
    const response = await result.response;

    return response.text();
  } catch (error) {
    console.error('Gemini Coaching Response Error:', error.message);
    throw new Error('Failed to get AI response');
  }
}

// Text to Speech (convert text to speech)
async function textToSpeech(text) {
  try {
    const response = await axios.post(
      `https://texttospeech.googleapis.com/v1/text:synthesize?key=${geminiApiKey}`,
      {
        input: {
          text: text,
        },
        voice: {
          languageCode: 'ar-XA',
          ssmlGender: 'NEUTRAL',
        },
        audioConfig: {
          audioEncoding: 'MP3',
        },
      }
    );
    return Buffer.from(response.data.audioContent, 'base64');
  } catch (error) {
    console.error('Google Text-to-Speech Error:', error.response ? error.response.data.error : error.message);
    throw new Error('Failed to generate speech');
  }
}

// Export functions as an object
export const geminiService = {
  transcribeAudio,
  getCoachingResponse,
  textToSpeech,
};