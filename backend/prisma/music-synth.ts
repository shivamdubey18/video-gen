/**
 * Generates the built-in starter music: one loop-friendly track per mood, synthesized in code
 * (pads, bass, plucked arpeggios, light drums), so the library works with no licensed audio.
 * Output is 16-bit stereo WAV. Deterministic: the same preset always produces the same file.
 */
import type { MusicMood } from "@propreel/renderer/schema";

const SR = 32000;

type Preset = {
  mood: MusicMood;
  title: string;
  bpm: number;
  /** MIDI notes per chord; each chord lasts barsPerChord bars of 4/4. */
  chords: number[][];
  barsPerChord: number;
  padLevel: number;
  /** 0..1, more upper harmonics = brighter pad */
  brightness: number;
  arp: { every: number; level: number; octave: number } | null;
  bass: { pattern: number[]; level: number };
  drums: { kick: number[]; snare: number[]; hat: number; level: number; sidechain: boolean } | null;
};

/** Beat positions are in quarter notes within a bar (0..4). */
export const PRESETS: Preset[] = [
  {
    mood: "luxury",
    title: "Penthouse Glow",
    bpm: 84,
    chords: [[53, 57, 60, 64], [52, 55, 59, 62], [57, 60, 64, 67], [50, 53, 57, 60]],
    barsPerChord: 2,
    padLevel: 0.22,
    brightness: 0.55,
    arp: { every: 0.5, level: 0.16, octave: 12 },
    bass: { pattern: [0, 2], level: 0.3 },
    drums: { kick: [0, 2.5], snare: [2], hat: 0.5, level: 0.5, sidechain: false },
  },
  {
    mood: "upbeat",
    title: "Launch Day",
    bpm: 118,
    chords: [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]],
    barsPerChord: 2,
    padLevel: 0.2,
    brightness: 0.7,
    arp: { every: 0.5, level: 0.17, octave: 12 },
    bass: { pattern: [0.5, 1.5, 2.5, 3.5], level: 0.32 },
    drums: { kick: [0, 1, 2, 3], snare: [1, 3], hat: 0.5, level: 0.8, sidechain: true },
  },
  {
    mood: "calm",
    title: "Morning Light",
    bpm: 70,
    chords: [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 67]],
    barsPerChord: 2,
    padLevel: 0.28,
    brightness: 0.4,
    arp: { every: 1, level: 0.13, octave: 12 },
    bass: { pattern: [0], level: 0.26 },
    drums: null,
  },
  {
    mood: "family",
    title: "Sunday Park",
    bpm: 100,
    chords: [[55, 59, 62], [50, 54, 57], [52, 55, 59], [48, 52, 55]],
    barsPerChord: 2,
    padLevel: 0.16,
    brightness: 0.6,
    arp: { every: 0.5, level: 0.2, octave: 24 },
    bass: { pattern: [0, 1, 2, 3], level: 0.28 },
    drums: { kick: [0, 2], snare: [1, 3], hat: 0.5, level: 0.55, sidechain: false },
  },
  {
    mood: "corporate",
    title: "Skyline Forward",
    bpm: 108,
    chords: [[53, 57, 60], [48, 52, 55], [55, 59, 62], [57, 60, 64]],
    barsPerChord: 2,
    padLevel: 0.2,
    brightness: 0.6,
    arp: { every: 0.25, level: 0.12, octave: 12 },
    bass: { pattern: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], level: 0.24 },
    drums: { kick: [0, 2], snare: [1, 3], hat: 0.25, level: 0.6, sidechain: true },
  },
];

const freq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

/** Small seeded PRNG so noise (and therefore the file) is deterministic. */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function synthesize(p: Preset, minSeconds = 64): { wav: Buffer; durationSec: number } {
  const beat = 60 / p.bpm;
  const cycleBars = p.chords.length * p.barsPerChord;
  const bars = Math.ceil(minSeconds / (beat * 4) / cycleBars) * cycleBars;
  const total = Math.ceil(bars * 4 * beat * SR) + SR; // +1s release tail
  const L = new Float32Array(total);
  const R = new Float32Array(total);
  const duck = new Float32Array(total).fill(1);
  const random = rng(p.bpm * 7919);
  const add = (i: number, v: number, pan = 0) => {
    if (i < 0 || i >= total) return;
    L[i] += v * (1 - pan) * 0.5;
    R[i] += v * (1 + pan) * 0.5;
  };
  const chordAt = (bar: number) => p.chords[Math.floor(bar / p.barsPerChord) % p.chords.length];
  const introBars = 2;

  // Sidechain-style ducking curve from the kick pattern (used on pads for the "pumping" modern feel).
  if (p.drums?.sidechain) {
    for (let bar = introBars; bar < bars; bar++)
      for (const k of p.drums.kick) {
        const s = Math.round((bar * 4 + k) * beat * SR);
        const len = Math.round(beat * 0.6 * SR);
        for (let i = 0; i < len && s + i < total; i++) duck[s + i] = Math.min(duck[s + i], 0.35 + 0.65 * (i / len));
      }
  }

  // Pads: three detuned voices per note, soft-saw harmonics, slow attack and release.
  const harmonics = 6;
  for (let bar = 0; bar < bars; bar += p.barsPerChord) {
    const start = Math.round(bar * 4 * beat * SR);
    const len = Math.round(p.barsPerChord * 4 * beat * SR);
    const attack = 0.5 * SR;
    const release = 0.9 * SR;
    chordAt(bar).forEach((note, ni) => {
      [-7, 0, 7].forEach((cents, vi) => {
        const f = freq(note) * Math.pow(2, cents / 1200);
        const pan = (vi - 1) * 0.6 + (ni % 2 ? 0.1 : -0.1);
        for (let i = 0; i < len + release; i++) {
          const env = Math.min(1, i / attack) * (i < len ? 1 : Math.max(0, 1 - (i - len) / release));
          if (env <= 0) continue;
          const t = (start + i) / SR;
          let v = 0;
          for (let h = 1; h <= harmonics; h++) v += (Math.sin(2 * Math.PI * f * h * t) / h) * Math.pow(p.brightness, h - 1);
          const idx = start + i;
          add(idx, v * env * p.padLevel * 0.18 * (idx < total ? duck[idx] : 1), pan);
        }
      });
    });
  }

  // Bass: chord root two octaves down, sine plus a little second harmonic, plucky envelope.
  for (let bar = 0; bar < bars; bar++) {
    const root = Math.min(...chordAt(bar)) - 24;
    const f = freq(root);
    for (const pos of p.bass.pattern) {
      const start = Math.round((bar * 4 + pos) * beat * SR);
      const len = Math.round(Math.min(beat * 1.5, beat * 4) * SR);
      for (let i = 0; i < len; i++) {
        const t = i / SR;
        const env = Math.min(1, i / 80) * Math.exp(-t * 3.2);
        const v = Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(4 * Math.PI * f * t);
        add(start + i, Math.tanh(v * 1.4) * env * p.bass.level);
      }
    }
  }

  // Arpeggio: Karplus-Strong plucks cycling up the chord, alternating left and right.
  if (p.arp) {
    let step = 0;
    for (let bar = 0; bar < bars; bar++) {
      const tones = chordAt(bar);
      for (let pos = 0; pos < 4; pos += p.arp.every, step++) {
        const note = tones[step % tones.length] + p.arp.octave + (Math.floor(step / tones.length) % 2 ? 12 : 0);
        const period = Math.max(2, Math.round(SR / freq(note)));
        const buf = new Float32Array(period).map(() => random() * 2 - 1);
        const start = Math.round((bar * 4 + pos) * beat * SR);
        const len = Math.round(1.2 * SR);
        const pan = step % 2 ? 0.45 : -0.45;
        for (let i = 0; i < len; i++) {
          const j = i % period;
          const next = (j + 1) % period;
          const out = buf[j];
          buf[j] = 0.5 * (buf[j] + buf[next]) * 0.996;
          add(start + i, out * p.arp.level * Math.min(1, i / 40), pan);
        }
      }
    }
  }

  // Drums, after a short intro.
  if (p.drums) {
    const d = p.drums;
    for (let bar = introBars; bar < bars; bar++) {
      for (const k of d.kick) {
        const s = Math.round((bar * 4 + k) * beat * SR);
        let phase = 0;
        for (let i = 0; i < 0.35 * SR; i++) {
          const t = i / SR;
          phase += (2 * Math.PI * (45 + 90 * Math.exp(-t * 30))) / SR;
          add(s + i, Math.sin(phase) * Math.exp(-t * 9) * 0.9 * d.level);
        }
      }
      for (const sn of d.snare) {
        const s = Math.round((bar * 4 + sn) * beat * SR);
        let prev = 0;
        for (let i = 0; i < 0.2 * SR; i++) {
          const t = i / SR;
          const n = random() * 2 - 1;
          const hp = n - prev * 0.6;
          prev = n;
          add(s + i, (hp * 0.5 + Math.sin(2 * Math.PI * 190 * t) * 0.3) * Math.exp(-t * 22) * 0.45 * d.level);
        }
      }
      for (let pos = 0; pos < 4; pos += d.hat) {
        const s = Math.round((bar * 4 + pos) * beat * SR);
        const accent = pos % 1 === 0.5 ? 1 : 0.6;
        let prev = 0;
        for (let i = 0; i < 0.05 * SR; i++) {
          const n = random() * 2 - 1;
          add(s + i, (n - prev) * Math.exp(-(i / SR) * 90) * 0.12 * accent * d.level, pos % 1 ? 0.3 : -0.3);
          prev = n;
        }
      }
    }
  }

  // Master: gentle saturation, normalise to -1 dBFS, write 16-bit PCM.
  let peak = 0;
  for (let i = 0; i < total; i++) {
    L[i] = Math.tanh(L[i] * 1.2);
    R[i] = Math.tanh(R[i] * 1.2);
    peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  }
  const gain = peak > 0 ? 0.89 / peak : 1;
  const pcm = Buffer.alloc(total * 4);
  for (let i = 0; i < total; i++) {
    pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * gain)) * 32767), i * 4);
    pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * gain)) * 32767), i * 4 + 2);
  }
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(2, 22);
  header.writeUInt32LE(SR, 24);
  header.writeUInt32LE(SR * 4, 28);
  header.writeUInt16LE(4, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return { wav: Buffer.concat([header, pcm]), durationSec: total / SR };
}
