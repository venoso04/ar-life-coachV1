// convert to es6 module syntax
import dotenv from 'dotenv';
dotenv.config();

export default {
  speechmatics: {
    apiKey: process.env.SPEECHMATICS_API_KEY,
    url: 'https://asr.api.speechmatics.com/v2',    
  language: 'ar'
  },
  elevenlabs: {
    apiKey: process.env.ELEVENLABS_API_KEY,
    voiceId: 'pNInz6obpgDQGcFmaJgB', // Arabic voice
    url: 'https://api.elevenlabs.io/v1'
  },
  openai: {
    apiKey: process.env.OPENAI_API_KEY,
    model: 'gpt-4',
    url: 'https://api.openai.com/v1'
  }
};



// module.exports = {
//   speechmatics: {
//     apiKey: process.env.SPEECHMATICS_API_KEY,
//     url: 'https://asr.api.speechmatics.com/v2',
//     language: 'ar'
//   },
//   elevenlabs: {
//     apiKey: process.env.ELEVENLABS_API_KEY,
//     voiceId: 'pNInz6obpgDQGcFmaJgB', // Arabic voice
//     url: 'https://api.elevenlabs.io/v1'
//   },
//   openai: {
//     apiKey: process.env.OPENAI_API_KEY,
//     model: 'gpt-4',
//     url: 'https://api.openai.com/v1'
//   }
// };
