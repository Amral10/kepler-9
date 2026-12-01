import { documentNames, formatDate, missions, reasons, shiftRules, type Case, type Field, type Paper, type Reason, type Rules } from './cases.ts';
import { approvedShift, availablePapers, type Career, type Decision, type Mode, type Shift, type Verdict } from './game.ts';

export type Screen = 'home' | 'levels' | 'briefing' | 'desk' | 'report';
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

export function home(shift: Shift | null) {
  return main('home', `<section class="title-menu">
    <div class="brand"><h1><span>Alfândega</span><strong>Kepler-9</strong></h1><p class="edition">Edição Balcão</p></div>
    ${button(shift ? (shift.end ? 'Ver relatório' : 'Retomar turno') : 'Jogar', shift ? 'resume' : 'levels', 'primary play')}
    <nav class="actions" aria-label="Menu principal">
      ${button('Modo Infinito', 'infinite')}
      ${button('Campanha', 'levels', 'text-button')}
      ${button('Manual', 'help', 'text-button')}
    </nav>
  </section><div class="title-cabin" aria-hidden="true"><img src="${art('cabine')}" alt="" width="1254" height="1254"></div>`);
}

export function levels(career: Career, shift: Shift | null) {
  return main('level-map scene-page', `${back('home')}<h1>Escolha seu turno</h1>
    <p class="campaign-ledger">Caixa: <strong>${career.credits} cr</strong> · Confiança: <strong>${career.trust}/5</strong></p>
    <div class="level-grid">${missions.map((mission, i) => {
      const ongoing = shift?.mode === 'campaign' && shift.index === i;
      const finished = i < career.next;
      return `<article class="level-card"><img src="${art(mission.artwork)}" alt="" width="260" height="260">
        <h2>${mission.title}</h2><p>${mission.description}</p>
        ${ongoing ? button(shift.end ? 'Ver relatório' : 'Retomar', 'resume', 'primary') : ''}
        ${finished ? '<p class="completed">✓ Concluído</p>' : ''}
        ${!ongoing && i === career.next ? button('Iniciar', `mission-${i}`, 'primary') : ''}
        ${!ongoing && i > career.next ? '<p>Bloqueado</p>' : ''}
      </article>`;
    }).join('')}</div>
    ${career.next === missions.length ? button('Recomeçar campanha', 'restart-campaign', 'text-button demo-link') : ''}`);
}

export function briefing(mode: Mode, index: number, career: Career) {
  const mission = mode === 'campaign' ? missions[index] : {
    title: `Dia ${index + 1} · Modo Infinito`, seconds: 600,
    briefing: 'Sete viajantes passam pelo posto a cada dia. A fila muda a cada turno. Seu caixa e a confiança da diretoria passam de um dia para o outro.',
  };
  const rules = shiftRules(mode, index);
  return main('briefing scene-page', `${back(mode === 'campaign' ? 'levels' : 'home')}
    <section class="radio"><div class="radio-portrait">${robot()}</div><div class="radio-copy">
      <p class="eyebrow">Diretoria orbital · ${formatDate(rules.date)}</p>
      <h1>${mission.title}</h1><p class="lead">${mission.briefing}</p>
      <p class="brief-clock">◷ ${timeLabel(mission.seconds)}</p>
      <p class="small muted">Caixa inicial: ${career.credits} cr · Confiança: ${career.trust}/5</p>
      ${button('Assumir o posto', 'begin', 'primary')}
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

function openPaper(paper: Paper, vm: DeskView) {
  const canUseStamp = paper.kind === 'passport';
  return `<article class="document document-${paper.kind}">
    <header class="paper-heading" draggable="true" data-drag-doc="${paper.kind}">
      <div><span class="agency">Posto Kepler-9</span><h3>${documentNames[paper.kind]}</h3></div>
      <button class="return-paper" data-return="${paper.kind}" aria-label="Recolher ${documentNames[paper.kind]}" title="Recolher papel">↙</button>
    </header>
    <dl class="paper-fields">${paper.fields.map(item => paperField(paper, item, vm.selected)).join('')}</dl>
    ${canUseStamp ? `<button class="stamp-target ${vm.stamped ?? ''}" data-action="apply-stamp" data-stamp-target
      aria-disabled="${!vm.armed || !!vm.stamped}">${vm.stamped ? (vm.stamped === 'allow' ? 'Entrada liberada' : 'Entrada recusada') : 'Área do carimbo'}</button>` : ''}
  </article>`;
}

function traveler(vm: DeskView) {
  const { candidate, shift } = vm;
  const response = candidate.extra ? 'Ah, está no bolso interno. Pode pegar.' : 'Já entreguei todos os papéis que trouxe.';
  const greeting = vm.last ? `<p class="dispatch ${vm.last.correct ? '' : 'dispatch-error'}" role="status"><strong>Rádio · ${vm.last.headline}</strong> ${escape(vm.last.detail)} <b>${vm.last.credits > 0 ? '+' : ''}${vm.last.credits} cr</b></p>` : '';
  return `<div class="traveler-column">
    <div class="booth booth-traveler" data-light="${shift.decisions.length % 2 ? 'amber' : 'mint'}">
      <img src="${art(candidate.portrait)}" alt="Viajante diante do balcão" width="320" height="320">
      <img class="booth-accessory" src="${art(`acessorio-${candidate.accessory}`)}" alt="" width="192" height="192">
    </div>
    <article class="passport traveler-card">
      <h2>${escape(candidate.name)}</h2>
      <p class="small muted">${escape(candidate.origin)} · ${candidate.transit ? 'Escala de trânsito' : 'Pedido de entrada'}</p>
      <div class="traveler-dialogue"><blockquote>“${escape(candidate.purpose)}”</blockquote></div>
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
    <li>A autorização deve indicar o destino declarado. O papel vale até o dia impresso.</li>
    ${rules.transit ? '<li>Em escala de trânsito, exija o bilhete no lugar do visto.</li>' : ''}
    ${rules.health ? '<li>Origem Nébula-7 exige certificado sanitário com situação “Liberado”.</li>' : ''}
    ${rules.cargo ? '<li>Carga declarada exige manifesto homologado com o mesmo conteúdo.</li>' : ''}
  </ul></div>`;
}

function reference(vm: DeskView) {
  const { candidate, shift } = vm;
  const noteCase = vm.noteCases.find(person => person.id === vm.noteCaseId) ?? candidate;
  return `<section class="reference" aria-label="Materiais de consulta">
    <div class="reference-tabs">${(['rules', 'notes'] as const).map((tab, i) =>
      `<button data-reference="${tab}" aria-pressed="${vm.reference === tab}">${['Regulamento', 'Caderno'][i]}</button>`).join('')}</div>
    ${vm.reference === 'rules' ? regulations(shiftRules(shift.mode, shift.index), vm.selected) : `<div class="notebook">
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
    <div class="compare-bar"><p id="comparison" role="status">${vm.selected ? `Selecionado: ${escape(vm.selected.label)}. Escolha outro campo.`
      : escape(vm.comparison || 'Confira os nomes, a rota, a foto ou a validade.')}</p>
      ${vm.selected || vm.comparison ? button('Limpar', 'clear-evidence', 'text-button') : ''}</div>
    ${reference(vm)}
  </section>`;
}

function stampStation(vm: DeskView) {
  const select = vm.armed === 'deny' || vm.stamped === 'deny';
  return `<section class="stamp-station" aria-label="Carimbos">
    <div class="stamp-tools">
      <button class="stamp-tool allow" data-stamp="allow" draggable="true" aria-pressed="${vm.armed === 'allow'}" ${vm.stamped ? 'disabled' : ''}>Aprovar</button>
      <button class="stamp-tool deny" data-stamp="deny" draggable="true" aria-pressed="${vm.armed === 'deny'}" ${vm.stamped ? 'disabled' : ''}>Recusar</button>
    </div>
    ${select ? `<label class="reason-label">Motivo da recusa<select id="reason" ${vm.stamped ? 'disabled' : ''}>
      <option value="">Selecione um motivo</option>${Object.entries(reasons).map(([key, reason]) =>
        `<option value="${key}" ${vm.reason === key ? 'selected' : ''}>${reason}</option>`).join('')}
    </select></label>` : ''}
    <p id="stamp-hint" class="small" role="status">${vm.stamped ? 'Carimbo aplicado. Devolva os papéis para registrar a decisão.'
      : vm.armed ? 'Clique na área do carimbo do passaporte ou arraste o carimbo até ela.'
      : 'Escolha um carimbo quando concluir a conferência.'}</p>
    <div class="actions">
      ${vm.stamped ? button('Desfazer carimbo', 'undo-stamp', 'text-button') : ''}
      <button class="primary" data-action="submit-verdict" ${vm.stamped ? '' : 'disabled'}>Devolver papéis</button>
    </div>
  </section>`;
}

export function desk(vm: DeskView) {
  const { shift, total } = vm;
  const title = shift.mode === 'campaign' ? missions[shift.index].title : `Modo Infinito · Dia ${shift.index + 1}`;
  return main('desk', `<header class="desk-heading"><h1>${title}</h1>
    <p class="shift-progress">${shift.decisions.length + 1} / ${total} viajantes</p>
    <div class="shift-ledger"><span>Caixa <b>${shift.credits} cr</b></span><span>Confiança <b>${shift.trust}/5</b></span></div>
    <div class="desk-controls"><time id="clock" role="timer" aria-label="Tempo restante"></time>
      <details class="shift-menu" id="shift-menu"><summary>Turno</summary><div class="shift-options">
        ${button('Manual', 'help', 'text-button')}${button('Voltar ao menu', 'home', 'text-button')}
        ${button('Encerrar turno', 'close-shift', 'text-button')}
      </div></details>
    </div>
  </header>
  <div class="workspace inspection-workspace">${traveler(vm)}<div class="bench">${counter(vm)}${stampStation(vm)}</div></div>`);
}

export function report(shift: Shift, total: number) {
  const correct = shift.decisions.filter(item => item.correct).length;
  const missed = total - shift.decisions.length;
  const passed = approvedShift(shift, total);
  const charges = shift.end === 'suspended'
    ? 'O turno foi interrompido pela diretoria.' : `Taxa do posto: 4 cr${missed ? ` · fila pendente: ${missed * 2} cr` : ''}.`;
  const status = shift.end === 'suspended' ? 'Licença suspensa'
    : shift.mode === 'infinite' ? 'Expediente encerrado' : passed ? 'Turno aprovado' : 'Turno para repetir';
  return main('report-scene scene-page', `<div class="report-portrait" aria-hidden="true">${robot()}</div>
    <article class="report"><p class="eyebrow">Auditoria · ${formatDate(shiftRules(shift.mode, shift.index).date)}</p><h1>${status}</h1>
      <p class="score">${correct}/${total}<span>decisões corretas</span></p>
      <ul class="summary-stats"><li>Caixa <b>${shift.credits} cr</b></li><li>Confiança <b>${shift.trust}/5</b></li>
        <li>Na fila <b>${missed}</b></li></ul>
      <p>${shift.end === 'time' ? 'O tempo acabou. ' : ''}${charges}</p>
      ${shift.mode === 'campaign' && !passed && shift.end !== 'suspended' ? `<p>São necessárias ${Math.ceil(total * 2 / 3)} decisões corretas para avançar.</p>` : ''}
      ${shift.mode === 'campaign' && passed && shift.index === missions.length - 1 ? '<p>A diretoria confirmou sua licença. Campanha concluída.</p>' : ''}
      <details class="audit" open><summary>Ocorrências e decisões</summary>
        ${shift.decisions.length ? `<ol>${shift.decisions.map(item => `<li class="${item.correct ? 'correct' : 'incorrect'}">
          <strong>${escape(item.name)} · ${item.verdict === 'allow' ? 'Aprovado' : 'Recusado'}</strong>
          <span>${item.headline} · ${item.credits > 0 ? '+' : ''}${item.credits} cr${item.trust ? ` · ${item.trust} confiança` : ''}</span>
          <p class="small">${escape(item.detail)}</p></li>`).join('')}</ol>` : '<p>Nenhum viajante foi atendido.</p>'}
      </details>
      <div class="actions">
        ${shift.mode === 'infinite'
          ? button(shift.end === 'suspended' ? 'Recomeçar no dia 1' : 'Preparar próximo dia', 'next', 'primary')
          : !passed ? button('Repetir turno', 'next', 'primary')
          : shift.index < missions.length - 1 ? button('Preparar próximo turno', 'next', 'primary')
          : button('Ver campanha', 'levels', 'primary')}
        ${button('Menu', 'home')}
      </div>
    </article>`);
}

export const manual = () => `<dialog id="ajuda" aria-labelledby="manual-title">
  <form method="dialog" class="dialog-heading"><h2 id="manual-title">Manual do fiscal</h2><button class="secondary">Fechar</button></form>
  <ol class="manual-steps">
    <li>Abra os papéis pela bandeja ou arraste-os para um dos dois espaços. Use ↙ para recolher um papel.</li>
    <li>Clique em dois campos para comparar. Cruze a validade com a data do regulamento, a foto com o botão “Comparar rosto” ou o destino com a declaração do viajante.</li>
    <li>Pergunte por outros papéis se faltar algo. A resposta pode trazer um documento novo para a bandeja.</li>
    <li>Escolha Aprovar ou Recusar. Em caso de recusa, selecione o motivo. Aplique o carimbo no passaporte e devolva os papéis para concluir.</li>
  </ol>
  <p>Uma decisão correta rende 5 créditos. Erros custam créditos e confiança. A licença é suspensa se a confiança zerar ou o caixa ficar negativo.</p>
  <p>Cada turno tem uma taxa de 4 créditos e uma cobrança de 2 por viajante não atendido. O relógio continua correndo ao sair do balcão.</p>
</dialog>`;
