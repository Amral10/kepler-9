import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { AudioController, defaultAudioSettings, readAudioSettings, sanitizeAudioSettings, sceneForScreen, writeAudioSettings,
  type AudioRuntime } from '../src/audio.ts';

function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value); },
    removeItem: key => { values.delete(key); },
    clear: () => values.clear(),
    key: index => [...values.keys()][index] ?? null,
    get length() { return values.size; },
  } as Storage;
}

class FakeParam {
  value = 0;
  cancelScheduledValues() {}
  setTargetAtTime(value: number) { this.value = value; }
  setValueAtTime(value: number) { this.value = value; }
  linearRampToValueAtTime(value: number) { this.value = value; }
}

class FakeGain {
  gain = new FakeParam();
  connect() {}
  disconnect() {}
}

class FakeSource {
  buffer: AudioBuffer | null = null;
  loop = false;
  playbackRate = new FakeParam();
  onended: (() => void) | null = null;
  started = false;
  stopped = false;
  connect() {}
  disconnect() {}
  start() { this.started = true; }
  stop() {
    this.stopped = true;
    this.onended?.();
  }
}

class FakeContext {
  state: AudioContextState = 'suspended';
  currentTime = 10;
  destination = {};
  gains: FakeGain[] = [];
  sources: FakeSource[] = [];
  createGain() {
    const gain = new FakeGain();
    this.gains.push(gain);
    return gain;
  }
  createBufferSource() {
    const source = new FakeSource();
    this.sources.push(source);
    return source;
  }
  resume() {
    this.state = 'running';
    return Promise.resolve();
  }
}

const settleAudio = () => new Promise(resolve => setTimeout(resolve, 0));

test('audio preferences use safe defaults, clamp values and persist independently', () => {
  const storage = memoryStorage();
  assert.deepEqual(readAudioSettings(storage), defaultAudioSettings);
  assert.deepEqual(sanitizeAudioSettings({ muted: true, musicVolume: 2, sfxVolume: -1 }), {
    ...defaultAudioSettings, muted: true, musicVolume: 1, sfxVolume: 0,
  });
  const settings = { ...defaultAudioSettings, muted: true, musicEnabled: false, sfxVolume: 0.25 };
  assert.equal(writeAudioSettings(storage, settings), true);
  assert.deepEqual(readAudioSettings(storage), settings);
  assert.equal(storage.getItem('kepler-9-balcao-v1'), null);
});

test('music scenes follow menu, active play, pause and feedback screens', () => {
  assert.equal(sceneForScreen('home'), 'menu');
  assert.equal(sceneForScreen('desk'), 'game');
  assert.equal(sceneForScreen('training'), 'game');
  assert.equal(sceneForScreen('desk', true), 'menu');
  assert.equal(sceneForScreen('feedback'), 'silent');
});

test('audio waits for an explicit unlock, changes loop tracks and applies mute and volume', async () => {
  const context = new FakeContext();
  const runtime: AudioRuntime = {
    createContext: () => context as unknown as AudioContext,
    loadBuffer: async () => ({}) as AudioBuffer,
  };
  const audio = new AudioController(memoryStorage(), runtime);
  audio.setScene('menu');
  assert.equal(context.sources.length, 0);

  await audio.unlock();
  await settleAudio();
  assert.equal(context.sources.filter(source => source.loop).length, 1);
  assert.equal(context.gains[0].gain.value, defaultAudioSettings.musicVolume);
  assert.equal(context.gains[1].gain.value, defaultAudioSettings.sfxVolume);

  audio.setScene('game');
  await settleAudio();
  assert.equal(context.sources.filter(source => source.loop && !source.stopped).length, 1);
  audio.play('ui-click');
  await settleAudio();
  assert.equal(context.sources.filter(source => !source.loop).length, 1);

  audio.update({ muted: true });
  assert.equal(context.gains[0].gain.value, 0);
  assert.equal(context.gains[1].gain.value, 0);
  audio.update({ muted: false, musicVolume: 0.5, sfxVolume: 0.2 });
  assert.equal(context.gains[0].gain.value, 0.5);
  assert.equal(context.gains[1].gain.value, 0.2);
  audio.update({ musicEnabled: false });
  assert.equal(context.gains[0].gain.value, 0);
  audio.update({ musicEnabled: true });
  await settleAudio();
  assert.equal(context.sources.filter(source => source.loop && !source.stopped).length, 1);
});

test('turning effects off suppresses playback and repeated effects do not overlap', async () => {
  const context = new FakeContext();
  const runtime: AudioRuntime = {
    createContext: () => context as unknown as AudioContext,
    loadBuffer: async () => ({}) as AudioBuffer,
  };
  const audio = new AudioController(undefined, runtime);
  await audio.unlock();
  await settleAudio();
  audio.play('paper');
  audio.play('paper');
  await settleAudio();
  assert.equal(context.sources.filter(source => !source.loop).length, 1);
  audio.update({ sfxEnabled: false });
  audio.play('paper-request');
  await settleAudio();
  assert.equal(context.sources.filter(source => !source.loop).length, 1);
});

test('galactic loops and stamp cues are valid, audible, unclipped WAV assets', async () => {
  const inspect = async (name: string) => {
    const data = await readFile(new URL(`../public/audio/${name}.wav`, import.meta.url));
    assert.equal(data.toString('ascii', 0, 4), 'RIFF');
    assert.equal(data.toString('ascii', 8, 12), 'WAVE');
    assert.equal(data.readUInt16LE(20), 1);
    assert.equal(data.readUInt16LE(22), 1);
    assert.equal(data.readUInt32LE(24), 22_050);
    assert.equal(data.readUInt16LE(34), 16);
    assert.equal(data.readUInt32LE(40) + 44, data.length);

    let peak = 0;
    for (let offset = 44; offset < data.length; offset += 2) {
      peak = Math.max(peak, Math.abs(data.readInt16LE(offset)));
    }
    assert(peak > 1_000 && peak < 20_000);
    return { data, seconds: (data.length - 44) / 2 / 22_050 };
  };

  for (const name of ['menu-loop', 'game-loop']) {
    const { data, seconds } = await inspect(name);
    assert.equal(seconds, 12);
    assert(Math.abs(data.readInt16LE(44)) < 100);
    assert(Math.abs(data.readInt16LE(data.length - 2)) < 100);
  }

  const approved = await inspect('stamp-allow');
  const denied = await inspect('stamp-deny');
  assert.equal(approved.seconds, 0.72);
  assert.equal(denied.seconds, 0.88);
  assert.notDeepEqual(approved.data, denied.data);
});
