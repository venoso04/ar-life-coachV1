// audio-processor.js
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { fileURLToPath } from 'url';

import * as fs from 'fs';
import { spawn } from 'child_process';
import ffmpegPath from 'ffmpeg-static';   // ✅ this gives you the binary path

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class AudioProcessor {
  constructor() {
    this.tempDir = path.join(__dirname, '../temp');
    if (!fs.existsSync(this.tempDir)) {
      fs.mkdirSync(this.tempDir);
    }
  }

  cleanupOldFiles() {
  try {
    const files = fs.readdirSync(this.tempDir);
    const now = Date.now();
    const oneHour = 60 * 60 * 1000;

    for (const file of files) {
      const filePath = path.join(this.tempDir, file);
      const stats = fs.statSync(filePath);

      if (now - stats.mtimeMs > oneHour) {
        fs.unlinkSync(filePath);
        console.log(`🗑 Deleted old file: ${filePath}`);
      }
    }
  } catch (err) {
    console.error("Error cleaning old files:", err);
  }
}

  base64ToBuffer(base64Audio) {
    return Buffer.from(base64Audio, 'base64');
  }

  bufferToBase64(buffer) {
    return buffer.toString('base64');
  }

async convertWebMToWav(webmBuffer) {
  return new Promise((resolve, reject) => {
    const ffmpeg = spawn(ffmpegPath, [
      '-i', 'pipe:0',
      '-f', 'wav',
      '-acodec', 'pcm_s16le',
      '-ar', '16000',
      'pipe:1'
    ]);

    const chunks = [];

    ffmpeg.stdout.on('data', (chunk) => chunks.push(chunk));
    ffmpeg.stderr.on('data', (data) => console.error("ffmpeg:", data.toString()));
    ffmpeg.on('close', (code) => {
      if (code === 0) {
        resolve(Buffer.concat(chunks));
      } else {
        reject(new Error(`ffmpeg exited with code ${code}`));
      }
    });

    ffmpeg.stdin.write(webmBuffer);
    ffmpeg.stdin.end();
  });

  
}
}

const audioProcessor = new AudioProcessor();
export default audioProcessor;

