import OpenAI from 'openai';
import fs from 'fs';
import path from 'path';
import { withFallback } from './reliability.js';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

/**
 * Narrates the article. Tries gpt-4o-mini-tts with emotional/style
 * instructions first, falls back to plain tts-1 if that fails.
 */
export async function generateNarration(articleText, outputDir) {
  const filepath = path.join(outputDir, 'narration.mp3');

  // Keep the input within a safe length for a single TTS call.
  const input = articleText.length > 3500 ? `${articleText.slice(0, 3500)}...` : articleText;

  const { usedFallback } = await withFallback(
    [
      {
        name: 'gpt-4o-mini-tts',
        fn: async () => {
          const response = await openai.audio.speech.create({
            model: 'gpt-4o-mini-tts',
            voice: 'coral',
            input,
            instructions:
              'Speak like a warm, engaging narrator reading a blog post aloud: clear articulation, moderate pace, natural emphasis on key points.'
          });
          const buffer = Buffer.from(await response.arrayBuffer());
          fs.writeFileSync(filepath, buffer);
        }
      },
      {
        name: 'tts-1',
        fn: async () => {
          const response = await openai.audio.speech.create({
            model: 'tts-1',
            voice: 'alloy',
            input
          });
          const buffer = Buffer.from(await response.arrayBuffer());
          fs.writeFileSync(filepath, buffer);
        }
      }
    ],
    'narration generation'
  );

  return { filepath, modelUsed: usedFallback };
}
