/**
 * Retry a function with exponential backoff.
 * @param {Function} fn - Async function to retry. Receives attempt number (1-indexed).
 * @param {Object} options
 * @param {number} options.maxAttempts - Max retry attempts (default 3)
 * @param {number} options.baseDelay - Base delay in ms (default 1000)
 * @param {string} options.label - Label for logging
 */
export async function withRetry(fn, { maxAttempts = 3, baseDelay = 1000, label = 'operation' } = {}) {
  let lastError;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn(attempt);
    } catch (error) {
      lastError = error;
      if (attempt < maxAttempts) {
        const delay = baseDelay * Math.pow(2, attempt - 1);
        console.warn(`⚠️  ${label} failed (attempt ${attempt}/${maxAttempts}), retrying in ${delay}ms...`);
        console.warn(`   Error: ${error.message}`);
        await new Promise(r => setTimeout(r, delay));
      }
    }
  }
  throw new Error(`${label} failed after ${maxAttempts} attempts: ${lastError.message}`);
}
