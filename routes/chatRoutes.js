import express from 'express';
import geminiService from '../services/geminiService.js';

const router = express.Router();

// Route to handle chat messages
router.post('/chat', async (req, res) => {
  try {
    const userMessage = req.body.message;  // User message sent to the API
    const aiResponse = await geminiService.getResponseFromGemini(userMessage);  // Get Gemini response
    res.json({ reply: aiResponse });  // Send the AI response back to the client
  } catch (error) {
    res.status(500).json({ error: 'An error occurred' });
  }
});

// Route to handle text-to-speech requests
router.post('/text-to-speech', async (req, res) => {
  try {
    const { text } = req.body;
    const audioUrl = await geminiService.generateSpeechFromText(text);  // Get audio from Gemini
    res.json({ audioUrl });
  } catch (error) {
    res.status(500).json({ error: 'Failed to convert text to speech' });
  }
});

// Route to handle speech-to-text requests
router.post('/speech-to-text', async (req, res) => {
  try {
    const audioFile = req.files.audio;  // Assuming audio file is uploaded
    const transcription = await geminiService.transcribeSpeechToText(audioFile);  // Transcribe speech
    res.json({ transcription });
  } catch (error) {
    res.status(500).json({ error: 'Failed to transcribe speech' });
  }
});

export default router;
