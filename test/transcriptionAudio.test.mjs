import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DeepgramService } from '../overlay-src/lib/deepgram.ts';

test('transcription reports a denied system audio request', async (t) => {
  t.mock.getter(globalThis, 'navigator', () => ({
    mediaDevices: { getDisplayMedia: async () => { throw new Error('Permission denied'); } },
  }));
  const errors = [];
  const service = new DeepgramService(async () => 'unused', () => {}, (error) => errors.push(error.message));
  await service.start({ source: 'system' });
  assert.deepEqual(errors, ['Permission denied']);
});

test('transcription reports a system audio track that has already ended', async (t) => {
  let stopped = false;
  const track = { readyState: 'ended', stop: () => { stopped = true; } };
  t.mock.getter(globalThis, 'navigator', () => ({
    mediaDevices: { getDisplayMedia: async () => ({
      getVideoTracks: () => [], getAudioTracks: () => [track], getTracks: () => [track],
    }) },
  }));
  const errors = [];
  const service = new DeepgramService(async () => 'unused', () => {}, (error) => errors.push(error.message));
  await service.start({ source: 'system' });
  assert.equal(stopped, true);
  assert.match(errors[0], /System audio is unavailable/);
});

test('microphone denial shows an actionable error', async (t) => {
  t.mock.getter(globalThis, 'navigator', () => ({
    mediaDevices: { getUserMedia: async () => { throw new DOMException('Permission denied', 'NotAllowedError'); } },
  }));
  const errors = [];
  const service = new DeepgramService(async () => 'unused', () => {}, (error) => errors.push(error.message));
  await service.start({ source: 'microphone' });
  assert.match(errors[0], /Microphone access was denied/);
});

function mockAudio(t) {
  const track = (kind) => ({ kind, readyState: 'live', onended: null, stop() { this.readyState = 'ended'; } });
  const audio = track('audio');
  const video = track('video');
  class Stream {
    constructor(tracks) { this.tracks = tracks; }
    getTracks() { return this.tracks; }
    getAudioTracks() { return this.tracks.filter((item) => item.kind === 'audio'); }
    getVideoTracks() { return this.tracks.filter((item) => item.kind === 'video'); }
  }
  const sockets = [];
  class Socket {
    static OPEN = 1;
    readyState = 0;
    sent = [];
    constructor() { sockets.push(this); }
    send(data) { this.sent.push(data); }
    close() { this.readyState = 3; this.onclose?.({ reason: '' }); }
    open() { this.readyState = Socket.OPEN; this.onopen?.(); }
  }
  const recorders = [];
  class Recorder {
    static isTypeSupported() { return true; }
    state = 'inactive';
    constructor(stream) { this.stream = stream; recorders.push(this); }
    start() { this.state = 'recording'; }
    stop() { this.state = 'inactive'; }
  }
  for (const [name, value] of Object.entries({ MediaStream: Stream, WebSocket: Socket, MediaRecorder: Recorder })) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => descriptor ? Object.defineProperty(globalThis, name, descriptor) : delete globalThis[name]);
  }
  t.mock.getter(globalThis, 'navigator', () => ({ mediaDevices: {
    getDisplayMedia: async () => new Stream([video, audio]),
    getUserMedia: async () => new Stream([audio]),
  } }));
  return { audio, video, sockets, recorders };
}

test('system capture stays alive but only audio is recorded and all tracks stop on exit', async (t) => {
  const { audio, video, sockets, recorders } = mockAudio(t);
  const errors = [];
  const service = new DeepgramService(async () => 'test-token', () => {}, (error) => errors.push(error));
  t.after(() => service.stop());
  await service.start({ source: 'system' });
  sockets[0].open();
  assert.equal(video.readyState, 'live');
  assert.deepEqual(recorders[0].stream.getTracks(), [audio]);
  const data = new Blob(['test audio']);
  recorders[0].ondataavailable({ data });
  assert.deepEqual(sockets[0].sent, [data]);
  service.stop();
  assert.equal(audio.readyState, 'ended');
  assert.equal(video.readyState, 'ended');
  assert.equal(recorders[0].state, 'inactive');
  assert.deepEqual(errors, []);
});

test('an audio device disconnect stops recording and reports the failure', async (t) => {
  const { audio, sockets, recorders } = mockAudio(t);
  const errors = [];
  const service = new DeepgramService(async () => 'test-token', () => {}, (error) => errors.push(error.message));
  t.after(() => service.stop());
  await service.start({ source: 'microphone' });
  sockets[0].open();
  audio.onended();
  assert.match(errors[0], /Audio capture stopped/);
  assert.equal(recorders[0].state, 'inactive');
  assert.equal(sockets[0].readyState, 3);
  assert.equal(errors.length, 1);
});

test('a transcription connection closing releases capture instead of silently recording', async (t) => {
  const { audio, video, sockets } = mockAudio(t);
  const errors = [];
  const service = new DeepgramService(async () => 'test-token', () => {}, (error) => errors.push(error.message));
  t.after(() => service.stop());
  await service.start({ source: 'system' });
  sockets[0].open();
  sockets[0].close();
  assert.match(errors[0], /transcription disconnected/);
  assert.equal(audio.readyState, 'ended');
  assert.equal(video.readyState, 'ended');
  assert.equal(errors.length, 1);
});

test('stopping while capture is pending releases late tracks without opening a connection', async (t) => {
  const { audio, video, sockets } = mockAudio(t);
  let resolveCapture;
  t.mock.getter(globalThis, 'navigator', () => ({ mediaDevices: {
    getDisplayMedia: () => new Promise((resolve) => { resolveCapture = resolve; }),
  } }));
  const service = new DeepgramService(async () => 'unused', () => {}, () => assert.fail('Unexpected error'));
  const pending = service.start({ source: 'system' });
  service.stop();
  resolveCapture(new MediaStream([video, audio]));
  await pending;
  assert.equal(audio.readyState, 'ended');
  assert.equal(video.readyState, 'ended');
  assert.equal(sockets.length, 0);
});
