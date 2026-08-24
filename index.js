import dotenv from 'dotenv';
import readline from 'readline';

import { generateArticle, generateSummary, generateSocialPosts } from './src/textGeneration.js';
import { generateHeaderImage, generateThumbnail } from './src/imageGeneration.js';
import { generateNarration } from './src/audioProduction.js';
import { ensureOutputDir, writeTextAssets, writeManifest, zipContentSuite } from './src/exportSystem.js';

dotenv.config();

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (question) => new Promise((resolve) => rl.question(question, resolve));

const logStep = (label) => console.log(`\n▶ ${label}`);

async function main() {
  console.log('=========================================');
  console.log('   🏗️   AI Content Studio — Master Project');
  console.log('=========================================');

  const topic = await ask('\nWhat topic should this content suite be about? ');
  if (!topic.trim()) {
    console.log('No topic provided. Exiting.');
    rl.close();
    return;
  }

  const outputDir = ensureOutputDir(topic);
  const manifest = { topic, generatedAt: new Date().toISOString(), steps: [] };

  // ---- 1. Content Creation ----
  logStep('Generating article...');
  let article;
  try {
    const { text, modelUsed } = await generateArticle(topic);
    article = text;
    console.log(`  ✓ Article generated (${article.split(/\s+/).length} words, model: ${modelUsed})`);
    manifest.steps.push({ step: 'article', status: 'success', modelUsed });
  } catch (err) {
    console.error(`  ✗ Article generation failed: ${err.message}`);
    manifest.steps.push({ step: 'article', status: 'failed', error: err.message });
    article = `# ${topic}\n\n(Article generation failed — see manifest.json for details.)`;
  }

  logStep('Summarizing article...');
  let summary;
  try {
    summary = await generateSummary(article);
    console.log('  ✓ Summary generated');
    manifest.steps.push({ step: 'summary', status: 'success' });
  } catch (err) {
    console.error(`  ✗ Summary generation failed: ${err.message}`);
    summary = 'Summary unavailable.';
    manifest.steps.push({ step: 'summary', status: 'failed', error: err.message });
  }

  logStep('Writing social posts...');
  let socialPosts;
  try {
    socialPosts = await generateSocialPosts(topic, article);
    console.log('  ✓ Social posts generated (twitter, linkedin, instagram)');
    manifest.steps.push({ step: 'socialPosts', status: 'success' });
  } catch (err) {
    console.error(`  ✗ Social post generation failed: ${err.message}`);
    socialPosts = { twitter: '', linkedin: '', instagram: '' };
    manifest.steps.push({ step: 'socialPosts', status: 'failed', error: err.message });
  }

  writeTextAssets(outputDir, { article, summary, socialPosts });

  // ---- 2. Visual Design ----
  logStep('Generating header image (dall-e-3, falls back to gpt-image-1)...');
  try {
    const { modelUsed } = await generateHeaderImage(topic, outputDir);
    console.log(`  ✓ Header saved (model: ${modelUsed})`);
    manifest.steps.push({ step: 'headerImage', status: 'success', modelUsed });
  } catch (err) {
    console.error(`  ✗ Header image failed: ${err.message}`);
    manifest.steps.push({ step: 'headerImage', status: 'failed', error: err.message });
  }

  logStep('Generating thumbnail (gpt-image-1, falls back to dall-e-3)...');
  try {
    const { modelUsed } = await generateThumbnail(topic, outputDir);
    console.log(`  ✓ Thumbnail saved (model: ${modelUsed})`);
    manifest.steps.push({ step: 'thumbnail', status: 'success', modelUsed });
  } catch (err) {
    console.error(`  ✗ Thumbnail failed: ${err.message}`);
    manifest.steps.push({ step: 'thumbnail', status: 'failed', error: err.message });
  }

  // ---- 3. Audio Production ----
  logStep('Generating narration (gpt-4o-mini-tts, falls back to tts-1)...');
  try {
    const { modelUsed } = await generateNarration(article, outputDir);
    console.log(`  ✓ Narration saved (model: ${modelUsed})`);
    manifest.steps.push({ step: 'narration', status: 'success', modelUsed });
  } catch (err) {
    console.error(`  ✗ Narration failed: ${err.message}`);
    manifest.steps.push({ step: 'narration', status: 'failed', error: err.message });
  }

  // ---- 4. Quality control record + 5. Export ----
  writeManifest(outputDir, manifest);

  logStep('Packaging content suite...');
  const zipPath = await zipContentSuite(outputDir);
  console.log(`  ✓ Packaged as ${zipPath}`);

  const failedSteps = manifest.steps.filter((s) => s.status === 'failed');

  console.log('\n=========================================');
  console.log(`✅ Content suite ready: ${outputDir}/`);
  console.log(`📦 Zipped: ${zipPath}`);
  if (failedSteps.length) {
    console.log(`⚠  ${failedSteps.length} step(s) had issues — see manifest.json for details:`);
    failedSteps.forEach((s) => console.log(`   - ${s.step}: ${s.error}`));
  } else {
    console.log('🎉 All steps completed successfully.');
  }
  console.log('=========================================');

  rl.close();
}

main().catch((err) => {
  console.error('\n❌ Fatal error:', err.message);
  rl.close();
  process.exit(1);
});
