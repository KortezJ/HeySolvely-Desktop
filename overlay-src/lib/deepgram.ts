
/**
 * Deepgram WebSocket integration for real-time transcription
 */

import { getTranscriptionQuery } from '../../shared/transcriptionLanguages.js';

export type LectureAudioSource = 'microphone' | 'system';

export type TranscriptionLanguage = string;

export interface DeepgramAudioOptions {
  source: LectureAudioSource;
  deviceId?: string;
}

export interface DeepgramResult {
  channel: {
    alternatives: Array<{
      transcript: string;
      confidence: number;
    }>;
  };
  is_final: boolean;
  speech_final: boolean;
  metadata: {
    request_id: string;
  };
}

export class DeepgramService {
  private socket: WebSocket | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private activeStream: MediaStream | null = null;
  private tokenProvider: () => Promise<string>;
  private generation = 0;
  private language: string;
  private onTranscript: (text: string, isFinal: boolean) => void;
  private onError: (error: any) => void;
  private prepareAudio?: (options: DeepgramAudioOptions) => Promise<void>;

  constructor(
    tokenProvider: () => Promise<string>,
    onTranscript: (text: string, isFinal: boolean) => void,
    onError: (error: any) => void,
    language: string = 'en',
    prepareAudio?: (options: DeepgramAudioOptions) => Promise<void>
  ) {
    this.tokenProvider = tokenProvider;
    this.onTranscript = onTranscript;
    this.onError = onError;
    this.language = language;
    this.prepareAudio = prepareAudio;
  }

  private async acquireAudioStream(options: DeepgramAudioOptions): Promise<MediaStream> {
    if (options.source === 'system') {
      // Keep the display capture alive until Stop: audio and video can share
      // a capture session. Only the audio tracks are passed to MediaRecorder.
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 1 },
        audio: true,
      });

      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0 || audioTracks.every((track) => track.readyState === 'ended')) {
        stream.getTracks().forEach((t) => t.stop());
        throw new Error(
          'System audio is unavailable. On Mac, open System Settings → Privacy & Security → Screen & System Audio Recording, allow HeySolvely under System Audio Recording Only, then restart the app.'
        );
      }

      return stream;
    }

    const audioConstraints: MediaTrackConstraints = {};
    if (options.deviceId) {
      audioConstraints.deviceId = { ideal: options.deviceId };
    }

    try {
      return await navigator.mediaDevices.getUserMedia({ audio: audioConstraints });
    } catch (error) {
      if (error instanceof Error && error.name === 'NotAllowedError') {
        throw new Error('Microphone access was denied. Allow HeySolvely in your microphone privacy settings, then restart the app.');
      }
      throw error;
    }
  }

  private pickRecorderMimeType(): string | undefined {
    const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'video/webm'];
    for (const mime of candidates) {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    }
    return undefined;
  }

  async start(audioOptions: DeepgramAudioOptions = { source: 'microphone' }) {
    this.stop();
    const generation = this.generation;
    try {
      if (this.prepareAudio) {
        await this.prepareAudio(audioOptions);
        if (generation !== this.generation) return;
      }
      const stream = await this.acquireAudioStream(audioOptions);
      if (generation !== this.generation) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      this.activeStream = stream;
      const fail = (error: Error) => {
        if (generation !== this.generation) return;
        this.stop();
        this.onError(error);
      };
      const audioTracks = stream.getAudioTracks();
      if (!audioTracks.length || audioTracks.every((track) => track.readyState === 'ended')) {
        throw new Error('The selected audio source is unavailable. Check your audio settings and try again.');
      }
      for (const track of audioTracks) {
        track.onended = () => fail(new Error('Audio capture stopped. Check the selected audio source and its permissions, then press Start again.'));
      }

      const token = await this.tokenProvider();
      if (!token) throw new Error('Audio transcription is not configured for this account.');
      if (generation !== this.generation) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      const url = `wss://api.deepgram.com/v1/listen?${getTranscriptionQuery(this.language)}`;

      const socket = new WebSocket(url, ['bearer', token]);
      this.socket = socket;

      socket.onopen = () => {
        if (this.socket !== socket) return;
        console.log(`Deepgram WebSocket connected (language: ${this.language}, source: ${audioOptions.source})`);

        try {
          const audioStream = new MediaStream(audioTracks);
          const mimeType = this.pickRecorderMimeType();
          this.mediaRecorder = mimeType
            ? new MediaRecorder(audioStream, { mimeType })
            : new MediaRecorder(audioStream);

          this.mediaRecorder.ondataavailable = (event) => {
            if (event.data.size > 0 && this.socket === socket && socket.readyState === WebSocket.OPEN) {
              socket.send(event.data);
            }
          };
          this.mediaRecorder.onerror = () => fail(new Error('Audio recording failed. Check your audio input and try again.'));
          this.mediaRecorder.start(250);
        } catch (error) {
          fail(error instanceof Error ? error : new Error('Audio recording could not start.'));
        }
      };

      socket.onmessage = (message) => {
        if (this.socket !== socket) return;
        const data = JSON.parse(message.data) as DeepgramResult;
        if (data.channel?.alternatives[0]) {
          const transcript = data.channel.alternatives[0].transcript;
          if (transcript) {
            this.onTranscript(transcript, data.is_final);
          }
        }
      };

      socket.onerror = (error) => {
        if (this.socket !== socket) return;
        console.error('Deepgram WebSocket error:', error);
        fail(new Error('Could not connect to audio transcription. Check your internet connection and try again.'));
      };

      socket.onclose = (event) => {
        if (this.socket !== socket) return;
        console.log('Deepgram WebSocket closed', event.reason);
        fail(new Error('Audio transcription disconnected. Press Start to reconnect.'));
      };
    } catch (err) {
      if (generation !== this.generation) return;
      console.error('Failed to start Deepgram:', err);
      this.stop();
      this.onError(err);
    }
  }

  stop() {
    this.generation += 1;
    const socket = this.socket;
    this.socket = null;
    if (this.mediaRecorder) {
      try {
        if (this.mediaRecorder.state !== 'inactive') this.mediaRecorder.stop();
      } catch {
        /* ignore */
      }
      this.mediaRecorder = null;
    }
    if (this.activeStream) {
      this.activeStream.getTracks().forEach((track) => {
        track.onended = null;
        track.stop();
      });
      this.activeStream = null;
    }
    if (socket) {
      socket.onopen = null;
      socket.onmessage = null;
      socket.onerror = null;
      socket.onclose = null;
      socket.close();
    }
  }
}
