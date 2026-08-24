/**
 * Quality-control helpers shared by every content module.
 *
 * withRetry:    retries a single operation a few times with backoff
 *               (handles transient network/rate-limit blips).
 * withFallback: tries an ordered list of named strategies (e.g. models)
 *               and moves to the next one if the current one fails outright.
 */

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function withRetry(fn, { retries = 2, delayMs = 1000, label = 'operation' } = {}) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      console.warn(`  ⚠ ${label} failed (attempt ${attempt + 1}/${retries + 1}): ${err.message}`);
      if (attempt < retries) {
        await sleep(delayMs * (attempt + 1));
      }
    }
  }
  throw lastError;
}

/**
 * steps: [{ name: string, fn: () => Promise<any> }, ...]
 * Each step is itself wrapped in withRetry before falling through to the next.
 */
export async function withFallback(steps, label = 'operation') {
  let lastError;
  for (const step of steps) {
    try {
      const result = await withRetry(step.fn, { retries: 1, delayMs: 800, label: `${label} (${step.name})` });
      return { result, usedFallback: step.name };
    } catch (err) {
      lastError = err;
      console.warn(`  ⚠ ${label}: "${step.name}" exhausted retries, trying next option...`);
    }
  }
  throw new Error(`${label}: all options failed. Last error: ${lastError.message}`);
}
