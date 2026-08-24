import OpenAI from 'openai';
import fs from 'fs';
import path from 'path';
import { withFallback } from './reliability.js';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

function saveImage(result, filepath) {
  const b64 = result.data[0].b64_json;
  fs.writeFileSync(filepath, Buffer.from(b64, 'base64'));
}

/**
 * Wide banner/header image. Tries dall-e-3 first (better for landscape
 * compositions with artistic direction), falls back to gpt-image-1.
 */
export async function generateHeaderImage(topic, outputDir) {
  const filepath = path.join(outputDir, 'header.png');
  const prompt = `A wide banner illustration representing the theme: "${topic}". Clean, modern, editorial style, no text or letters in the image.`;

  const { usedFallback } = await withFallback(
    [
      {
        name: 'dall-e-3',
        fn: async () => {
          const result = await openai.images.generate({
            model: 'dall-e-3',
            prompt,
            size: '1792x1024',
            quality: 'standard',
            style: 'vivid',
            response_format: 'b64_json'
          });
          saveImage(result, filepath);
        }
      },
      {
        name: 'gpt-image-1',
        fn: async () => {
          const result = await openai.images.generate({
            model: 'gpt-image-1',
            prompt,
            size: '1792x1024'
          });
          saveImage(result, filepath);
        }
      }
    ],
    'header image generation'
  );

  return { filepath, modelUsed: usedFallback };
}

/**
 * Square thumbnail. Tries gpt-image-1 first (strong prompt adherence for
 * simple iconic compositions), falls back to dall-e-3.
 */
export async function generateThumbnail(topic, outputDir) {
  const filepath = path.join(outputDir, 'thumbnail.png');
  const prompt = `A bold, simple, eye-catching square thumbnail icon representing the theme: "${topic}". No text or letters in the image.`;

  const { usedFallback } = await withFallback(
    [
      {
        name: 'gpt-image-1',
        fn: async () => {
          const result = await openai.images.generate({
            model: 'gpt-image-1',
            prompt,
            size: '1024x1024'
          });
          saveImage(result, filepath);
        }
      },
      {
        name: 'dall-e-3',
        fn: async () => {
          const result = await openai.images.generate({
            model: 'dall-e-3',
            prompt,
            size: '1024x1024',
            quality: 'standard',
            style: 'natural',
            response_format: 'b64_json'
          });
          saveImage(result, filepath);
        }
      }
    ],
    'thumbnail generation'
  );

  return { filepath, modelUsed: usedFallback };
}
