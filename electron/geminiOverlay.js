const ASSISTANT_ENDPOINT = 'https://rssgynevazhbaynpcxpp.supabase.co/functions/v1/assistant-ai';
const REQUEST_TIMEOUT_MS = 60_000;

function userMessage(status, code) {
  if (status === 401) return 'Your HeySolvely session expired. Sign in again.';
  if (status === 402 || code === 'free_usage_limit') return 'You have used your free assistant requests. Upgrade to Pro to continue.';
  if (status === 429 || code === 'provider_rate_limit') return 'The AI service is busy right now. Please wait a moment and try again.';
  if (status === 413 || code === 'image_too_large') return 'The captured screen image is too large. Try again with a smaller screen area.';
  if (status === 503 || code === 'billing_unavailable' || code === 'assistant_unavailable') return 'HeySolvely is temporarily unavailable. Please try again shortly.';
  if (code === 'provider_error') return 'The AI service could not process that request. Please try again shortly.';
  if (code === 'empty_provider_response' || code === 'empty_response') return 'The AI service returned an empty response. Please try again.';
  if (code === 'invalid_request' || code === 'invalid_image' || code === 'request_too_large') return 'The request could not be sent. Try again, or capture a smaller screen area.';
  if (status === 499 || code === 'cancelled') return 'The AI request was cancelled.';
  return 'HeySolvely could not complete that request. Please try again.';
}

export async function generateOverlayAnswer({
  accessToken,
  publishableKey,
  requestId,
  autoScan = false,
  feature = 'homework_help',
  system,
  user,
  imageBase64,
  isSmart = false,
  thinkingLevel = 'minimal',
  isAnswerOnly = false,
  responseStyle = 'adaptive',
  fetchImpl = globalThis.fetch,
  signal: externalSignal,
  onDelta,
  timeoutMs = REQUEST_TIMEOUT_MS,
}) {
  if (typeof accessToken !== 'string' || !accessToken.trim()) throw new Error('Sign in to use HeySolvely.');
  if (typeof publishableKey !== 'string' || !publishableKey.trim()) throw new Error('HeySolvely is not configured for this installation.');

  const controller = new AbortController();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, Math.max(1, Number(timeoutMs) || REQUEST_TIMEOUT_MS));
  const abortExternal = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', abortExternal, { once: true });
  }

  try {
    const response = await fetchImpl(ASSISTANT_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        apikey: publishableKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requestId,
        autoScan,
        feature,
        system,
        text: user,
        imageBase64,
        isSmart: Boolean(isSmart || thinkingLevel === 'medium'),
        isAnswerOnly,
        responseStyle,
      }),
      signal: controller.signal,
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(userMessage(response.status, payload?.error));
      error.status = response.status;
      error.code = payload?.error;
      error.usage = payload?.usage;
      throw error;
    }

    const answer = typeof payload?.answer === 'string' ? payload.answer.trim() : '';
    if (!answer) throw new Error('HeySolvely did not return an answer. Please try again.');
    onDelta?.(answer);
    return { answer, usage: payload?.usage || null };
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new Error(timedOut ? 'The AI request timed out. Please try again.' : 'The AI request was cancelled.');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
    externalSignal?.removeEventListener?.('abort', abortExternal);
  }
}
