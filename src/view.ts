import { currentRosterVersion, documentNames, formatDate, infiniteGeneration, missions, reasons, shiftDate, shiftRules, type Case, type Field, type Paper, type Reason, type Rules } from './cases.ts';
import { dayEvents, type DayEvent } from './day-events.ts';
import { approvedShift, availablePapers, rulesForShift, type Career, type Decision, type Mode, type Shift, type Verdict } from './game.ts';

import { avatarLabels, avatarOptions, parseRankingAvatar, rankingPortraits, type RankingAvatar } from './ranking-avatar.ts';
import { speedDuration } from './ranked-batch.ts';
import type { RankingEntry, RankingMode, RankingProfile } from './ranking-types.ts';
import { defaultAudioSettings, type AudioSettings } from './audio.ts';

export type Screen = 'home' | 'levels' | 'briefing' | 'desk' | 'report' | 'ranking' | 'training' | 'feedback';
export type Reference = 'rules' | 'notes';

export interface Evidence {
  id: string;
  kind: string;
  value: string;
  label: string;
}

export interface DeskView {
  shift: Shift;
  candidate: Case;
  total: number;
  reference: Reference;
  noteCases: readonly Case[];
  noteCaseId: string | null;
  selected: Evidence | null;
  comparison: string;
  armed: Verdict | null;
  stamped: Verdict | null;
  reason: Reason | '';
  last: Decision | null;
  training?: boolean;
}

export const escape = (value: string) => value.replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
const artManifest = document.getElementById('offline-art');
const offlineArt: Record<string, string> = artManifest ? JSON.parse(artManifest.textContent ?? '{}') : {};
export const art = (name: string) => offlineArt[name] ?? `${import.meta.env.BASE_URL}arte/${name}.webp`;
const robot = () => `<img src="${art('robo')}" alt="" width="320" height="320">`;
const main = (classes: string, content: string) => `<main id="conteudo" tabindex="-1" class="${classes}">${content}</main>`;
const button = (label: string, action: string, style = 'secondary') =>
  `<button class="${style}" data-action="${action}">${label}</button>`;
const back = (action: string) => button('← Voltar', action, 'secondary back');
export const timeLabel = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

export function speakerIcon(muted: boolean) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="M3 9v6h4l5 4V5L7 9H3z"></path>
    ${muted
      ? '<path class="speaker-slash" d="m16 9 5 6m0-6-5 6"></path>'
      : '<path class="speaker-wave" d="M16 9a5 5 0 0 1 0 6M18.5 6.5a8.5 8.5 0 0 1 0 11"></path>'}
  </svg>`;
}

export function audioSettings(settings: AudioSettings, disabled = false) {
  const musicVolume = Math.round(settings.musicVolume * 100);
  const sfxVolume = Math.round(settings.sfxVolume * 100);
  const musicMuted = settings.muted || !settings.musicEnabled;
  const sfxMuted = settings.muted || !settings.sfxEnabled;
  return `<section class="audio-settings" aria-labelledby="audio-settings-title">
    <h3 id="audio-settings-title">Som e música</h3>
    <div class="audio-settings-controls">
      <div class="audio-setting-row">
        <label class="audio-slider" for="music-volume"><span>Música <output data-audio-value="musicVolume">${musicVolume}%</output></span>
          <input id="music-volume" type="range" min="0" max="100" step="1" value="${musicVolume}" data-audio-setting="musicVolume" aria-label="Volume da música"${disabled ? ' disabled' : ''}></label>
        <button type="button" class="audio-mute-button${musicMuted ? ' is-muted' : ''}" data-audio-toggle="musicEnabled" aria-pressed="${musicMuted}" aria-label="${musicMuted ? 'Ativar música' : 'Silenciar música'}" title="${musicMuted ? 'Ativar música' : 'Silenciar música'}"${disabled ? ' disabled' : ''}>${speakerIcon(musicMuted)}</button>
      </div>
      <div class="audio-setting-row">
        <label class="audio-slider" for="sfx-volume"><span>Efeitos <output data-audio-value="sfxVolume">${sfxVolume}%</output></span>
          <input id="sfx-volume" type="range" min="0" max="100" step="1" value="${sfxVolume}" data-audio-setting="sfxVolume" aria-label="Volume dos efeitos sonoros"${disabled ? ' disabled' : ''}></label>
        <button type="button" class="audio-mute-button${sfxMuted ? ' is-muted' : ''}" data-audio-toggle="sfxEnabled" aria-pressed="${sfxMuted}" aria-label="${sfxMuted ? 'Ativar efeitos sonoros' : 'Silenciar efeitos sonoros'}" title="${sfxMuted ? 'Ativar efeitos sonoros' : 'Silenciar efeitos sonoros'}"${disabled ? ' disabled' : ''}>${speakerIcon(sfxMuted)}</button>
      </div>
      <p class="audio-autoplay-note">O áudio começa após sua primeira interação.</p>
    </div>
  </section>`;
}

export function audioMenu(settings: AudioSettings = defaultAudioSettings, className = '') {
  return `<details class="audio-menu${className ? ` ${className}` : ''}">
    <summary aria-label="Abrir configurações de som" title="Som">${speakerIcon(settings.muted || !settings.musicEnabled)}</summary>
    ${audioSettings(settings)}
  </details>`;
}

export function home(shift: Shift | null, showRanking: boolean, audio: AudioSettings = defaultAudioSettings) {
  return main('home', `<section class="title-menu" aria-labelledby="game-title">
    <div class="brand">
      <span class="brand-orbit" aria-hidden="true"></span>
      <h1 id="game-title"><span>Alfândega</span> <strong>Kepler-9</strong></h1>
    </div>
    ${audioMenu(audio, 'home-audio-menu')}
    <nav class="home-actions" aria-label="Menu principal">
      ${shift ? button(shift.end ? 'Ver relatório' : 'Retomar turno', 'resume', 'primary home-resume') : ''}
      <button class="home-mode" data-action="levels"><span><strong>Campanha</strong><small>Turnos com regras progressivas</small></span><span aria-hidden="true">→</span></button>
      <button class="home-mode" data-action="infinite"><span><strong>Modo Infinito</strong><small>Novas filas a cada dia</small></span><span aria-hidden="true">→</span></button>
      <div class="home-links">
        ${showRanking ? button('Ranking global', 'ranking', 'text-button') : ''}
        ${button('Tutorial', 'training', 'text-button')}
        <a class="text-button" href="?pagina=feedback">Feedback</a>
      </div>
    </nav>
  </section><div class="title-cabin" aria-hidden="true"><img src="${art('cabine')}" alt="" width="1254" height="1254" fetchpriority="high"></div>`);
}

export function levels(career: Career, shift: Shift | null) {
  return main('level-map scene-page', `${back('home')}<h1>Escolha seu turno</h1>
    <p class="campaign-ledger">Caixa: <strong>${career.credits} cr</strong> · Confiança: <strong>${career.trust}/5</strong></p>
    <div class="level-grid"><article class="level-card">
      ${robot()}<h2>Turno de treinamento</h2><p>Dois atendimentos guiados, sem cronômetro</p>
      ${button('Iniciar tutorial', 'training', 'primary')}
    </article>${missions.map((mission, i) => {
      const ongoing = shift?.mode === 'campaign' && shift.index === i && !shift.end;
      const finished = i < career.next;
      return `<article class="level-card"><img src="${art(mission.artwork)}" alt="" width="260" height="260">
        <h2>${mission.title}</h2><p>${mission.description}</p>
        ${ongoing ? button('Retomar', 'resume', 'primary') : ''}
        ${finished ? '<p class="completed">✓ Concluído</p>' : ''}
        ${!ongoing && i === career.next ? button('Iniciar', `mission-${i}`, 'primary') : ''}
        ${!ongoing && i > career.next ? '<p>Bloqueado</p>' : ''}
      </article>`;
    }).join('')}</div>
    ${career.next === missions.length ? button('Recomeçar campanha', 'restart-campaign', 'text-button demo-link') : ''}`);
}

function bulletin(event: DayEvent, date: string, selected?: Evidence | null) {
  const { title, rule } = dayEvents[event.kind];
  return `<aside class="day-bulletin" aria-label="Boletim do dia">
    <strong>${title}</strong><p>${rule}</p>
    ${event.kind === 'cancelled-lot' ? `<p>Lote cancelado <b>${selected !== undefined
      ? evidenceButton({ id: 'cancelled-lot', kind: 'cancelled-lot', value: event.lot, label: 'lote cancelado' }, event.lot, selected)
      : event.lot}</b></p>`
      : `<p>Data de vencimento abrangida <b>${formatDate(shiftDate(date, -1))}</b></p>`}
  </aside>`;
}

export function briefing(mode: Mode, index: number, career: Career, seed = 0, ranked?: RankingMode) {
  const speed = ranked === 'speed';
  const mission = speed ? {
    title: 'Desafio 3 min', seconds: speedDuration / 1000,
    briefing: 'Atenda o máximo de viajantes antes que o cronômetro zere. Os acertos desempatarão o placar.',
  } : mode === 'campaign' ? missions[index] : {
    title: `Dia ${index + 1} · Modo Infinito`, seconds: infiniteGeneration.seconds,
    briefing: `Atenda quantos viajantes conseguir em ${infiniteGeneration.seconds / 60} minutos. Seu caixa e a confiança da diretoria passam de um dia para o outro.`,
  };
  const rules = shiftRules(mode, index, seed, currentRosterVersion);
  return main('briefing scene-page', `${back(ranked ? 'ranking' : mode === 'campaign' ? 'levels' : 'home')}
    <section class="radio"><div class="radio-portrait">${robot()}</div><div class="radio-copy">
      <p class="eyebrow">Diretoria orbital · ${formatDate(rules.date)}</p>
      <h1>${mission.title}</h1><p class="lead">${mission.briefing}</p>
      ${ranked === 'infinite' ? '<p class="small">Partida ranqueada · Acerte ao menos uma decisão e mantenha a licença até o tempo acabar para classificar o dia.</p>' : ''}
      ${rules.event ? bulletin(rules.event, rules.date) : ''}
      <p class="brief-clock">◷ ${timeLabel(mission.seconds)}</p>
      ${speed ? '' : `<p class="small muted">Caixa inicial: ${career.credits} cr · Confiança: ${career.trust}/5</p>`}
      ${button(speed ? 'Iniciar cronômetro' : 'Assumir o posto', 'begin', 'primary')}
    </div></section>`);
}

function evidenceButton(data: Evidence, label: string, selected: Evidence | null, css = '') {
  return `<button type="button" class="evidence ${css}" data-evidence="${data.id}" data-kind="${data.kind}"
    data-value="${escape(data.value)}" data-label="${escape(data.label)}" aria-pressed="${selected?.id === data.id}"
    aria-label="Comparar ${escape(data.label)}">${label}</button>`;
}

function paperField(paper: Paper, item: Field, selected: Evidence | null) {
  const value = item.kind === 'expires' ? formatDate(item.value) : item.value;
  const description = item.kind === 'portrait' ? 'retrato do passaporte' : `${item.label} · ${value}`;
  const data = { ...item, id: `${paper.kind}-${item.kind}`, label: description };
  const label = item.kind === 'portrait'
    ? `<img src="${art(item.value)}" alt="Foto apresentada no passaporte" width="84" height="84">`
    : escape(value);
  return `<div class="field field-${item.kind}"><dt>${item.label}</dt><dd>${evidenceButton(data, label, selected)}</dd></div>`;
}

const passportOrigins = new Map([
  ['Terra', 'terra'], ['Marte', 'marte'], ['Ceres', 'ceres'], ['Lua Talos', 'talos'],
  ['Nébula-7', 'nebula'], ['Titan', 'titan'], ['Europa', 'europa'],
]);

const documentDesign = {
  visa: { agency: 'Controle de entrada', emblem: 'doc-visto-emblema' },
  transit: { agency: 'Controle de escalas', emblem: 'doc-transito-emblema' },
  health: { agency: 'Controle sanitário', emblem: 'doc-sanitario' },
  cargo: { agency: 'Inspeção de carga', emblem: 'doc-carga' },
  renewal: { agency: 'Registro de passaportes', emblem: 'doc-visto-emblema' },
} as const;

function openPaper(paper: Paper, vm: DeskView) {
  const isPassport = paper.kind === 'passport';
  const origin = isPassport ? passportOrigins.get(vm.candidate.origin) : undefined;
  const design = paper.kind === 'passport'
    ? { agency: documentNames.passport, emblem: origin && `doc-${origin}` }
    : documentDesign[paper.kind];
  const title = isPassport ? escape(vm.candidate.origin) : documentNames[paper.kind];
  return `<article class="document document-${paper.kind}"${origin ? ` data-issuer="${origin}"` : ''}>
    <header class="paper-heading" draggable="true" data-drag-doc="${paper.kind}">
      <div class="paper-title"><span class="paper-agency">${design.agency}</span><h3>${title}</h3></div>
      ${design.emblem ? `<img class="paper-emblem" src="${art(design.emblem)}" alt="" draggable="false">` : ''}
      <button class="return-paper" data-return="${paper.kind}" aria-label="Recolher ${documentNames[paper.kind]}" title="Recolher papel">↙</button>
    </header>
    <dl class="paper-fields">${paper.fields.map(item => paperField(paper, item, vm.selected)).join('')}</dl>
    <div class="paper-footer">
      <span class="paper-security" aria-hidden="true"></span>
      ${isPassport ? `<button class="stamp-target ${vm.stamped ?? ''}" data-action="apply-stamp" data-stamp-target
        aria-disabled="${!vm.armed || !!vm.stamped}">${vm.stamped ? (vm.stamped === 'allow' ? 'Entrada liberada' : 'Entrada recusada') : 'Área do carimbo'}</button>` : ''}
    </div>
  </article>`;
}

export function travelerBooth(candidate: Case, light: 'amber' | 'mint') {
  return `<div class="booth booth-traveler" data-light="${light}">
      <img src="${art(candidate.portrait)}" alt="Viajante diante do balcão" width="320" height="320">
      <img class="booth-accessory" src="${art(`acessorio-${candidate.accessory}`)}" alt="" width="192" height="192">
    </div>`;
}

function traveler(vm: DeskView) {
  const { candidate, shift } = vm;
  const response = candidate.extra ? 'Ah, está no bolso interno. Pode pegar.' : 'Já entreguei todos os papéis que trouxe.';
  const greeting = vm.last ? `<p class="dispatch ${vm.last.correct ? '' : 'dispatch-error'}" role="status"><strong>Rádio · ${vm.last.headline}</strong> ${escape(vm.last.detail)} <b>${vm.last.credits > 0 ? '+' : ''}${vm.last.credits} cr</b></p>` : '';
  return `<div class="traveler-column">
    ${travelerBooth(candidate, shift.decisions.length % 2 ? 'amber' : 'mint')}
    <article class="passport traveler-card">
      <h2>${escape(candidate.name)}</h2>
      <p class="small muted">${escape(candidate.origin)} · ${candidate.transit ? 'Escala de trânsito' : 'Pedido de entrada'}</p>
      <div class="traveler-dialogue">${candidate.tripPurpose ? `<p class="small"><strong>${escape(candidate.tripPurpose)}</strong></p>` : ''}<blockquote>“${escape(candidate.purpose)}”</blockquote></div>
      <div class="declaration">
        <div><span>Destino declarado</span>${evidenceButton({ id: 'person-destination', kind: 'destination', label: 'destino declarado', value: candidate.destination }, escape(candidate.destination), vm.selected)}</div>
        ${candidate.declaredCargo ? `<div><span>Carga declarada</span>${evidenceButton({ id: 'person-cargo', kind: 'cargo', label: 'carga declarada', value: candidate.declaredCargo }, escape(candidate.declaredCargo), vm.selected)}</div>` : ''}
        ${evidenceButton({ id: 'person-photo', kind: 'portrait', label: 'rosto do viajante', value: candidate.portrait }, 'Comparar rosto', vm.selected, 'portrait-evidence')}
      </div>
      <button class="secondary ask" data-action="question" ${shift.questioned || vm.stamped ? 'disabled' : ''}>Pedir outros papéis</button>
      ${shift.questioned ? `<p class="small reply" role="status">“${response}”</p>` : ''}
    </article>${greeting}
  </div>`;
}

function regulations(rules: Rules, selected: Evidence | null) {
  return `<div class="rule-list"><p class="rule-date">Data do posto
    ${evidenceButton({ id: 'today', kind: 'today', label: 'data do posto', value: rules.date }, formatDate(rules.date), selected)}
    </p><ul>
    <li>Exija passaporte e visto válidos. Titular e foto devem corresponder ao viajante.</li>
    <li>A autorização deve indicar o destino declarado. Documentos valem até a data impressa, salvo exceção do boletim.</li>
    ${rules.transit ? '<li>Em escala de trânsito, exija o bilhete no lugar do visto.</li>' : ''}
    ${rules.health ? '<li>Origem Nébula-7 exige certificado sanitário com situação “Liberado”.</li>' : ''}
    ${rules.cargo ? '<li>Carga declarada exige manifesto homologado com o mesmo conteúdo.</li>' : ''}
  </ul>${rules.event ? bulletin(rules.event, rules.date, selected) : ''}</div>`;
}

function reference(vm: DeskView) {
  const { candidate, shift } = vm;
  const noteCase = vm.noteCases.find(person => person.id === vm.noteCaseId) ?? candidate;
  return `<section class="reference" aria-label="Materiais de consulta">
    <div class="reference-tabs">${(['rules', 'notes'] as const).map((tab, i) =>
      `<button data-reference="${tab}" aria-pressed="${vm.reference === tab}">${['Regulamento', 'Caderno'][i]}</button>`).join('')}</div>
    ${vm.reference === 'rules' ? regulations(rulesForShift(shift), vm.selected) : `<div class="notebook">
      <label for="note-case">Viajante</label><select id="note-case">${vm.noteCases.map(person =>
        `<option value="${person.id}" ${person.id === noteCase.id ? 'selected' : ''}>${escape(person.name)}</option>`).join('')}</select>
      <label for="note">Anotações</label>
      <textarea id="note" data-note-case="${noteCase.id}" maxlength="800" placeholder="Anote o que precisa conferir" spellcheck="true">\n${escape(shift.notes[noteCase.id] ?? '')}</textarea>
    </div>`}
  </section>`;
}

function counter(vm: DeskView) {
  const { shift, candidate } = vm;
  const papers = availablePapers(candidate, shift.questioned);
  return `<section class="counter" aria-labelledby="counter-title">
    <div class="counter-heading">
      <h2 id="counter-title" tabindex="-1">Balcão de inspeção</h2>
      <p class="small">Abra ou arraste os papéis para os espaços de conferência. Clique em dois campos para compará-los.</p>
    </div>
    <div class="paper-tray" data-tray aria-label="Bandeja de documentos">
      <span>Bandeja</span>${papers.map(paper => `<button class="paper-chip document-${paper.kind}" data-open="${paper.kind}"
        data-drag-doc="${paper.kind}" draggable="true" aria-pressed="${shift.slots.includes(paper.kind)}">${documentNames[paper.kind]}</button>`).join('')}
    </div>
    <div class="paper-slots">${shift.slots.map((kind, i) => {
      const paper = papers.find(item => item.kind === kind);
      return `<div class="paper-slot" data-slot="${i}" aria-label="Espaço de conferência ${i + 1}">
        ${paper ? openPaper(paper, vm) : '<p class="empty-slot">Coloque um papel aqui</p>'}
      </div>`;
    }).join('')}</div>
    ${stampStation(vm)}
    <div class="compare-bar"><p id="comparison" role="status">${vm.selected ? `Selecionado: ${escape(vm.selected.label)}. Escolha outro campo.`
      : escape(vm.comparison || 'Confira os nomes, a rota, a foto ou a validade.')}</p>
      ${vm.selected || vm.comparison ? button('Limpar', 'clear-evidence', 'text-button') : ''}</div>
    ${reference(vm)}
  </section>`;
}

function stampStation(vm: DeskView) {
  return `<section class="stamp-station" aria-label="Carimbos">
    <div class="stamp-tools">
      <button class="stamp-tool allow" data-stamp="allow" aria-pressed="${vm.armed === 'allow'}" ${vm.stamped ? 'disabled' : ''}><span>Aprovar</span></button>
      <button class="stamp-tool deny" data-stamp="deny" aria-pressed="${vm.armed === 'deny'}" ${vm.stamped ? 'disabled' : ''}><span>Recusar</span></button>
    </div>
    <div class="stamp-instructions">
      <p id="stamp-hint" class="small" role="status">${vm.stamped ? 'Carimbo aplicado. Devolva os papéis para registrar a decisão.'
        : vm.armed === 'deny' && !vm.reason ? 'Escolha um motivo, depois arraste o carimbo de recusa.'
        : 'Arraste o carimbo até a área marcada no passaporte.'}</p>
      ${vm.armed === 'deny' && !vm.stamped ? button(vm.reason ? reasons[vm.reason] : 'Escolher motivo', 'choose-reason', 'text-button reason-button') : ''}
      ${vm.stamped === 'deny' && vm.reason ? `<p class="small stamp-reason">${reasons[vm.reason]}</p>` : ''}
    </div>
    <div class="actions">
      ${vm.stamped ? button('Desfazer carimbo', 'undo-stamp', 'text-button') : ''}
      <button class="primary" data-action="submit-verdict" ${vm.stamped ? '' : 'disabled'}>Devolver papéis</button>
    </div>
  </section>`;
}

function reasonDialog(reason: Reason | '') {
  return `<dialog id="reason-dialog" aria-labelledby="reason-title">
    <form method="dialog" class="reason-heading">
      <h2 id="reason-title">Motivo da recusa</h2>
      <button class="secondary" aria-label="Fechar motivos" value="cancel">Fechar</button>
    </form>
    <div class="reason-options">${Object.entries(reasons).map(([key, label]) =>
      `<button type="button" data-reason="${key}" aria-pressed="${reason === key}">${label}</button>`).join('')}</div>
  </dialog>`;
}

export function desk(vm: DeskView) {
  const { shift, total } = vm;
  const title = vm.training ? 'Turno de treinamento' : shift.speedTrial ? 'Desafio 3 min'
    : shift.mode === 'campaign' ? missions[shift.index].title : `Modo Infinito · Dia ${shift.index + 1}`;
  return main('desk', `<header class="desk-heading"><h1>${title}</h1>
    <p class="shift-progress">${shift.continuous ? `Atendimento ${shift.decisions.length + 1}` : `${shift.decisions.length + 1} / ${total} viajantes`}</p>
    <div class="shift-ledger">${shift.speedTrial ? `<span>Atendidos <b>${shift.decisions.length}</b></span>`
      : `<span>Caixa <b>${shift.credits} cr</b></span><span>Confiança <b>${shift.trust}/5</b></span>`}</div>
    <div class="desk-controls">${vm.training ? '<span>Sem cronômetro</span>' : `<time id="clock" role="timer" aria-label="Tempo restante"></time>
      <button type="button" class="pause-trigger" data-action="pause" aria-label="Pausar turno" aria-keyshortcuts="Escape" aria-haspopup="dialog">
        <span aria-hidden="true">Ⅱ</span>
      </button>`}
    </div>
  </header>
  <div class="workspace inspection-workspace">${traveler(vm)}<div class="bench">${counter(vm)}</div></div>
  ${reasonDialog(vm.reason)}`);
}

export function pauseMenu(ranked: boolean, paused: boolean, busy: boolean, message: string, audio: AudioSettings = defaultAudioSettings) {
  const closeLabel = paused ? 'Continuar turno' : 'Fechar menu de pausa';
  return `<dialog class="pause-panel" id="pause-menu" aria-labelledby="pause-title">
    <header class="pause-heading">
      <h2 id="pause-title">Pausa</h2>
      <button type="button" class="pause-close" data-action="unpause" aria-label="${closeLabel}" ${busy ? 'disabled' : ''}>×</button>
    </header>
    <p class="pause-status" role="status">${escape(message || (busy ? 'Sincronizando partida…' : paused ? 'O cronômetro está pausado.' : 'O cronômetro segue em andamento.'))}</p>
    <div class="pause-options">
      ${[
        ['unpause', '↶', 'Continuar'],
        ['restart-shift', '↻', ranked ? 'Nova partida' : 'Reiniciar'],
        ['save-exit', '⇥', 'Salvar e sair'],
      ].map(([action, icon, label]) => `<button type="button" data-action="${action}" ${busy || (action === 'save-exit' && !paused) ? 'disabled' : ''}>
        <span class="pause-orb" aria-hidden="true">${icon}</span><span>${label}</span>
      </button>`).join('')}
    </div>
    ${audioSettings(audio, busy || (ranked && !paused))}
    <footer class="pause-links">
      ${!paused && !busy ? button('Tentar pausar', 'pause', 'text-button') : ''}
      ${ranked && message && !busy ? button('Sincronizar', 'sync-ranked', 'text-button') : ''}
      ${!busy ? button('Encerrar turno', 'close-shift', 'text-button') : ''}
    </footer>
  </dialog>`;
}

export function report(shift: Shift, total: number, ranked?: RankingEntry & { canContinue: boolean; local?: boolean; pending?: boolean }) {
  const correct = shift.decisions.filter(item => item.correct).length;
  const attended = shift.decisions.length;
  const missed = shift.continuous ? 0 : total - attended;
  const passed = approvedShift(shift, total);
  const charges = shift.end === 'suspended'
    ? 'O turno foi interrompido pela diretoria.' : `Taxa do posto: 4 cr${missed ? ` · fila pendente: ${missed * 2} cr` : ''}.`;
  const status = shift.speedTrial ? (shift.end === 'time' ? 'Desafio concluído' : 'Desafio encerrado')
    : shift.end === 'suspended' ? 'Licença suspensa'
    : shift.mode === 'infinite' ? 'Expediente encerrado' : passed ? 'Turno aprovado' : 'Turno para repetir';
  return main('report-scene scene-page', `<div class="report-portrait" aria-hidden="true">${robot()}</div>
    <article class="report"><p class="eyebrow">Auditoria · ${formatDate(rulesForShift(shift).date)}</p><h1>${status}</h1>
      <p class="score">${correct}/${shift.continuous ? attended : total}<span>decisões corretas</span></p>
      <ul class="summary-stats">${shift.speedTrial ? '' : `<li>Caixa <b>${shift.credits} cr</b></li><li>Confiança <b>${shift.trust}/5</b></li>`}
        ${shift.continuous ? `<li>Atendidos <b>${attended}</b></li>` : `<li>Na fila <b>${missed}</b></li>`}</ul>
      <p>${shift.speedTrial ? (shift.end === 'time' ? 'O tempo acabou.' : 'A tentativa foi encerrada antes do tempo e não pontua.')
        : `${shift.end === 'time' ? 'O tempo acabou. ' : ''}${charges}`}</p>
      ${shift.mode === 'campaign' && !passed && shift.end !== 'suspended' ? `<p>São necessárias ${Math.ceil(total * 2 / 3)} decisões corretas para avançar.</p>` : ''}
      ${shift.mode === 'campaign' && passed && shift.index === missions.length - 1 ? '<p>A diretoria confirmou sua licença. Campanha concluída.</p>' : ''}
      ${ranked && !shift.speedTrial ? `<p class="ranked-result">Dias classificados <strong>${ranked.days}</strong> · Acertos <strong>${ranked.correct}</strong></p>` : ''}
      ${ranked?.local && (!shift.speedTrial || shift.end === 'time') ? `<p class="small">${ranked.pending
        ? 'Resultado pendente de envio ao ranking.'
        : 'O resultado será enviado ao ranking ao encerrar a partida.'}</p>` : ''}
      <details class="audit"><summary>Ocorrências e decisões</summary>
        ${shift.decisions.length ? `<ol>${shift.decisions.map(item => `<li class="${item.correct ? 'correct' : 'incorrect'}">
          <strong>${escape(item.name)} · ${item.verdict === 'allow' ? 'Aprovado' : 'Recusado'}</strong>
          <span>${item.headline}${shift.speedTrial ? '' : ` · ${item.credits > 0 ? '+' : ''}${item.credits} cr${item.trust ? ` · ${item.trust} confiança` : ''}`}</span>
          <p class="small">${escape(item.detail)}</p></li>`).join('')}</ol>` : '<p>Nenhum viajante foi atendido.</p>'}
      </details>
      <div class="actions">
        ${ranked
          ? `${ranked.canContinue ? button('Preparar próximo dia', 'next', 'primary') : ''}
            ${ranked.local && !ranked.pending ? button('Encerrar partida e publicar', 'end-ranked') : ''}
            ${button('Ranking global', 'ranking')}`
          : shift.mode === 'infinite'
          ? button(shift.end === 'suspended' ? 'Recomeçar no dia 1' : 'Preparar próximo dia', 'next', 'primary')
          : !passed ? button('Repetir turno', 'next', 'primary')
          : shift.index < missions.length - 1 ? button('Preparar próximo turno', 'next', 'primary')
          : button('Ver campanha', 'levels', 'primary')}
        ${button('Menu', 'home')}
      </div>
    </article>`);
}

export function rankingView({
  mode, entries, hasSession, canResumeTrial, online, profileLoaded, nickname, avatar, category, query, busy, message,
}: {
  mode: RankingMode;
  entries: RankingEntry[] | null;
  hasSession: boolean;
  canResumeTrial: boolean;
  online: boolean;
  profileLoaded: boolean;
  nickname: string;
  avatar: RankingAvatar;
  category: keyof RankingAvatar;
  query: string;
  busy: boolean;
  message: string;
}) {
  const label = avatarLabels[category].toLowerCase();
  const ready = online && (!hasSession || profileLoaded) && !busy;
  const speed = mode === 'speed';
  return main('scene-page ranking-scene', `<div class="ranking-wrap">${back('home')}
    <h1>Perfil de fiscal</h1>
    <div class="avatar-categories ranking-modes" role="group" aria-label="Tipo de ranking">
      <button type="button" data-action="ranking-infinite" aria-pressed="${!speed}">Modo Infinito</button>
      <button type="button" data-action="ranking-speed" aria-pressed="${speed}">Desafio 3 min</button>
    </div>
    <div class="ranking-grid">
      <section class="ranking-panel ranking-editor" aria-labelledby="ranked-play-title">
        <header class="ranking-heading">
          <h2 id="ranked-play-title">${hasSession ? 'Editar personagem' : 'Criar personagem'}</h2>
          ${button('Sortear visual', 'shuffle-avatar', 'avatar-shuffle')}
        </header>
        <div class="ranking-editor-content">
          <div class="ranking-identity">
            <div class="avatar-stage">
              <div id="ranked-preview" role="img" aria-label="Retrato do personagem">${rankingPortrait(avatar)}</div>
            </div>
            <form id="ranking-form">
              <label for="ranked-nickname">Nome público</label>
              <input id="ranked-nickname" name="nickname" minlength="2" maxlength="24" required
                autocomplete="nickname" placeholder="Seu nome" value="${escape(nickname)}"${busy ? ' readonly' : ''}>
              <dl id="ranked-parts" class="avatar-parts">${rankingAvatarDescription(avatar)}</dl>
              <button id="ranked-submit" class="primary" type="submit"${ready ? '' : ' disabled'}>
                ${hasSession ? 'Salvar personagem' : 'Criar personagem e jogar'}
              </button>
            </form>
          </div>
          <div class="avatar-picker">
            <div class="avatar-categories" role="group" aria-label="Categoria de personalização">
              ${Object.entries(avatarLabels).map(([key, name]) =>
                `<button type="button" data-avatar-category="${key}" aria-controls="ranked-options" aria-pressed="${key === category}">${name}</button>`).join('')}
            </div>
            <div class="avatar-search-row">
              <input id="ranked-search" type="search" placeholder="Buscar ${label}" aria-label="Buscar ${label}"
                aria-controls="ranked-options" value="${escape(query)}">
              <span id="ranked-options-count" role="status">${rankingAvatarCount(category, query)}</span>
            </div>
            <div class="avatar-scroll">
              <div class="avatar-options" id="ranked-options" role="group" aria-label="Opções de ${label}">
                ${rankingAvatarOptions(avatar, category, query)}
              </div>
            </div>
          </div>
          ${hasSession ? `<div class="actions ranking-play">
            ${!speed || canResumeTrial ? button(speed ? 'Retomar desafio' : 'Retomar partida ranqueada', 'resume-ranked') : ''}
            <button type="submit" form="ranking-form" value="new" class="text-button"${ready ? '' : ' disabled'}>${speed ? 'Nova tentativa' : 'Nova partida ranqueada'}</button>
          </div>` : ''}
          <p class="ranking-notice avatar-notice" role="status">${escape(message || (busy ? 'Conectando ao ranking…' : ''))}</p>
        </div>
      </section>
      <section class="ranking-panel ranking-board" aria-labelledby="ranking-title">
        <div class="ranking-heading"><h2 id="ranking-title">Ranking global</h2>${button('Atualizar', 'refresh-ranking', 'text-button')}</div>
        ${entries?.length ? `<table aria-labelledby="ranking-title">
          <thead><tr><th scope="col"><abbr title="Posição">Pos.</abbr></th><th scope="col">Personagem</th><th scope="col">${speed ? 'Atendidos' : 'Dias'}</th><th scope="col">Acertos</th></tr></thead>
          <tbody>${entries.map((entry, index) => `<tr${entry.current ? ' class="ranked-current"' : ''}>
            <td><span class="rank-position">${index + 1}</span></td>
            <th scope="row"><div class="ranked-person">${rankingPortrait(entry.avatar, true)}
              <span>${escape(entry.nickname)}${entry.current ? '<small>Você</small>' : ''}</span>
            </div></th>
            <td>${speed ? entry.attended : entry.days}</td><td>${entry.correct}</td></tr>`).join('')}</tbody>
        </table>` : entries ? '<p class="ranking-empty">Ainda não há recordes publicados.</p>' : ''}
        <p class="ranking-footnote">Top 20 · Melhor resultado por nome. ${speed
          ? 'Mais atendimentos em 3 min. Em caso de empate, mais acertos.'
          : 'Mais acertos primeiro.'}</p>
      </section>
    </div></div>`);
}

function avatarLayer(id: string, part: 'head' | 'body', lazy: boolean) {
  const data = rankingPortraits[id];
  const [x, y] = part === 'head' ? data.chin : data.collar;
  const [sx, sy] = part === 'head' ? [data.headScale, data.headScale] : data.bodyScale;
  const targetY = part === 'head' ? 100 : 109;
  const shape = data[part].map(([px, py]) => `${px / 1.76}% ${py / 1.76}%`).join(',');
  const xOffset = (88 - x * sx) / 1.76;
  const yOffset = (targetY - y * sy) / 1.76;
  return `<img class="avatar-layer" alt="" src="${art(id)}"${lazy ? ' loading="lazy"' : ''}
    style="clip-path:polygon(${shape});transform:translate(${xOffset}%,${yOffset}%) scale(${sx},${sy})">`;
}

export function rankingPortrait(value: RankingProfile['avatar'], small = false) {
  const avatar = parseRankingAvatar(value);
  if (!avatar) {
    return `<span class="avatar-portrait${small ? ' avatar-small' : ''}" aria-hidden="true">
      <img class="avatar-legacy" src="${art('robo')}" alt="" loading="lazy"></span>`;
  }
  const head = rankingPortraits[avatar.head];
  return `<span class="avatar-portrait${small ? ' avatar-small' : ''}" aria-hidden="true">
    <span class="avatar-neck" style="--avatar-skin:${head.skin};--avatar-neck-width:${head.width * 2 * head.headScale / 1.76}%"></span>
    ${avatarLayer(avatar.body, 'body', small)}${avatarLayer(avatar.head, 'head', small)}
    ${avatar.accessory ? `<img class="avatar-prop" src="${art('acessorio-' + avatar.accessory)}" alt=""${small ? ' loading="lazy"' : ''}>` : ''}
  </span>`;
}

export function rankingAvatarDescription(avatar: RankingAvatar) {
  return (Object.keys(avatarLabels) as (keyof RankingAvatar)[]).map(part => {
    const option = avatarOptions[part].find(({ id }) => id === avatar[part])!;
    return `<div><dt>${avatarLabels[part]}</dt><dd>${escape(option.name)}</dd></div>`;
  }).join('');
}

function matchingParts(category: keyof RankingAvatar, query: string) {
  const plain = (value: string) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  const search = plain(query.trim());
  return avatarOptions[category].filter(({ name, id }) => plain(`${name} ${id}`).includes(search));
}

export function rankingAvatarCount(category: keyof RankingAvatar, query: string) {
  const count = matchingParts(category, query).length;
  return `${count} ${count === 1 ? 'opção' : 'opções'}`;
}

export function rankingAvatarOptions(avatar: RankingAvatar, category: keyof RankingAvatar, query: string) {
  const options = matchingParts(category, query);
  if (!options.length) return '<p class="avatar-empty">Nenhuma peça encontrada.</p>';
  return options.map(({ id, name }) => `<button type="button" class="avatar-option" data-avatar-piece="${id}"
    aria-pressed="${avatar[category] === id}" aria-label="${escape(name)}" title="${escape(name)}">
    ${!id ? '<span aria-hidden="true">∅</span>' :
      category === 'accessory' ? `<img class="avatar-option-prop" src="${art('acessorio-' + id)}" alt="" loading="lazy">` :
        `<span class="avatar-thumbnail avatar-thumbnail-${category}">${avatarLayer(id, category, true)}</span>`}
  </button>`).join('');
}
