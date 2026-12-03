import './style.css';
import './art-catalog.css';
import { accessoryStories } from './accessory-stories.ts';
import { characterArtCatalog, givenNames, infiniteCargoOptions, infiniteFaults, infiniteGeneration, infiniteValidityDays, makeQueue, paperValue, surnames, travelOrigins, travelStories, travelStoryAccessories } from './cases.ts';
import { art, escape, travelerBooth } from './view.ts';

const { campaign, infinite, accessories } = characterArtCatalog();
const otherArt = [
  'cabine', 'orbita', 'robo', 'missao-facil', 'missao-media', 'missao-avancada',
  'doc-terra', 'doc-marte', 'doc-ceres', 'doc-europa', 'doc-nebula', 'doc-talos', 'doc-titan',
  'doc-visto', 'doc-visto-emblema', 'doc-transito', 'doc-transito-emblema', 'doc-sanitario', 'doc-carga',
];
const accessoryLabel = (id: (typeof accessories)[number]) => {
  const base = id.replace(/-alternativo$/, '') as keyof typeof accessoryStories;
  return accessoryStories[base][0] + (base === id ? '' : ' · visual alternativo');
};

const percent = (chance: number) => chance.toLocaleString('pt-BR', { style: 'percent' });

function artFigure(file: string, label: string) {
  return `<figure>
    <a href="${art(file)}" aria-label="Abrir ${escape(label)} (${file})">
      <img src="${art(file)}" alt="${escape(label)}" width="352" height="352" loading="lazy">
    </a>
    <figcaption><span>${escape(label)}</span><code>${file}.webp</code></figcaption>
  </figure>`;
}

function section(id: string, title: string, count: number, cards: string, grid = 'art-catalog-grid') {
  return `<details class="art-catalog-section" id="${id}">
    <summary><span>${title}</span><small>${count}</small></summary>
    <div class="art-catalog-content ${grid}">${cards}</div>
  </details>`;
}

function characterCard(profile: (typeof campaign)[number] | (typeof infinite)[number]) {
  const { name, portraits } = profile;
  const homage = 'homage' in profile ? profile.homage : undefined;
  return `<article class="art-catalog-character">
    <h3>${escape(name)}</h3>
    ${homage ? `<p class="small muted">${escape(homage)}</p>` : ''}
    <div class="art-catalog-portraits">
      ${portraits.map((portrait, i) => artFigure(portrait, i ? (homage ? 'Visual da homenagem' : 'Traje alternativo') : 'Retrato original')).join('')}
    </div>
  </article>`;
}

const { outfitChance, regularCases, lateCases, irregularCases, healthOrigin } = infiniteGeneration;

function nameList(names: readonly string[]) {
  return `<ul class="art-catalog-names">${names.map(name => `<li>${escape(name)}</li>`).join('')}</ul>`;
}

const storiesByAccessory = Object.keys(accessoryStories).map(key => {
  const accessory = key as keyof typeof accessoryStories;
  const stories = travelStories.filter(story => story.accessory === accessory);
  return `<details class="art-catalog-story-group">
    <summary>${accessoryLabel(accessory)} <small>${stories.length}</small></summary>
    <ul class="art-catalog-rules">${stories.map(story => `<li>
      <strong>${escape(story.title)}</strong> · ${escape(story.destination)} · ${story.transit ? 'Trânsito' : 'Entrada'}
      <p>“${escape(story.dialogue)}”</p>
      <p class="small muted">${travelStoryAccessories(story).map(accessoryLabel).join(', ')} · ${story.cargo ?? 'Sem carga declarada'}</p>
    </li>`).join('')}</ul>
  </details>`;
}).join('');

document.querySelector('#galeria')!.innerHTML = [
  section('infinito', 'Modo Infinito', infinite.reduce((total, entry) => total + entry.portraits.length, 0),
    `<p class="art-catalog-note">A fala e os acessórios acompanham a história da viagem. Nos perfis com dois trajes, cada traje tem ${percent(outfitChance)} de chance.</p>
    <div class="art-catalog-characters">${infinite.map(characterCard).join('')}</div>`, ''),
  section('campanha', 'Campanha', campaign.length, campaign.map(characterCard).join(''), 'art-catalog-characters'),
  section('acessorios', 'Acessórios', accessories.length,
    accessories.map(id => artFigure(`acessorio-${id}`, accessoryLabel(id))).join('')),
  section('outras-artes', 'Cenários e documentos', otherArt.length,
    otherArt.map(file => artFigure(file, file.replaceAll('-', ' '))).join('')),
  section('nomes', 'Nomes do sorteio', givenNames.length,
    nameList(givenNames), ''),
  section('sobrenomes', 'Sobrenomes do sorteio', surnames.length,
    nameList(surnames), ''),
  section('historias', 'Histórias de viagem', travelStories.length,
    `<p class="art-catalog-note">Um perfil pode viver histórias diferentes em outros atendimentos. Cada história define a fala, o destino, o tipo de viagem e os itens que o viajante traz. Casos de manifesto são sorteados entre histórias com carga.</p>
    <div class="art-catalog-story-groups">${storiesByAccessory}</div>`, ''),
  section('rotas', 'Origens de viagem', travelOrigins.length,
    `<p class="art-catalog-note">A origem é sorteada entre os postos abaixo, e o destino acompanha a história. Casos sanitários irregulares partem de ${healthOrigin}.</p>
    ${nameList(travelOrigins)}`, ''),
  section('documentacao', 'Tipo de viagem e documentos', 2,
    `<ul class="art-catalog-rules">
      <li><strong>Entrada</strong> · Passaporte e visto.</li>
      <li><strong>Trânsito</strong> · Passaporte e bilhete de trânsito.</li>
      <li>Viajantes de ${healthOrigin} apresentam certificado sanitário.</li>
      <li>Uma carga declarada exige manifesto. As cargas possíveis são ${infiniteCargoOptions.map(cargo => cargo.toLowerCase()).join(', ')}.</li>
      <li>Documentos válidos podem vencer hoje ou em ${infiniteValidityDays.slice(1).join(', ')} dias.</li>
    </ul>`, ''),
  section('casos', 'Casos e irregularidades', Object.keys(infiniteFaults).length,
    `<p class="art-catalog-note">O posto recebe viajantes por ${infiniteGeneration.seconds / 60} minutos. Cada atendimento sorteia um caso regular, um documento entregue após ser solicitado ou uma irregularidade da lista abaixo. Os pesos são ${regularCases}, ${lateCases} e ${irregularCases}, respectivamente. Quando um papel válido fica na bagagem, pode ser o visto, bilhete, certificado ou manifesto. Os perfis voltam ao sorteio depois que todos aparecem.</p>
    <ul class="art-catalog-rules">${Object.values(infiniteFaults).map(label => `<li>${label}</li>`).join('')}</ul>`, ''),
].join('');

const preview = document.querySelector('#viajante-sorteado')!;
function drawTraveler() {
  const seed = Math.floor(Math.random() * 2 ** 32);
  const traveler = makeQueue('infinite', 0, seed, true, true, 0)[0];
  const passportPhoto = paperValue(traveler.papers.find(paper => paper.kind === 'passport'), 'portrait');
  preview.innerHTML = `
    ${travelerBooth(traveler, 'mint')}
    <div class="art-catalog-details">
      <h3>${escape(traveler.name)}</h3>
      ${traveler.tripPurpose ? `<p><strong>${escape(traveler.tripPurpose)}</strong></p>` : ''}
      <p>${escape(traveler.origin)} → ${escape(traveler.destination)}</p>
      <blockquote>“${escape(traveler.purpose)}”</blockquote>
      <dl>
        <dt>Retrato</dt><dd><code>${traveler.portrait}.webp</code></dd>
        <dt>Acessório</dt><dd>${accessoryLabel(traveler.accessory)}</dd>
        <dt>Tipo de viagem</dt><dd>${traveler.transit ? 'Trânsito' : 'Entrada'}</dd>
        <dt>Carga</dt><dd>${traveler.declaredCargo ?? 'Sem carga declarada'}</dd>
      </dl>
    </div>
    ${passportPhoto ? `<figure class="art-catalog-passport">
      <img src="${art(passportPhoto)}" alt="Foto no passaporte de ${escape(traveler.name)}" width="112" height="112">
      <figcaption>Foto do passaporte</figcaption>
    </figure>` : ''}
  `;
}

document.querySelector('#sortear')!.addEventListener('click', drawTraveler);
drawTraveler();
