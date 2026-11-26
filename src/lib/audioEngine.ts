// Procedural Web Audio engine for Appy starter soundtracks & creator music previews
class AppyAudioEngine {
  private ctx: AudioContext | null = null;
  private timer: number | null = null;
  private currentTrackId: string | null = null;
  private step = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public start(trackId: string, speed = 1): void {
    if (trackId === 'original') {
      this.stop();
      return;
    }
    if (this.currentTrackId === trackId && this.timer !== null) {
      return;
    }
    this.stop();
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.currentTrackId = trackId;
    this.step = 0;

    const presets: Record<string, { bpm: number; notes: number[]; wave: OscillatorType; bass: number[] }> = {
      'dhaka-lofi': {
        bpm: 84,
        notes: [261.63, 329.63, 392.0, 493.88, 349.23, 440.0, 392.0, 329.63],
        bass: [130.81, 130.81, 174.61, 146.83],
        wave: 'triangle',
      },
      'neon-drop': {
        bpm: 122,
        notes: [220.0, 261.63, 329.63, 440.0, 392.0, 329.63, 293.66, 261.63],
        bass: [110.0, 110.0, 87.31, 98.0],
        wave: 'sawtooth',
      },
      'street-beat': {
        bpm: 108,
        notes: [293.66, 349.23, 440.0, 523.25, 440.0, 392.0, 349.23, 329.63],
        bass: [146.83, 146.83, 116.54, 130.81],
        wave: 'triangle',
      },
      'sunset-acoustic': {
        bpm: 92,
        notes: [329.63, 392.0, 493.88, 587.33, 493.88, 392.0, 440.0, 329.63],
        bass: [164.81, 146.83, 130.81, 123.47],
        wave: 'sine',
      },
      'midnight-synth': {
        bpm: 96,
        notes: [246.94, 293.66, 369.99, 440.0, 369.99, 329.63, 293.66, 246.94],
        bass: [123.47, 110.0, 98.0, 110.0],
        wave: 'sine',
      },
    };

    const preset = presets[trackId] || presets['dhaka-lofi'];
    const stepMs = Math.max(120, Math.round((60000 / (preset.bpm * Math.max(0.5, Math.min(2, speed)))) / 2));

    const triggerStep = () => {
      if (!this.ctx || this.currentTrackId !== trackId) return;
      const now = this.ctx.currentTime;
      const idx = this.step;

      // Soft melodic pluck
      if (idx % 2 === 0 || trackId === 'neon-drop') {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = trackId === 'neon-drop' ? 1400 : 950;

        osc.type = preset.wave;
        osc.frequency.setValueAtTime(preset.notes[idx % preset.notes.length], now);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.045, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.34);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.36);
      }

      // Warm kick / bass pulse on beat
      if (idx % 4 === 0) {
        const bassOsc = this.ctx.createOscillator();
        const bassGain = this.ctx.createGain();
        bassOsc.type = 'sine';
        const bassFreq = preset.bass[Math.floor(idx / 4) % preset.bass.length];
        bassOsc.frequency.setValueAtTime(bassFreq, now);
        bassOsc.frequency.exponentialRampToValueAtTime(Math.max(42, bassFreq * 0.55), now + 0.22);

        bassGain.gain.setValueAtTime(0.001, now);
        bassGain.gain.exponentialRampToValueAtTime(0.09, now + 0.015);
        bassGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.28);

        bassOsc.connect(bassGain);
        bassGain.connect(this.ctx.destination);
        bassOsc.start(now);
        bassOsc.stop(now + 0.3);
      }

      // Crisp hi-hat tick
      if (idx % 2 === 1 && (trackId === 'neon-drop' || trackId === 'street-beat' || trackId === 'dhaka-lofi')) {
        const bufferSize = Math.floor(this.ctx.sampleRate * 0.03);
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.3));
        }
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 5000;
        const hatGain = this.ctx.createGain();
        hatGain.gain.value = 0.018;
        noise.connect(hp);
        hp.connect(hatGain);
        hatGain.connect(this.ctx.destination);
        noise.start(now);
      }

      this.step += 1;
    };

    triggerStep();
    this.timer = window.setInterval(triggerStep, stepMs);
  }

  public stop(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    this.currentTrackId = null;
  }
}

export const appyAudio = new AppyAudioEngine();
