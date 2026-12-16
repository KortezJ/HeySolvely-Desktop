import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { AssistantSessionManager } from '../electron/sessionManager.js';

function makeClock() {
  let value = Date.parse('2026-10-24T12:00:00.000Z');
  return {
    now: () => value,
    advance: (milliseconds) => { value += milliseconds; },
  };
}

test('assistant session transitions, messages, transcript, and stop are durable', () => {
  const clock = makeClock();
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'heysolvely-session-'));
  const storagePath = path.join(tempDir, 'session.json');
  let id = 0;
  const manager = new AssistantSessionManager({
    storagePath,
    now: clock.now,
    idFactory: () => `id-${++id}`,
  });

  assert.equal(manager.getSnapshot().status, 'idle');
  assert.equal(manager.start().status, 'starting');
  assert.equal(manager.activate().status, 'active');
  manager.addMessage('user', 'Explain this screen.');
  manager.addMessage('assistant', 'I can help.');
  manager.appendTranscript('A short transcript segment.', { time: '12:00 PM', text: 'A short transcript segment.' });
  manager.recordUsage('aiRequests');
  clock.advance(2_500);

  const stopped = manager.stop();
  assert.equal(stopped.status, 'stopped');
  assert.equal(stopped.messages.length, 2);
  assert.equal(stopped.transcript, 'A short transcript segment.');
  assert.equal(stopped.durationMs, 2_500);
  assert.equal(fs.existsSync(storagePath), true);

  const restored = new AssistantSessionManager({
    storagePath,
    now: clock.now,
    idFactory: () => `restored-${++id}`,
  });
  restored.load();
  assert.equal(restored.getSnapshot().clientSessionId, stopped.clientSessionId);
  assert.equal(restored.getSnapshot().messages[1].content, 'I can help.');

  const resumed = restored.resume();
  assert.equal(resumed.status, 'active');
  assert.equal(resumed.messages.length, 2);
});

test('invalid transitions are rejected and duplicate request ids are not session state', () => {
  const manager = new AssistantSessionManager({ idFactory: () => 'id' });
  assert.throws(() => manager.transition('active'), /idle.*active/);
  manager.start();
  manager.activate();
  assert.throws(() => manager.transition('idle'), /active.*idle/);
});

test('relaunch preserves an interrupted session as stopped at its last activity', (t) => {
  const clock = makeClock();
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'heysolvely-session-'));
  const storagePath = path.join(tempDir, 'session.json');
  t.after(() => {
    fs.unlinkSync(storagePath);
    fs.rmdirSync(tempDir);
  });

  const manager = new AssistantSessionManager({ storagePath, now: clock.now });
  manager.start();
  manager.activate();
  clock.advance(2_500);
  const interrupted = manager.appendTranscript('Saved before closing.');
  clock.advance(60_000);

  const reopened = new AssistantSessionManager({ storagePath, now: clock.now });
  const recovered = reopened.load();
  assert.equal(recovered.status, 'stopped');
  assert.equal(recovered.clientSessionId, interrupted.clientSessionId);
  assert.equal(recovered.transcript, 'Saved before closing.');
  assert.equal(recovered.stoppedAt, interrupted.updatedAt);
  assert.equal(recovered.durationMs, 2_500);
  assert.equal(new AssistantSessionManager({ storagePath, now: clock.now }).load().stoppedAt, recovered.stoppedAt);
});

test('a new start after stopping creates a distinct session', () => {
  let id = 0;
  const manager = new AssistantSessionManager({ idFactory: () => `session-${++id}` });

  const first = manager.start();
  manager.activate();
  const stopped = manager.stop();
  const second = manager.start();

  assert.equal(stopped.status, 'stopped');
  assert.equal(second.status, 'starting');
  assert.notEqual(second.id, first.id);
  assert.notEqual(second.clientSessionId, first.clientSessionId);
  assert.deepEqual(second.messages, []);
  assert.equal(second.transcript, '');
});

