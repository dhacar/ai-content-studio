import OpenAI from 'openai';
import { withFallback } from './reliability.js';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

async function callArticleModel(model, topic) {
  const response = await openai.chat.completions.create({
    model,
    messages: [
      {
        role: 'system',
        content:
          'You are a skilled content writer. Write clear, engaging, well-structured articles with a short title on the first line, then well-organized paragraphs.'
      },
      { role: 'user', content: `Write a roughly 400-word article about: ${topic}` }
    ],
    max_tokens: 700
  });

  const text = response.choices[0].message.content.trim();
  if (!text || text.length < 50) throw new Error('Article response was empty or too short');
  return text;
}

/**
 * Generates the base article. Falls back from gpt-4 to gpt-3.5-turbo
 * if the primary model errors out after retries.
 */
export async function generateArticle(topic) {
  const { result, usedFallback } = await withFallback(
    [
      { name: 'gpt-4', fn: () => callArticleModel('gpt-4', topic) },
      { name: 'gpt-3.5-turbo', fn: () => callArticleModel('gpt-3.5-turbo', topic) }
    ],
    'article generation'
  );
  return { text: result, modelUsed: usedFallback };
}

export async function generateSummary(articleText) {
  const response = await openai.chat.completions.create({
    model: 'gpt-4',
    messages: [
      { role: 'user', content: `Summarize this article in exactly 2-3 sentences:\n\n${articleText}` }
    ],
    max_tokens: 120
  });
  return response.choices[0].message.content.trim();
}

/**
 * Generates platform-specific social posts as structured JSON.
 */
export async function generateSocialPosts(topic, articleText) {
  const response = await openai.chat.completions.create({
    model: 'gpt-4',
    messages: [
      {
        role: 'system',
        content:
          'You write concise, platform-appropriate social media posts. Return ONLY valid JSON (no markdown fences, no commentary) matching exactly this shape: {"twitter": "...", "linkedin": "...", "instagram": "..."}. The twitter post must be under 280 characters. The linkedin post should be professional, 2-4 sentences. The instagram caption should be casual with 3-5 relevant hashtags.'
      },
      { role: 'user', content: `Topic: ${topic}\n\nArticle:\n${articleText}` }
    ],
    max_tokens: 400,
    temperature: 0.7
  });

  const raw = response.choices[0].message.content.trim();
  const cleaned = raw.replace(/^```json\s*|\s*```$/g, '');

  try {
    return JSON.parse(cleaned);
  } catch {
    throw new Error('Failed to parse social posts JSON from model response');
  }
}
