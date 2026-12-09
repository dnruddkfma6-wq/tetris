// Synthesized 8-bit chiptune sound effects & retro arcade BGM via Web Audio API

interface NoteStep {
  lead: number | null; // MIDI note
  bass: number | null; // MIDI note
  beats: number;
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Original folk-dance inspired 8-bit retro puzzle melody loop (Korobeiniki cadence style)
const BGM_SEQUENCE: NoteStep[] = [
  // Bar 1-2
  { lead: 76, bass: 52, beats: 1 },
  { lead: 71, bass: 59, beats: 0.5 },
  { lead: 72, bass: 52, beats: 0.5 },
  { lead: 74, bass: 59, beats: 1 },
  { lead: 72, bass: 52, beats: 0.5 },
  { lead: 71, bass: 59, beats: 0.5 },
  // Bar 3-4
  { lead: 69, bass: 45, beats: 1 },
  { lead: 69, bass: 52, beats: 0.5 },
  { lead: 72, bass: 45, beats: 0.5 },
  { lead: 76, bass: 52, beats: 1 },
  { lead: 74, bass: 45, beats: 0.5 },
  { lead: 72, bass: 52, beats: 0.5 },
  // Bar 5-6
  { lead: 71, bass: 56, beats: 1.5 },
  { lead: 72, bass: 52, beats: 0.5 },
  { lead: 74, bass: 56, beats: 1 },
  { lead: 76, bass: 52, beats: 1 },
  // Bar 7-8
  { lead: 72, bass: 45, beats: 1 },
  { lead: 69, bass: 52, beats: 1 },
  { lead: 69, bass: 45, beats: 1 },
  { lead: null, bass: 52, beats: 1 },
  // Phrase B
  { lead: null, bass: 50, beats: 0.5 },
  { lead: 74, bass: 57, beats: 1 },
  { lead: 77, bass: 50, beats: 0.5 },
  { lead: 81, bass: 57, beats: 1 },
  { lead: 79, bass: 50, beats: 0.5 },
  { lead: 77, bass: 57, beats: 0.5 },
  // Bar 11-12
  { lead: 76, bass: 48, beats: 1.5 },
  { lead: 72, bass: 55, beats: 0.5 },
  { lead: 76, bass: 48, beats: 1 },
  { lead: 74, bass: 55, beats: 0.5 },
  { lead: 72, bass: 48, beats: 0.5 },
  // Bar 13-14
  { lead: 71, bass: 52, beats: 1 },
  { lead: 71, bass: 59, beats: 0.5 },
  { lead: 72, bass: 52, beats: 0.5 },
  { lead: 74, bass: 59, beats: 1 },
  { lead: 76, bass: 52, beats: 1 },
  // Bar 15-16
  { lead: 72, bass: 45, beats: 1 },
  { lead: 69, bass: 52, beats: 1 },
  { lead: 69, bass: 45, beats: 1 },
  { lead: null, bass: 52, beats: 1 },
];

class RetroAudioEngine {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private bgmEnabled = true;
  private bgmTimer: number | null = null;
  private stepIndex = 0;
  private nextNoteTime = 0;
  private currentLevel = 1;
  private isPlayingBgm = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setPreferences(sfx: boolean, bgm: boolean) {
    this.sfxEnabled = sfx;
    this.bgmEnabled = bgm;
    if (!bgm && this.isPlayingBgm) {
      this.stopBgm();
    }
  }

  public setLevel(level: number) {
    this.currentLevel = level;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    startTime?: number,
    slideToFreq?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = startTime ?? ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideToFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideToFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  public playMove() {
    if (!this.sfxEnabled) return;
    this.playTone(320, 0.032, 'square', 0.035);
  }

  public playRotate() {
    if (!this.sfxEnabled) return;
    this.playTone(480, 0.055, 'square', 0.045, undefined, 680);
  }

  public playSoftDrop() {
    if (!this.sfxEnabled) return;
    this.playTone(210, 0.025, 'triangle', 0.04);
  }

  public playHardDrop() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playTone(170, 0.09, 'triangle', 0.11, ctx.currentTime, 55);
    this.playTone(95, 0.06, 'square', 0.045, ctx.currentTime, 40);
  }

  public playHold() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.playTone(440, 0.045, 'square', 0.04, t);
    this.playTone(587, 0.055, 'square', 0.04, t + 0.045);
  }

  public playLineClear(lines: number) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    if (lines >= 4) {
      // Tetris 4-line fanfare
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((f, idx) => {
        this.playTone(f, 0.11, 'square', 0.075, t + idx * 0.055);
      });
    } else {
      const notes = lines === 3 ? [440, 554.37, 659.25, 880] : lines === 2 ? [440, 554.37, 659.25] : [440, 587.33];
      notes.forEach((f, idx) => {
        this.playTone(f, 0.085, 'square', 0.06, t + idx * 0.045);
      });
    }
  }

  public playLevelUp() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this.playTone(f, 0.09, 'triangle', 0.08, t + idx * 0.06);
    });
  }

  public playGameOver() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    [392, 369.99, 349.23, 329.63, 261.63].forEach((f, idx) => {
      this.playTone(f, 0.16, 'sawtooth', 0.06, t + idx * 0.13);
    });
  }

  public startBgm() {
    if (!this.bgmEnabled || this.isPlayingBgm) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.isPlayingBgm = true;
    this.stepIndex = 0;
    this.nextNoteTime = ctx.currentTime + 0.05;

    const scheduleAheadTime = 0.15;
    const scheduler = () => {
      if (!this.isPlayingBgm || !this.bgmEnabled || !this.ctx) return;
      while (this.nextNoteTime < this.ctx.currentTime + scheduleAheadTime) {
        const step = BGM_SEQUENCE[this.stepIndex];
        const bpm = Math.min(168, 128 + (this.currentLevel - 1) * 4);
        const secondsPerBeat = 60 / bpm;
        const dur = step.beats * secondsPerBeat;

        if (step.lead !== null) {
          this.playTone(midiToFreq(step.lead), dur * 0.85, 'square', 0.024, this.nextNoteTime);
        }
        if (step.bass !== null) {
          this.playTone(midiToFreq(step.bass), dur * 0.8, 'triangle', 0.036, this.nextNoteTime);
        }

        this.nextNoteTime += dur;
        this.stepIndex = (this.stepIndex + 1) % BGM_SEQUENCE.length;
      }
    };

    this.bgmTimer = window.setInterval(scheduler, 40);
  }

  public stopBgm() {
    this.isPlayingBgm = false;
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

export const retroAudio = new RetroAudioEngine();
