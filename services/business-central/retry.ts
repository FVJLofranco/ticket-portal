// Transient network-level failures (flaky DNS, dropped connections, etc.) —
// the request never got a response at all, so it's always safe to retry.
// A real HTTP error response (a 4xx/5xx that was actually received) is never
// retried here; that's a genuine application error, not a network blip.
const RETRYABLE_ERROR_CODES = new Set([
  "ENOTFOUND",
  "EAI_AGAIN",
  "ECONNRESET",
  "ECONNREFUSED",
  "ETIMEDOUT",
  "ECONNABORTED",
]);

// axios attaches the OS error code directly to `err.code`; Node's native
// `fetch` (undici) wraps it as `TypeError: fetch failed` with the code on
// `err.cause.code` instead — check both shapes.
type NetErr = { code?: string; response?: unknown; cause?: { code?: string } } | null | undefined;
const errorCode = (err: NetErr) => err?.code ?? err?.cause?.code;

export const isRetryableNetworkError = (err: NetErr) =>
  !err?.response && RETRYABLE_ERROR_CODES.has(errorCode(err) ?? "");

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Retries `fn` on transient network errors only, with a short linear backoff.
export async function withNetworkRetry<T>(
  fn: () => Promise<T>,
  { attempts = 3, label = "request" }: { attempts?: number; label?: string } = {}
): Promise<T> {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt === attempts || !isRetryableNetworkError(err as NetErr)) throw err;
      console.warn(
        `${label} failed with ${errorCode(err as NetErr)} (attempt ${attempt}/${attempts}), retrying…`
      );
      await delay(attempt * 400);
    }
  }
  // Unreachable — the loop above always returns or throws.
  throw new Error(`Failed: ${label}`);
}
