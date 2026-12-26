import { WeaponId } from './types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private noiseBuffer: AudioBuffer | null = null;

  public unlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.createNoiseBuffer();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      // Audio unavailable
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const length = this.ctx.sampleRate * 0.5;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  private playNoise(duration: number, freq: number, gainPeak: number, type: BiquadFilterType = 'bandpass'): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, now);
    filter.Q.setValueAtTime(1.1, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    gainPeak: number,
    wave: OscillatorType = 'triangle',
    delay = 0
  ): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public shoot(weapon: WeaponId, volumeScale = 1): void {
    if (this.muted || !this.ctx) return;
    const v = Math.min(1, Math.max(0.08, volumeScale));
    if (weapon === 'ar') {
      this.playNoise(0.09, 1300, 0.14 * v, 'bandpass');
      this.playTone(230, 75, 0.075, 0.11 * v, 'sawtooth');
    } else if (weapon === 'smg') {
      this.playNoise(0.06, 1950, 0.095 * v, 'bandpass');
      this.playTone(340, 110, 0.045, 0.07 * v, 'triangle');
    } else if (weapon === 'shotgun') {
      this.playNoise(0.22, 680, 0.24 * v, 'lowpass');
      this.playTone(155, 42, 0.18, 0.2 * v, 'sawtooth');
    } else {
      this.playNoise(0.24, 2400, 0.18 * v, 'highpass');
      this.playTone(720, 95, 0.22, 0.16 * v, 'sawtooth');
      this.playTone(1220, 260, 0.16, 0.08 * v, 'sine');
    }
  }

  public hit(crit = false): void {
    if (crit) {
      this.playTone(980, 1480, 0.08, 0.12, 'triangle');
      this.playTone(1320, 1860, 0.1, 0.09, 'sine', 0.03);
    } else {
      this.playTone(540, 320, 0.05, 0.075, 'triangle');
    }
  }

  public eliminate(): void {
    this.playTone(440, 660, 0.14, 0.11, 'triangle', 0);
    this.playTone(660, 880, 0.22, 0.12, 'sine', 0.08);
  }

  public pickup(): void {
    this.playTone(587, 880, 0.1, 0.08, 'sine', 0);
    this.playTone(880, 1175, 0.13, 0.07, 'triangle', 0.05);
  }

  public reload(): void {
    this.playTone(380, 260, 0.06, 0.06, 'square', 0);
    this.playTone(480, 660, 0.07, 0.06, 'triangle', 0.14);
  }

  public glooWall(): void {
    this.playNoise(0.14, 900, 0.12, 'lowpass');
    this.playTone(190, 420, 0.12, 0.1, 'sine');
  }

  public dash(): void {
    this.playNoise(0.18, 1200, 0.1, 'bandpass');
    this.playTone(260, 580, 0.14, 0.08, 'sine');
  }

  public heal(): void {
    this.playTone(440, 660, 0.16, 0.08, 'sine', 0);
    this.playTone(554, 830, 0.18, 0.08, 'sine', 0.08);
    this.playTone(659, 987, 0.22, 0.09, 'sine', 0.16);
  }

  public jumpPad(): void {
    this.playTone(220, 740, 0.22, 0.11, 'sine');
    this.playNoise(0.16, 1500, 0.07, 'bandpass');
  }

  public shrineUnlock(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, n * 1.01, 0.34, 0.1, 'triangle', i * 0.08);
    });
  }

  public airdrop(): void {
    this.playTone(310, 465, 0.3, 0.08, 'sawtooth', 0);
    this.playTone(465, 392, 0.4, 0.07, 'triangle', 0.24);
  }

  public zoneAlert(): void {
    this.playTone(392, 349, 0.24, 0.07, 'triangle', 0);
    this.playTone(349, 293, 0.28, 0.07, 'triangle', 0.22);
  }

  public victory(): void {
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    fanfare.forEach((n, i) => {
      this.playTone(n, n, i === fanfare.length - 1 ? 0.65 : 0.22, 0.12, 'triangle', i * 0.11);
    });
  }

  public defeat(): void {
    this.playTone(330, 260, 0.25, 0.1, 'triangle', 0);
    this.playTone(260, 196, 0.38, 0.1, 'sine', 0.22);
  }

  public click(): void {
    this.playTone(540, 680, 0.045, 0.05, 'sine');
  }
}

export const sound = new SoundEngine();
