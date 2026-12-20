import assert from 'node:assert/strict';
import test from 'node:test';
import { ActiveRequestRegistry } from '../electron/aiRequestRegistry.js';
import {
  normalizeScreenIndex,
  resolveDesktopAudio,
  selectScreenSource,
} from '../electron/capturePolicy.js';
import { generateOverlayAnswer } from '../electron/geminiOverlay.js';
import { canTransition, SESSION_EVENTS } from '../shared/sessionProtocol.js';

const baseRequest = {
  accessToken: 'test-access-token',
  publishableKey: 'sb_publishable_test',
  requestId: 'request-123',
  system: 'You are a test assistant.',
  user: 'What is 2 + 2?',
};

test('request registry rejects duplicate ids and supports cancellation lookup', () => {
  const registry = new ActiveRequestRegistry();
  const request = { controller: new AbortController() };
  assert.equal(registry.set('request-1', request), true);
  assert.equal(registry.set('request-1', request), false);
  assert.equal(registry.size, 1);
  registry.get('request-1').controller.abort();
  assert.equal(registry.get('request-1').controller.signal.aborted, true);
  registry.delete('request-1');
  assert.equal(registry.size, 0);
});

test('assistant adapter sends authenticated requests to the Supabase Edge Function', async () => {
  const result = await generateOverlayAnswer({
    ...baseRequest,
    imageBase64: 'data:image/png;base64,AA==',
    autoScan: true,
    thinkingLevel: 'medium',
    fetchImpl: async (url, init) => {
      assert.equal(url, 'https://rssgynevazhbaynpcxpp.supabase.co/functions/v1/assistant-ai');
      const headers = new Headers(init.headers);
      assert.equal(headers.get('Authorization'), 'Bearer test-access-token');
      assert.equal(headers.get('apikey'), 'sb_publishable_test');
      const body = JSON.parse(init.body);
      assert.equal(body.requestId, 'request-123');
      assert.equal(body.autoScan, true);
      assert.equal(body.imageBase64, 'data:image/png;base64,AA==');
      assert.equal(body.isSmart, true);
      return Response.json({ answer: '4', usage: { status: 'succeeded', successfulScan: true } });
    },
  });
  assert.deepEqual(result, { answer: '4', usage: { status: 'succeeded', successfulScan: true } });
});

test('assistant adapter forwards the completed answer as one response delta', async () => {
  const deltas = [];
  const result = await generateOverlayAnswer({
    ...baseRequest,
    onDelta: (delta) => deltas.push(delta),
    fetchImpl: async () => Response.json({ answer: 'completed answer', usage: { usefulAnswer: true } }),
  });
  assert.deepEqual(result, { answer: 'completed answer', usage: { usefulAnswer: true } });
  assert.deepEqual(deltas, ['completed answer']);
});

test('Gemini adapter converts an external abort into a cancellation error', async () => {
  const controller = new AbortController();
  const pendingFetch = (_url, options) => new Promise((_resolve, reject) => {
    options.signal.addEventListener('abort', () => {
      const error = new Error('Aborted');
      error.name = 'AbortError';
      reject(error);
    }, { once: true });
  });
  const pending = generateOverlayAnswer({
    ...baseRequest,
    signal: controller.signal,
    fetchImpl: pendingFetch,
  });
  controller.abort();
  await assert.rejects(pending, /cancelled/i);
});

test('session protocol exposes the required lifecycle transitions and events', () => {
  assert.equal(canTransition('idle', 'starting'), true);
  assert.equal(canTransition('thinking', 'responding'), true);
  assert.equal(canTransition('active', 'idle'), false);
  assert.equal(SESSION_EVENTS.AI_DELTA, 'assistant:ai-response-delta');
  assert.equal(SESSION_EVENTS.STOPPED, 'assistant:session-stopped');
});

test('capture policy clamps displays, selects the requested display, and keeps audio opt-in', () => {
  assert.equal(normalizeScreenIndex(-2, 2), 0);
  assert.equal(normalizeScreenIndex(9, 2), 1);
  const sources = [{ display_id: 'primary' }, { display_id: 'secondary' }];
  assert.deepEqual(selectScreenSource(sources, 'secondary', 0), sources[1]);
  assert.equal(resolveDesktopAudio({ requested: false, platform: 'win32' }), null);
  assert.equal(resolveDesktopAudio({ requested: true, platform: 'win32' }), 'loopback');
  assert.equal(resolveDesktopAudio({ requested: true, platform: 'darwin' }), 'loopback');
});
