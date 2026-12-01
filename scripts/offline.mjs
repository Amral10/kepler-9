import { readFile, writeFile } from 'node:fs/promises';

const output = new URL('../dist/', import.meta.url);
const markup = await readFile(new URL('index.html', output), 'utf8');
const scriptTag = markup.match(/<script type="module" crossorigin src="([^"]+)"><\/script>/);
if (!scriptTag) throw new Error('O build não contém o script do jogo.');
const bundle = await readFile(new URL(scriptTag[1], output), 'utf8');
const offline = markup.replace(scriptTag[0], '').replace('</body>', () =>
  `<script>\n${bundle.replace(/<\/script/gi, '<\\/script')}\n</script>\n</body>`);
await writeFile(new URL('jogar.html', output), offline);
