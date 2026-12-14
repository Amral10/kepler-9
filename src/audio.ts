export const audioAssetNames = [
  'menu-loop', 'game-loop', 'ui-click', 'paper', 'paper-request', 'stamp-allow', 'stamp-deny',
  'traveler-arrival', 'decision-correct', 'decision-error', 'report-win', 'report-loss', 'game-start',
] as const;

export type AudioAsset = typeof audioAssetNames[number];
export type AudioTrack = 'menu-loop' | 'game-loop';
export type AudioEffect = Exclude<AudioAsset, AudioTrack>;
export type AudioScene = 'menu' | 'game' | 'silent';

export interface AudioSettings {
  muted: boolean;
  musicEnabled: boolean;
  sfxEnabled: boolean;
  musicVolume: number;
  sfxVolume: number;
}

export const defaultAudioSettings: AudioSettings = {
  muted: false,
  musicEnabled: true,
  sfxEnabled: true,
  musicVolume: 0.34,
  sfxVolume: 0.62,
};

const storageKey = 'kepler-9-audio-v1';

function boundedVolume(value: unknown, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback;
}

export function sanitizeAudioSettings(value: unknown): AudioSettings {
  if (!value || typeof value !== 'object') return { ...defaultAudioSettings };
  const saved = value as Partial<AudioSettings>;
  return {
    muted: typeof saved.muted === 'boolean' ? saved.muted : defaultAudioSettings.muted,
    musicEnabled: typeof saved.musicEnabled === 'boolean' ? saved.musicEnabled : defaultAudioSettings.musicEnabled,
    sfxEnabled: typeof saved.sfxEnabled === 'boolean' ? saved.sfxEnabled : defaultAudioSettings.sfxEnabled,
    musicVolume: boundedVolume(saved.musicVolume, defaultAudioSettings.musicVolume),
    sfxVolume: boundedVolume(saved.sfxVolume, defaultAudioSettings.sfxVolume),
  };
}

export function readAudioSettings(storage: Storage | undefined): AudioSettings {
  try {
    return sanitizeAudioSettings(JSON.parse(storage?.getItem(storageKey) ?? 'null'));
  } catch {
    return { ...defaultAudioSettings };
  }
}

export function writeAudioSettings(storage: Storage | undefined, settings: AudioSettings) {
  if (!storage) return false;
  try {
    storage.setItem(storageKey, JSON.stringify(sanitizeAudioSettings(settings)));
    return true;
  } catch {
    return false;
  }
}

export function sceneForScreen(screen: string, paused = false): AudioScene {
  if (screen === 'feedback') return 'silent';
  if (screen === 'desk' || screen === 'training') return paused ? 'menu' : 'game';
  return 'menu';
}

interface MusicVoice {
  track: AudioTrack;
  source: AudioBufferSourceNode;
  gain: GainNode;
  fading: boolean;
}

export interface AudioRuntime {
  createContext(): AudioContext | null;
  loadBuffer(context: AudioContext, url: string): Promise<AudioBuffer>;
}

function browserAudioRuntime(): AudioRuntime {
  return {
    createContext: () => {
      const Context = globalThis.AudioContext;
      return Context ? new Context() : null;
    },
    async loadBuffer(context, url) {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Falha ao carregar o áudio (${response.status}): ${url}`);
      return context.decodeAudioData(await response.arrayBuffer());
    },
  };
}

function audioManifest() {
  if (typeof document === 'undefined') return {} as Partial<Record<AudioAsset, string>>;
  const source = document.getElementById('offline-audio');
  return source ? JSON.parse(source.textContent ?? '{}') as Partial<Record<AudioAsset, string>> : {};
}

export class AudioController {
  private readonly runtime: AudioRuntime;
  private readonly manifest: Partial<Record<AudioAsset, string>>;
  private readonly buffers = new Map<AudioAsset, Promise<AudioBuffer | null>>();
  private readonly lastEffects = new Map<AudioEffect, number>();
  private readonly pendingEffects: AudioEffect[] = [];
  private readonly musicVoices: MusicVoice[] = [];
  private context: AudioContext | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private unlockPromise: Promise<void> | null = null;
  private unlocked = false;
  private scene: AudioScene = 'menu';
  private settings: AudioSettings;

  constructor(private readonly storage?: Storage, runtime = browserAudioRuntime()) {
    this.runtime = runtime;
    this.manifest = audioManifest();
    this.settings = readAudioSettings(storage);
  }

  get preferences() {
    return { ...this.settings };
  }

  update(patch: Partial<AudioSettings>) {
    this.settings = sanitizeAudioSettings({ ...this.settings, ...patch });
    writeAudioSettings(this.storage, this.settings);
    this.applyBusVolumes();
    this.syncMusic();
  }

  setScene(scene: AudioScene) {
    this.scene = scene;
    this.syncMusic();
  }

  async unlock() {
    if (this.unlockPromise) return this.unlockPromise;
    if (!this.context) {
      this.context = this.runtime.createContext();
      if (!this.context) return;
      this.musicBus = this.context.createGain();
      this.sfxBus = this.context.createGain();
      this.musicBus.connect(this.context.destination);
      this.sfxBus.connect(this.context.destination);
      this.applyBusVolumes();
    }

    const context = this.context;
    this.unlockPromise = (async () => {
      try {
        await context.resume();
        this.unlocked = context.state === 'running';
        if (!this.unlocked) return;
        this.applyBusVolumes();
        this.syncMusic();
        for (const effect of this.pendingEffects.splice(0)) this.play(effect);
      } catch (error) {
        this.pendingEffects.length = 0;
        console.warn('O navegador não permitiu iniciar o áudio do jogo.', error);
      } finally {
        this.unlockPromise = null;
      }
    })();
    return this.unlockPromise;
  }

  play(effect: AudioEffect, playbackRate = 1) {
    const context = this.context;
    if (!context || !this.sfxBus || !this.settings.sfxEnabled || this.settings.muted || !this.settings.sfxVolume) return;
    if (!this.unlocked || context.state !== 'running') {
      if (this.unlockPromise && this.pendingEffects.length < 3 && !this.pendingEffects.includes(effect)) {
        this.pendingEffects.push(effect);
      }
      return;
    }

    const now = context.currentTime;
    if (now - (this.lastEffects.get(effect) ?? Number.NEGATIVE_INFINITY) < 0.09) return;
    this.lastEffects.set(effect, now);
    const url = this.assetUrl(effect);
    if (!url) return;
    void this.load(effect, url).then(buffer => {
      if (!buffer || context.state !== 'running' || this.settings.muted || !this.settings.sfxEnabled) return;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = Math.max(0.8, Math.min(1.2, playbackRate));
      source.connect(this.sfxBus!);
      source.onended = () => source.disconnect();
      source.start();
    });
  }

  private assetUrl(asset: AudioAsset) {
    const base = import.meta.env?.BASE_URL ?? '/';
    return this.manifest[asset] ?? `${base}audio/${asset}.wav`;
  }

  private load(asset: AudioAsset, url: string) {
    const cached = this.buffers.get(asset);
    if (cached) return cached;
    const context = this.context;
    if (!context) return Promise.resolve(null);
    const buffer = this.runtime.loadBuffer(context, url).catch(error => {
      this.buffers.delete(asset);
      console.error(`Não foi possível carregar o áudio "${asset}".`, error);
      return null;
    });
    this.buffers.set(asset, buffer);
    return buffer;
  }

  private applyBusVolumes() {
    if (!this.context || !this.musicBus || !this.sfxBus) return;
    const now = this.context.currentTime;
    const set = (gain: GainNode, value: number) => {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(value, now, 0.035);
    };
    set(this.musicBus, this.settings.muted || !this.settings.musicEnabled ? 0 : this.settings.musicVolume);
    set(this.sfxBus, this.settings.muted || !this.settings.sfxEnabled ? 0 : this.settings.sfxVolume);
  }

  private syncMusic() {
    const track = this.scene === 'menu' ? 'menu-loop' : this.scene === 'game' ? 'game-loop' : null;
    const context = this.context;
    if (!context || !this.musicBus || !this.unlocked || context.state !== 'running') return;
    if (!track || this.settings.muted || !this.settings.musicEnabled || !this.settings.musicVolume) {
      for (const voice of this.musicVoices) this.fadeOut(voice);
      return;
    }

    if (this.musicVoices.some(voice => voice.track === track && !voice.fading)) return;

    const url = this.assetUrl(track);
    if (!url) return;
    void this.load(track, url).then(buffer => {
      if (!buffer || this.scene !== (track === 'menu-loop' ? 'menu' : 'game') ||
          this.settings.muted || !this.settings.musicEnabled || !this.settings.musicVolume ||
          context.state !== 'running' || this.musicVoices.some(voice => voice.track === track && !voice.fading)) return;
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      source.loop = true;
      source.connect(gain);
      gain.connect(this.musicBus!);
      const now = context.currentTime;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(1, now + 0.9);
      const voice: MusicVoice = { track, source, gain, fading: false };
      source.onended = () => this.removeVoice(voice);
      this.musicVoices.push(voice);
      for (const previous of this.musicVoices) if (previous !== voice) this.fadeOut(previous);
      source.start();
    });
  }

  private fadeOut(voice: MusicVoice) {
    if (voice.fading || !this.context) return;
    const now = this.context.currentTime;
    voice.fading = true;
    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setValueAtTime(voice.gain.gain.value, now);
    voice.gain.gain.linearRampToValueAtTime(0, now + 0.42);
    voice.source.onended = () => this.removeVoice(voice);
    voice.source.stop(now + 0.43);
  }

  private removeVoice(voice: MusicVoice) {
    const index = this.musicVoices.indexOf(voice);
    if (index >= 0) this.musicVoices.splice(index, 1);
    voice.source.disconnect();
    voice.gain.disconnect();
  }
}
