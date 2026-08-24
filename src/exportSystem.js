import fs from 'fs';
import path from 'path';
import archiver from 'archiver';

function slugify(text) {
  return (
    text
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 40) || 'content-suite'
  );
}

export function ensureOutputDir(topic) {
  const dir = path.join('output', slugify(topic));
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function writeTextAssets(dir, { article, summary, socialPosts }) {
  fs.writeFileSync(path.join(dir, 'article.md'), article);
  fs.writeFileSync(path.join(dir, 'summary.txt'), summary);
  fs.writeFileSync(path.join(dir, 'social-posts.json'), JSON.stringify(socialPosts, null, 2));
}

export function writeManifest(dir, manifest) {
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2));
}

/**
 * Zips the finished content-suite folder into a single downloadable archive.
 */
export async function zipContentSuite(dir) {
  const zipPath = `${dir}.zip`;
  return new Promise((resolve, reject) => {
    const output = fs.createWriteStream(zipPath);
    const archive = archiver('zip', { zlib: { level: 9 } });

    output.on('close', () => resolve(zipPath));
    archive.on('error', reject);

    archive.pipe(output);
    archive.directory(dir, false);
    archive.finalize();
  });
}
