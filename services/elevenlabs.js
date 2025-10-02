
import axios from 'axios';
import config from '../config/api-config.js';

class ElevenLabsService {
  async textToSpeech(text) {
    try {
      const response = await axios.post(
        `${config.elevenlabs.url}/text-to-speech/${config.elevenlabs.voiceId}`,
        {
          text: text,
          model_id: 'eleven_multilingual_v2',
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.75
          }
        },
        {
          headers: {
            'xi-api-key': config.elevenlabs.apiKey,
            'Content-Type': 'application/json'
          },
          responseType: 'arraybuffer'
        }
      );

      return Buffer.from(response.data);

    } catch (error) {
      console.error('ElevenLabs TTS error:', error.response?.data || error.message);
      throw new Error('فشل توليد الصوت');
    }
  }
}

export default new ElevenLabsService();
