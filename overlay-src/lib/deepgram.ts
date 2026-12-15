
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

  constructor(
    tokenProvider: () => Promise<string>,
    onTranscript: (text: string, isFinal: boolean) => void,
    onError: (error: any) => void,
    language: string = 'en'
  ) {
    this.tokenProvider = tokenProvider;
    this.onTranscript = onTranscript;
    this.onError = onError;
    this.language = language;
  }

  private async acquireAudioStream(options: DeepgramAudioOptions): Promise<MediaStream> {
    if (options.source === 'system') {
      // Electron grants the display source and Windows loopback audio through
      // setDisplayMediaRequestHandler in the main process. We request a video
      // track because Chromium's display-media flow requires one in some
      // versions, then discard it and keep only the system-audio track.
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });

      stream.getVideoTracks().forEach((track) => {
        track.stop();
        stream.removeTrack(track);
      });

      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0) {
        stream.getTracks().forEach((t) => t.stop());
        throw new Error(
          'System audio is not available. On Windows, enable loopback capture in Electron; on Mac, use a virtual audio device or microphone.'
        );
      }

      return new MediaStream(audioTracks);
    }

    const audioConstraints: MediaTrackConstraints = {};
    if (options.deviceId) {
      audioConstraints.deviceId = { ideal: options.deviceId };
    }

    return navigator.mediaDevices.getUserMedia({ audio: audioConstraints });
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
      const stream = await this.acquireAudioStream(audioOptions);
      if (generation !== this.generation) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      this.activeStream = stream;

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

        const mimeType = this.pickRecorderMimeType();
        this.mediaRecorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);

        this.mediaRecorder.ondataavailable = (event) => {
          if (event.data.size > 0 && this.socket === socket && socket.readyState === WebSocket.OPEN) {
            socket.send(event.data);
          }
        };

        this.mediaRecorder.start(250);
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
        this.onError(error);
      };

      socket.onclose = (event) => {
        console.log('Deepgram WebSocket closed', event.reason);
      };
    } catch (err) {
      if (generation !== this.captureGeneration) return;
      console.error('Failed to start Deepgram:', err);
      this.stop();
      this.onError(err);
    }
  }

  stop() {
    this.generation += 1;
    if (this.mediaRecorder) {
      try {
        if (this.mediaRecorder.state !== 'inactive') this.mediaRecorder.stop();
      } catch {
        /* ignore */
      }
      this.mediaRecorder = null;
    }
    if (this.activeStream) {
      this.activeStream.getTracks().forEach((track) => track.stop());
      this.activeStream = null;
    }
    if (this.socket) {
      this.socket.close();
    }
    this.socket = null;
  }
}
