
import axios from 'axios';
import FormData from 'form-data';
import config from '../config/api-config.js';

class SpeechmaticsService {
  async transcribe(audioBuffer) {
    try {
      const formData = new FormData();
      formData.append('data_file', audioBuffer, {
        filename: 'audio.wav',
        contentType: 'audio/wav'
      });
      
      const configData = {
        type: 'transcription',
        transcription_config: {
          language: 'ar',
          operating_point: 'enhanced'
        }
      };
      
      formData.append('config', JSON.stringify(configData));

      const response = await axios.post(
        `${config.speechmatics.url}/jobs`,
        formData,
        {
          headers: {
            ...formData.getHeaders(),
            'Authorization': `Bearer ${config.speechmatics.apiKey}`
          }
        }
      );

      // Poll for results
      const jobId = response.data.id;
return await this.pollTranscriptionResult(jobId, 120); // wait up to 2 min

    } catch (error) {
      console.error('Speechmatics transcription error:', error.response?.data || error.message);
      throw new Error('فشل تحويل الصوت إلى نص');
    }
  }

  async pollTranscriptionResult(jobId, maxAttempts = 30) {
    for (let i = 0; i < maxAttempts; i++) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      try {
        const response = await axios.get(
          `${config.speechmatics.url}/jobs/${jobId}/transcript`,
          {
            headers: {
              'Authorization': `Bearer ${config.speechmatics.apiKey}`
            }
          }
        );

        if (response.data.results) {
          return response.data.results.map(r => r.alternatives[0].content).join(' ');
        }
      } catch (error) {
        if (error.response?.status !== 404) {
          throw error;
        }
      }
    }
    throw new Error('انتهت مهلة تحويل الصوت');
  }
}

export default new SpeechmaticsService();
