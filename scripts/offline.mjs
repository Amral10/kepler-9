import { readdir, readFile, writeFile } from 'node:fs/promises';

const output = new URL('../dist/', import.meta.url);
const markup = await readFile(new URL('index.html', output), 'utf8');
const scriptTag = markup.match(/<script type="module" crossorigin src="([^"]+)"><\/script>/);
const styleTag = markup.match(/<link rel="stylesheet" crossorigin href="([^"]+)">/);
const iconTag = markup.match(/<link rel="icon" href="([^"]+)" type="image\/svg\+xml">/);
if (!scriptTag || !styleTag || !iconTag) throw new Error('O build precisa incluir o script, o estilo e o ícone do jogo.');

const styleUrl = new URL(styleTag[1], output);
const artDir = new URL('arte/', output);
const audioDir = new URL('audio/', output);
const [bundle, css, icon, files, audioFiles] = await Promise.all([
  readFile(new URL(scriptTag[1], output), 'utf8'),
  readFile(styleUrl, 'utf8'),
  readFile(new URL(iconTag[1], output)),
  readdir(artDir),
  readdir(audioDir),
]);
const artEntries = await Promise.all(files.filter(filename => filename.endsWith('.webp')).map(async filename => {
  const bytes = await readFile(new URL(filename, artDir));
  return [filename.slice(0, -5), `data:image/webp;base64,${bytes.toString('base64')}`];
}));
const art = Object.fromEntries(artEntries);
const audioEntries = await Promise.all(audioFiles.filter(filename => filename.endsWith('.wav')).map(async filename => {
  const bytes = await readFile(new URL(filename, audioDir));
  return [filename.slice(0, -4), `data:audio/wav;base64,${bytes.toString('base64')}`];
}));
const audio = Object.fromEntries(audioEntries);
const inlineCss = css.replace(/url\((?:"([^"]+)"|'([^']+)'|([^\s)]+))\)/g, (match, quoted, singleQuoted, unquoted) => {
  const path = quoted ?? singleQuoted ?? unquoted;
  if (path.startsWith('data:') || path.startsWith('#')) return match;
  const url = new URL(path, styleUrl);
  const filename = decodeURIComponent(url.pathname.split('/').at(-1));
  const data = art[filename.slice(0, -5)];
  if (!data || url.href !== new URL(filename, artDir).href) {
    throw new Error(`Não foi possível incorporar a imagem do estilo: ${path}`);
  }
  return `url("${data}")`;
});

const offline = markup
  .replace(scriptTag[0], '')
  .replace(styleTag[0], () => `<style>\n${inlineCss}\n</style>`)
  .replace(iconTag[0], () => `<link rel="icon" href="data:image/svg+xml;base64,${icon.toString('base64')}" type="image/svg+xml">`)
  .replace('</body>', () => `<script id="offline-art" type="application/json">${JSON.stringify(art)}</script>
    <script id="offline-audio" type="application/json">${JSON.stringify(audio)}</script>
    <script>\n${bundle.replace(/<\/script/gi, '<\\/script')}\n</script>\n</body>`);
await writeFile(new URL('jogar.html', output), offline);
