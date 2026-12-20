export type SoundName = 'jump' | 'stomp' | 'tail' | 'collect' | 'colored' | 'gobbo' | 'hit' | 'life' | 'portal' | 'enemy' | 'click';

interface SoundDefinition {
  from: number;
  to: number;
  duration: number;
  type: OscillatorType;
  volume: number;
}

const SOUNDS: Record<SoundName, SoundDefinition> = {
  jump: { from: 420, to: 680, duration: 0.12, type: 'square', volume: 0.04 },
  stomp: { from: 120, to: 45, duration: 0.25, type: 'sawtooth', volume: 0.07 },
  tail: { from: 260, to: 90, duration: 0.12, type: 'square', volume: 0.04 },
  collect: { from: 740, to: 980, duration: 0.08, type: 'sine', volume: 0.035 },
  colored: { from: 520, to: 1040, duration: 0.25, type: 'triangle', volume: 0.05 },
  gobbo: { from: 660, to: 1320, duration: 0.3, type: 'sine', volume: 0.05 },
  hit: { from: 180, to: 70, duration: 0.25, type: 'sawtooth', volume: 0.06 },
  life: { from: 523, to: 1046, duration: 0.4, type: 'triangle', volume: 0.06 },
  portal: { from: 330, to: 990, duration: 0.5, type: 'sine', volume: 0.05 },
  enemy: { from: 140, to: 60, duration: 0.18, type: 'square', volume: 0.05 },
  click: { from: 440, to: 440, duration: 0.05, type: 'sine', volume: 0.025 },
};

export class AudioFX {
  private context: AudioContext | null = null;
  private muted: boolean;

  constructor(muted = false) {
    this.muted = muted;
  }

  get isMuted(): boolean {
    return this.muted;
  }

  unlock(): void {
    if (!this.context) this.context = new AudioContext();
    if (this.context.state === 'suspended') void this.context.resume();
  }

  toggle(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  play(name: SoundName): void {
    if (this.muted) return;
    this.unlock();
    if (!this.context) return;
    const definition = SOUNDS[name];
    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = definition.type;
    oscillator.frequency.setValueAtTime(definition.from, now);
    oscillator.frequency.exponentialRampToValueAtTime(definition.to, now + definition.duration);
    gain.gain.setValueAtTime(definition.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + definition.duration);
    oscillator.connect(gain);
    gain.connect(this.context.destination);
    oscillator.start(now);
    oscillator.stop(now + definition.duration);
  }
}
