import { mkdir, writeFile } from 'node:fs/promises';
import { Buffer } from 'node:buffer';

const sampleRate = 22_050;
const output = new URL('../public/audio/', import.meta.url);

function envelope(t, duration, attack = 0.008, release = 0.08) {
  return Math.min(1, t / attack, (duration - t) / release);
}

function tone(duration, voice) {
  const samples = new Float32Array(Math.ceil(duration * sampleRate));
  for (let i = 0; i < samples.length; i++) {
    const time = i / sampleRate;
    samples[i] = voice(time, duration);
  }
  return samples;
}

function writeWav(name, samples) {
  const data = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++) {
    const sample = Math.max(-1, Math.min(1, samples[i]));
    data.writeInt16LE(Math.round(sample * 32767), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return writeFile(new URL(`${name}.wav`, output), Buffer.concat([header, data]));
}

const playNote = (time, frequency, start, duration, amplitude, shape = 'sine') => {
  const elapsed = time - start;
  if (elapsed < 0 || elapsed > duration) return 0;
  const fade = envelope(elapsed, duration, 0.035, Math.min(0.35, duration * 0.35));
  const phase = 2 * Math.PI * frequency * elapsed;
  const wave = shape === 'triangle' ? (2 / Math.PI) * Math.asin(Math.sin(phase)) : Math.sin(phase);
  return wave * fade * amplitude;
};

const menuChords = [
  [110, 164.81, 220, 261.63],
  [98, 146.83, 196, 246.94],
  [130.81, 164.81, 196, 261.63],
  [110, 146.83, 174.61, 220],
];

const menuMusic = tone(12, (time) => {
  const section = Math.floor(time / 3);
  const within = time % 3;
  const chord = menuChords[section];
  const edge = Math.min(1, within / 0.45, (3 - within) / 0.45);
  let value = 0;
  for (let i = 0; i < chord.length; i++) {
    value += Math.sin(2 * Math.PI * chord[i] * time) * (i === 0 ? 0.028 : 0.018) * edge;
  }
  value += Math.sin(2 * Math.PI * 55 * time) * 0.016 * edge;
  value += playNote(time, 659.25, 1.5, 0.46, 0.035);
  value += playNote(time, 783.99, 4.65, 0.4, 0.03);
  value += playNote(time, 587.33, 7.5, 0.5, 0.035);
  value += playNote(time, 698.46, 10.3, 0.5, 0.03);
  return value;
});

const gameMusic = tone(12, (time) => {
  const pulse = time % 1.5;
  const beat = Math.exp(-pulse * 3.2);
  const section = Math.floor(time / 3) % 4;
  const bass = [82.41, 73.42, 87.31, 65.41][section];
  let value = Math.sin(2 * Math.PI * bass * time) * 0.038;
  value += Math.sin(2 * Math.PI * bass * 2 * time) * 0.014;
  value += Math.sin(2 * Math.PI * [329.63, 293.66, 349.23, 261.63][section] * time) * 0.014;
  value += Math.sin(2 * Math.PI * 130.81 * time) * beat * 0.018;
  value += playNote(time, 523.25, 0.1, 0.24, 0.025);
  value += playNote(time, 659.25, 0.85, 0.22, 0.022);
  value += playNote(time, 587.33, 1.6, 0.24, 0.025);
  value += playNote(time, 783.99, 2.35, 0.22, 0.02);
  return value * Math.min(1, time / 0.5, (12 - time) / 0.5);
});

const effect = (duration, notes, noise = 0) => tone(duration, (time, total) => {
  let value = 0;
  for (const [frequency, start, length, volume] of notes) value += playNote(time, frequency, start, length, volume);
  if (noise) {
    const fade = Math.max(0, 1 - time / total);
    const seed = Math.sin(time * 12_345.67) * 43_758.5453;
    value += (seed - Math.floor(seed) - 0.5) * noise * fade;
  }
  return value;
});

const effects = {
  'ui-click': effect(0.075, [[720, 0, 0.075, 0.12]]),
  paper: effect(0.16, [[520, 0, 0.1, 0.035]], 0.11),
  'paper-request': effect(0.34, [[440, 0, 0.14, 0.09], [587.33, 0.14, 0.19, 0.085]]),
  'stamp-allow': effect(0.28, [[190, 0, 0.19, 0.19], [660, 0.035, 0.12, 0.06], [880, 0.13, 0.13, 0.045]], 0.06),
  'stamp-deny': effect(0.32, [[130, 0, 0.24, 0.2], [196, 0.02, 0.18, 0.055], [155.56, 0.16, 0.15, 0.04]], 0.075),
  'traveler-arrival': effect(0.35, [[392, 0, 0.12, 0.045], [493.88, 0.1, 0.12, 0.045], [587.33, 0.2, 0.15, 0.04]]),
  'decision-correct': effect(0.5, [[523.25, 0, 0.42, 0.055], [659.25, 0.035, 0.4, 0.05], [783.99, 0.075, 0.38, 0.042]]),
  'decision-error': effect(0.42, [[311.13, 0, 0.25, 0.07], [293.66, 0.19, 0.22, 0.055]]),
  'report-win': effect(1.05, [[392, 0, 0.75, 0.045], [493.88, 0.12, 0.78, 0.045], [587.33, 0.24, 0.78, 0.04], [783.99, 0.38, 0.62, 0.035]]),
  'report-loss': effect(0.85, [[293.66, 0, 0.48, 0.07], [220, 0.25, 0.55, 0.055]]),
  'game-start': effect(0.62, [[392, 0, 0.28, 0.045], [523.25, 0.15, 0.32, 0.05], [659.25, 0.31, 0.3, 0.05]]),
};

await mkdir(output, { recursive: true });
await Promise.all([
  writeWav('menu-loop', menuMusic),
  writeWav('game-loop', gameMusic),
  ...Object.entries(effects).map(([name, samples]) => writeWav(name, samples)),
]);
