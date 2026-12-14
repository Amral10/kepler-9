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

function playSweep(time, start, duration, from, to, amplitude) {
  const elapsed = time - start;
  if (elapsed < 0 || elapsed > duration) return 0;
  const frequencyChange = to - from;
  const phase = 2 * Math.PI * (from * elapsed + frequencyChange * elapsed ** 2 / (2 * duration));
  return Math.sin(phase) * envelope(elapsed, duration, 0.045, duration * 0.4) * amplitude;
}

const menuChords = [
  [73.42, 110, 146.83, 220, 293.66],
  [65.41, 98, 130.81, 196, 261.63],
  [87.31, 130.81, 174.61, 220, 349.23],
  [73.42, 110, 164.81, 220, 329.63],
];

const menuMusic = tone(12, (time) => {
  const section = Math.floor(time / 3);
  const within = time % 3;
  const chord = menuChords[section];
  const edge = Math.min(1, within / 0.45, (3 - within) / 0.45);
  const breathing = 0.8 + Math.sin(2 * Math.PI * time / 8) * 0.2;
  let value = 0;
  for (let i = 0; i < chord.length; i++) {
    value += Math.sin(2 * Math.PI * chord[i] * time) * (i < 2 ? 0.023 : 0.012) * edge * breathing;
  }
  const engineDrift = Math.sin(2 * Math.PI * 41.2 * time + Math.sin(2 * Math.PI * 0.08 * time) * 0.8);
  value += engineDrift * 0.024 + Math.sin(2 * Math.PI * 82.4 * time) * 0.009;
  value += playSweep(time, 1.15, 0.68, 920, 610, 0.035);
  value += playSweep(time, 4.15, 0.68, 780, 520, 0.03);
  value += playSweep(time, 7.15, 0.68, 1040, 690, 0.032);
  value += playSweep(time, 10.15, 0.68, 880, 560, 0.03);
  value += playNote(time, 587.33, 2.45, 0.4, 0.022);
  value += playNote(time, 698.46, 5.45, 0.4, 0.02);
  value += playNote(time, 523.25, 8.45, 0.4, 0.022);
  value += playNote(time, 659.25, 11.45, 0.4, 0.02);
  return value * Math.min(1, time / 0.45, (12 - time) / 0.45);
});

const gameMusic = tone(12, (time) => {
  const pulse = time % 1.5;
  const beat = Math.exp(-pulse * 3.2);
  const section = Math.floor(time / 3) % 4;
  const bass = [82.41, 73.42, 87.31, 65.41][section];
  const stationPulse = Math.exp(-pulse * 4.5);
  let value = Math.sin(2 * Math.PI * bass * time) * 0.032;
  value += Math.sin(2 * Math.PI * bass * 2 * time) * 0.012;
  value += Math.sin(2 * Math.PI * [329.63, 293.66, 349.23, 261.63][section] * time) * 0.011;
  value += Math.sin(2 * Math.PI * 130.81 * time) * beat * 0.014;
  value += Math.sin(2 * Math.PI * 55 * time) * stationPulse * 0.022;
  value += playSweep(time, 0.42, 0.42, 490, 760, 0.028);
  value += playSweep(time, 3.42, 0.42, 610, 890, 0.026);
  value += playSweep(time, 6.42, 0.42, 440, 720, 0.029);
  value += playSweep(time, 9.42, 0.42, 540, 810, 0.026);
  value += playNote(time, 523.25, 1.35, 0.28, 0.016);
  value += playNote(time, 659.25, 4.35, 0.28, 0.015);
  value += playNote(time, 587.33, 7.35, 0.28, 0.016);
  value += playNote(time, 783.99, 10.35, 0.28, 0.014);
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
  'stamp-allow': effect(0.72, [
    [164.81, 0, 0.22, 0.13], [440, 0.08, 0.22, 0.055], [554.37, 0.22, 0.24, 0.05],
    [659.25, 0.36, 0.28, 0.048], [880, 0.46, 0.23, 0.032],
  ], 0.035),
  'stamp-deny': effect(0.88, [
    [146.83, 0, 0.31, 0.14], [440, 0.08, 0.19, 0.045], [369.99, 0.25, 0.2, 0.043],
    [293.66, 0.43, 0.23, 0.04], [220, 0.63, 0.24, 0.035],
  ], 0.035),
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
