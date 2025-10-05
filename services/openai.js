import axios from 'axios';
import config from '../config/api-config.js';
import lifeCoachPrompt from '../prompts/life-coach-prompt.js';

class OpenAIService {
  async getCoachingResponse(userMessage, conversationHistory) {
    try {
      const messages = [
        { role: 'system', content: lifeCoachPrompt.getPrompt() },
        { role: 'system', content: 'رد بلهجة مصرية عامية، استخدم كلمات وتعبيرات مصرية شعبية واجعل الرد طبيعي زي ما بنتكلم في الشارع.' },
        ...conversationHistory,
        { role: 'user', content: userMessage }
      ];

      const response = await axios.post(
        `${config.openai.url}/chat/completions`,
        {
          model: config.openai.model,
          messages: messages,
          temperature: 0.7,
          max_tokens: 500
        },
        {
          headers: {
            'Authorization': `Bearer ${config.openai.apiKey}`,
            'Content-Type': 'application/json'
          }
        }
      );

      return response.data.choices[0].message.content;

    } catch (error) {
      console.error('OpenAI error:', error.response?.data || error.message);
      throw new Error('فشل الحصول على استجابة المدرب');
    }
  }
}

export default new OpenAIService();