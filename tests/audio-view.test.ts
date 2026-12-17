import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultAudioSettings } from '../src/audio.ts';

Object.defineProperty(globalThis, 'document', {
  configurable: true,
  value: { getElementById: () => null },
});

const { audioSettings, pauseMenu } = await import('../src/view.ts');

test('sound settings render separate mute buttons and volume sliders', () => {
  const settings = {
    ...defaultAudioSettings,
    musicEnabled: false,
    musicVolume: 0.34,
    sfxVolume: 0.62,
  };
  const html = audioSettings(settings);

  assert.equal((html.match(/class="audio-setting-row"/g) ?? []).length, 2);
  assert.match(html, /value="34" data-audio-setting="musicVolume"/);
  assert.match(html, /value="62" data-audio-setting="sfxVolume"/);
  assert.match(html, /data-audio-toggle="musicEnabled" aria-pressed="true" aria-label="Ativar música"/);
  assert.match(html, /data-audio-toggle="sfxEnabled" aria-pressed="false" aria-label="Silenciar efeitos sonoros"/);
});

test('ranked pause controls stay disabled until the pause is confirmed', () => {
  const html = pauseMenu(true, false, true, 'Sincronizando partida…');
  const settings = html.slice(html.indexOf('<section class="audio-settings"'));

  assert.match(settings, /data-audio-setting="musicVolume"[^>]* disabled/);
  assert.match(settings, /data-audio-setting="sfxVolume"[^>]* disabled/);
  assert.match(settings, /data-audio-toggle="musicEnabled"[^>]* disabled/);
  assert.match(settings, /data-audio-toggle="sfxEnabled"[^>]* disabled/);
});
