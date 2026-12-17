import { mkdir, writeFile } from 'node:fs/promises';
import { Buffer } from 'node:buffer';

const sampleRate = 22_050;
const output = new URL('../public/audio/', import.meta.url);
const musicGain = 1.2;
const loopFadeSeconds = 0.01;
const loopFade = time => Math.min(1, (12 - time) / loopFadeSeconds);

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
  [132, 165, 198, 247.5, 264],
  [110, 132, 165, 198, 220],
  [88, 132, 176, 220, 264],
  [99, 148.5, 198, 220, 297],
];

function chordPad(time, chord) {
  let value = 0;
  for (let i = 0; i < chord.length; i++) value += Math.sin(2 * Math.PI * chord[i] * time) * (i === 0 ? 0.42 : 0.22);
  return value;
}

function harmony(time, volume) {
  const section = Math.floor(time / 3) % menuChords.length;
  const position = time % 3;
  const transition = Math.max(0, Math.min(1, (position - 2.55) / 0.45));
  const current = chordPad(time, menuChords[section]);
  const next = chordPad(time, menuChords[(section + 1) % menuChords.length]);
  const breathing = 0.9 + Math.sin(2 * Math.PI * time / 12) * 0.1;
  return (current * (1 - transition) + next * transition) * volume * breathing;
}

const menuMelody = [
  [0.55, 330, 0.68], [1.35, 396, 0.62], [2.25, 330, 0.6],
  [3.55, 297, 0.65], [4.4, 330, 0.6], [5.3, 396, 0.6],
  [6.55, 264, 0.65], [7.4, 330, 0.6], [8.25, 396, 0.6],
  [9.55, 330, 0.65], [10.35, 297, 0.6], [11.15, 198, 0.65],
];

const gameMelody = [
  [0.8, 264, 0.65], [2.2, 330, 0.6],
  [3.8, 247.5, 0.65], [5.2, 330, 0.6],
  [6.8, 220, 0.65], [8.2, 330, 0.6],
  [9.8, 220, 0.65], [11.2, 198, 0.65],
];

function playMelody(time, notes, volume) {
  let value = 0;
  for (const [start, frequency, duration] of notes) {
    value += playNote(time, frequency, start, duration, volume);
  }
  return value;
}

const menuMusic = tone(12, time =>
  (harmony(time, 0.036) + Math.sin(2 * Math.PI * 55 * time) * 0.014 +
    Math.sin(2 * Math.PI * 110 * time) * 0.005 + playMelody(time, menuMelody, 0.023)) *
    musicGain * loopFade(time));

const gameMusic = tone(12, time => {
  const beat = Math.floor(time / 1.5);
  const pulse = playNote(time, beat % 2 ? 110 : 82.5, beat * 1.5, 0.42, 0.012);
  return (harmony(time, 0.03) + Math.sin(2 * Math.PI * 55 * time) * 0.012 +
    playMelody(time, gameMelody, 0.019) + pulse) * musicGain * loopFade(time);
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
