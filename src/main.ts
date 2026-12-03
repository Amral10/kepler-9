import './style.css';
import { infiniteGeneration, missions, reasons, type Case, type DocumentKind, type Reason } from './cases.ts';
import { approvedShift, availablePapers, compareFields, createShift, extendQueue, finishShift, initialCareer, nextCareer,
  queueForShift, readSave, recordDecision, rulesForShift, writeSave, type Career, type Decision, type Mode, type Shift, type Slot, type Verdict } from './game.ts';
import { briefing, desk, escape, home, levels, manual, rankingView, report, timeLabel, type Evidence, type Reference, type Screen } from './view.ts';

import { rankedTokenKey, rankingAvailable, rankingRequest, type Leaderboard, type RankedSessionResponse } from './ranking.ts';
import type { RankedSession, RankingEntry, RankingMove } from './ranking-types.ts';

const app = document.querySelector<HTMLDivElement>('#app')!;
function browserStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

const storage = browserStorage();
const localSave = readSave(storage);
let save = localSave;
let screen: Screen = save.shift ? (save.shift.end ? 'report' : 'desk') : 'home';
let queue: Case[] = save.shift ? queueForShift(save.shift) : [];
let pending: { mode: Mode; index: number; career: Career; seed: number } | null = null;
let reference: Reference = 'rules';
let noteCaseId: string | null = null;
let selected: Evidence | null = null;
let comparison = '';
let armed: Verdict | null = null;
let stamped: Verdict | null = null;
let reason: Reason | '' = '';
let last: Decision | null = save.shift?.decisions.at(-1) ?? null;
let drag: { kind: 'paper'; paper: DocumentKind } | { kind: 'stamp'; stamp: Verdict } | null = null;
let storageAvailable = !!storage;
let rankedSession: RankedSession | null = null;
let rankedToken = '';
try {
  if (rankingAvailable) rankedToken = storage?.getItem(rankedTokenKey) ?? '';
} catch {
  storageAvailable = false;
}
let rankedClockOffset = 0;
let rankingBusy = false;
let rankingMessage = '';
let rankingEntries: RankingEntry[] | null = null;
let rankingOnline = false;
let rankingNickname = '';

const isRanked = () => save !== localSave;

const newSeed = () => Math.floor(Math.random() * 2 ** 32);
const currentCase = () => save.shift && queue[save.shift.decisions.length];

function store() {
  if (!isRanked()) storageAvailable = writeSave(storage, save);
}

function clearInspection() {
  reference = 'rules';
  noteCaseId = null;
  selected = null;
  comparison = '';
  armed = null;
  stamped = null;
  reason = '';
}

function stopRankedView() {
  if (!isRanked()) return;
  save = localSave;
  queue = save.shift ? queueForShift(save.shift) : [];
  last = save.shift?.decisions.at(-1) ?? null;
  pending = null;
  rankedSession = null;
  clearInspection();
}

async function rankingTask(task: () => Promise<void>) {
  if (rankingBusy) return;
  rankingBusy = true;
  rankingMessage = '';
  paint();
  try {
    await task();
  } catch (error) {
    rankingMessage = error instanceof Error ? error.message : 'Ranking temporariamente indisponível.';
  } finally {
    rankingBusy = false;
    paint();
  }
}

function openRanking() {
  stopRankedView();
  navigate('ranking');
  void rankingTask(async () => {
    const { entries } = await rankingRequest<Leaderboard>();
    rankingEntries = entries;
    rankingOnline = true;
  });
}

function updateRankedSession(session: RankedSessionResponse) {
  const previous = isRanked() ? save.shift : null;
  const shift = session.run.shift;
  if (session.token) {
    rankedToken = session.token;
    try {
      storage?.setItem(rankedTokenKey, rankedToken);
    } catch {
      storageAvailable = false;
    }
  }
  rankedSession = session;
  rankedClockOffset = session.serverNow - performance.now();
  save = { ...localSave, shift };
  if (!shift) {
    prepare('infinite', 0, initialCareer(), session.run.seed);
    return;
  }
  if (previous?.index === shift.index) {
    shift.notes = previous.notes;
    if (!shift.end && previous.decisions.length === shift.decisions.length) {
      shift.slots = previous.slots;
      shift.questioned = previous.questioned;
    } else clearInspection();
  } else clearInspection();
  queue = queueForShift(shift);
  last = shift.decisions.at(-1) ?? null;
  pending = null;
  navigate(shift.end ? 'report' : 'desk');
}

function sendRankedMove(move: RankingMove) {
  const { revision } = rankedSession!;
  void rankingTask(async () => {
    const command = move.action === 'sync' ? move : { ...move, revision };
    updateRankedSession(await rankingRequest<RankedSessionResponse>(command, rankedToken));
  });
}

function afterFinish(shift: Shift) {
  if (shift.mode === 'campaign' && shift.index === save.career.next && approvedShift(shift, queue.length)) {
    save.career = nextCareer(shift);
  }
  store();
  if (screen === 'desk') navigate('report');
}

function checkTime() {
  const shift = save.shift;
  if (!shift || shift.end) return;
  const now = isRanked() ? performance.now() + rankedClockOffset : Date.now();
  const seconds = Math.max(0, Math.ceil((shift.deadline - now) / 1000));
  if (seconds <= 0 && isRanked()) {
    if (!rankingBusy && !rankingMessage) sendRankedMove({ action: 'sync' });
  } else if (seconds <= 0) {
    finishShift(shift, 'time', queue.length);
    afterFinish(shift);
    return;
  }
  const clock = app.querySelector('#clock');
  if (clock) {
    clock.textContent = timeLabel(seconds);
    clock.classList.toggle('urgent', seconds <= 60);
  }
}

function paint(focus?: string) {
  const active = document.activeElement as HTMLElement | null;
  const dataset = active && app.contains(active) ? Object.entries(active.dataset).find(([key]) =>
    ['action', 'evidence', 'reference', 'stamp', 'open', 'return'].includes(key)) : undefined;
  const previousMenu = app.querySelector<HTMLDetailsElement>('#shift-menu')?.open;
  const focusSelector = dataset && dataset[1] !== undefined ? `[data-${dataset[0]}="${CSS.escape(dataset[1])}"]`
    : active?.id && app.contains(active) ? `#${CSS.escape(active.id)}` : undefined;
  const { shift, career } = save;
  const candidate = currentCase();
  let content = '';
  if (screen === 'home') content = home(shift, rankingAvailable);
  if (screen === 'ranking') content = rankingView(rankingEntries, !!rankedToken, rankingOnline, rankingNickname);
  if (screen === 'levels') content = levels(career, shift);
  if (screen === 'briefing' && pending) content = briefing(pending.mode, pending.index, pending.career, pending.seed, isRanked());
  if (screen === 'desk' && shift && candidate) content = desk({
    shift, candidate, total: queue.length, reference, noteCases: queue.slice(0, shift.decisions.length + 1), noteCaseId, selected, comparison, armed, stamped, reason, last,
  });
  if (screen === 'report' && shift) content = report(shift, queue.length, isRanked() && rankedSession
    ? { ...rankedSession.run, canContinue: rankedSession.canContinue } : undefined);
  if ((screen === 'ranking' || isRanked()) && (rankingBusy || rankingMessage)) {
    const retry = isRanked() && rankingMessage
      ? '<button class="secondary" data-action="sync-ranked">Sincronizar</button>' : '';
    content = content.replace('</main>', `<p class="ranking-notice" role="status">${escape(rankingMessage || 'Conectando ao ranking…')} ${retry}</p></main>`);
  }
  app.innerHTML = content + manual() + (storageAvailable ? '' : '<p class="storage-notice" role="status">O navegador está bloqueando o salvamento deste turno.</p>');
  const menu = app.querySelector<HTMLDetailsElement>('#shift-menu');
  if (menu && previousMenu && !focus) menu.open = true;
  const target = focus ?? focusSelector;
  if (target) app.querySelector<HTMLElement>(target)?.focus({ preventScroll: true });
  if (rankingBusy) app.querySelector('#conteudo')?.setAttribute('aria-busy', 'true');
  checkTime();
}

function navigate(next: Screen) {
  screen = next;
  paint('#conteudo');
  window.scrollTo(0, 0);
}

function prepare(mode: Mode, index: number, career: Career, seed = newSeed()) {
  pending = { mode, index, career, seed };
  navigate('briefing');
}

function openPaper(paper: DocumentKind, target?: Slot) {
  const candidate = currentCase();
  const shift = save.shift;
  if (!shift || !candidate || shift.end || !availablePapers(candidate, shift.questioned).some(item => item.kind === paper)) return;
  const current = shift.slots.indexOf(paper);
  if (target === undefined) {
    if (current >= 0) {
      app.querySelector<HTMLElement>(`[data-slot="${current}"] .evidence`)?.focus();
      return;
    }
    target = shift.slots[0] === 'passport' || shift.slots[1] === null ? 1 : 0;
    if (shift.slots[0] === null) target = 0;
  }
  if (current === target) return;
  if (current >= 0) shift.slots[current] = shift.slots[target];
  shift.slots[target] = paper;
  if (selected && !shift.slots.some(kind => kind && selected?.id.startsWith(`${kind}-`))
      && selected.id !== 'today' && selected.id !== 'cancelled-lot' && !selected.id.startsWith('person-')) selected = null;
  store();
  paint(`[data-open="${paper}"]`);
}

function returnPaper(paper: DocumentKind) {
  const shift = save.shift;
  if (!shift || shift.end) return;
  const slot = shift.slots.findIndex(kind => kind === paper);
  if (slot < 0) return;
  shift.slots[slot] = null;
  if (selected?.id.startsWith(`${paper}-`)) selected = null;
  store();
  paint(`[data-open="${paper}"]`);
}

function chooseEvidence(control: HTMLElement) {
  const data = control.dataset;
  const field = { id: data.evidence!, kind: data.kind!, value: data.value!, label: data.label! };
  if (!selected) {
    selected = field;
  } else {
    comparison = selected.id === field.id ? '' : compareFields(selected, field, save.shift ? rulesForShift(save.shift) : undefined);
    selected = null;
  }
  paint();
}

function arm(verdict: Verdict) {
  if (stamped) return;
  armed = verdict;
  if (verdict === 'allow') reason = '';
  const shift = save.shift!;
  if (!shift.slots.includes('passport')) {
    openPaper('passport', 0);
    app.querySelector<HTMLElement>(verdict === 'deny' ? '#reason' : '[data-stamp-target]')?.focus();
  } else paint(verdict === 'deny' ? '#reason' : undefined);
}

function applyStamp() {
  if (!armed || stamped || !save.shift?.slots.includes('passport')) return;
  if (armed === 'deny' && !reason) {
    const hint = app.querySelector('#stamp-hint');
    if (hint) hint.textContent = 'Selecione o motivo da recusa para aplicar o carimbo.';
    app.querySelector<HTMLElement>('#reason')?.focus();
    return;
  }
  stamped = armed;
  paint('[data-action="submit-verdict"]');
}

function perform(action: string) {
  const shift = save.shift;
  if (action.startsWith('mission-')) {
    const index = Number(action.slice(8));
    if (index === save.career.next && missions[index]) prepare('campaign', index, save.career);
    return;
  }
  switch (action) {
    case 'home':
      stopRankedView();
      rankingMessage = '';
      navigate('home');
      break;
    case 'ranking':
      openRanking();
      break;
    case 'resume-ranked':
      if (rankedToken) {
        void rankingTask(async () => updateRankedSession(
          await rankingRequest<RankedSessionResponse>({ action: 'sync' }, rankedToken)));
      }
      break;
    case 'sync-ranked':
      sendRankedMove({ action: 'sync' });
      break;
    case 'levels':
      navigate('levels');
      break;
    case 'help':
      app.querySelector<HTMLDialogElement>('#ajuda')?.showModal();
      break;
    case 'infinite':
      if (shift?.mode === 'infinite') navigate(shift.end ? 'report' : 'desk');
      else prepare('infinite', 0, initialCareer());
      break;
    case 'resume':
      if (shift) navigate(shift.end ? 'report' : 'desk');
      break;
    case 'restart-campaign':
      if (!window.confirm('Recomeçar a campanha do primeiro turno com caixa e confiança iniciais?')) return;
      save.career = initialCareer();
      if (shift?.mode === 'campaign') save.shift = null;
      store();
      navigate('levels');
      break;
    case 'begin':
      if (!pending) return;
      if (isRanked()) {
        sendRankedMove({ action: 'begin' });
        return;
      }
      if (shift && !shift.end && !window.confirm('Começar este turno vai substituir o turno em andamento. Continuar?')) return;
      save.shift = createShift(pending.mode, pending.index, pending.seed,
        pending.mode === 'campaign' ? missions[pending.index].seconds : infiniteGeneration.seconds, pending.career, Date.now());
      queue = queueForShift(save.shift);
      pending = null;
      last = null;
      clearInspection();
      store();
      navigate('desk');
      break;
    case 'question':
      if (!shift || shift.end || stamped) return;
      shift.questioned = true;
      store();
      paint();
      break;
    case 'clear-evidence':
      selected = null;
      comparison = '';
      paint('#counter-title');
      break;
    case 'apply-stamp':
      applyStamp();
      break;
    case 'undo-stamp':
      stamped = null;
      paint('[data-stamp-target]');
      break;
    case 'submit-verdict': {
      if (!shift || !stamped) return;
      if (isRanked()) {
        const candidate = currentCase();
        if (candidate) sendRankedMove({
          action: 'decision', candidate: candidate.id, verdict: stamped, reason, questioned: shift.questioned,
        });
        return;
      }
      const decision = recordDecision(shift, queue, stamped, reason, Date.now());
      if (shift.end) {
        afterFinish(shift);
      } else if (decision) {
        extendQueue(shift, queue);
        last = decision;
        clearInspection();
        store();
        paint('#conteudo');
        window.scrollTo(0, 0);
      }
      break;
    }
    case 'close-shift':
      if (isRanked()) {
        if (shift && !shift.end && window.confirm('Encerrar a partida ranqueada agora? O ranking registrará os acertos. A classificação do dia exige completar o tempo.')) {
          sendRankedMove({ action: 'close' });
        }
        return;
      }
      if (!shift || shift.end || !window.confirm(shift.continuous ? 'Encerrar o turno agora?' : 'Encerrar o turno agora? A fila pendente entrará no relatório.')) return;
      finishShift(shift, 'closed', queue.length);
      afterFinish(shift);
      break;
    case 'next':
      if (!shift?.end) return;
      if (isRanked()) {
        if (rankedSession?.canContinue) prepare('infinite', shift.index + 1, nextCareer(shift), shift.seed);
        return;
      }
      if (shift.mode === 'infinite') {
        if (shift.end === 'suspended' || shift.index >= 9999) prepare('infinite', 0, initialCareer());
        else prepare('infinite', shift.index + 1, nextCareer(shift), shift.seed);
      } else if (approvedShift(shift, queue.length)) {
        if (missions[shift.index + 1]) prepare('campaign', shift.index + 1, save.career);
        else navigate('levels');
      } else prepare('campaign', shift.index, save.career);
      break;
  }
}

app.addEventListener('click', event => {
  const control = (event.target as HTMLElement).closest<HTMLButtonElement>('button');
  if (!control || control.disabled || rankingBusy) return;
  const { action, open, stamp, evidence, reference: destination, return: paper } = control.dataset;
  if (action) perform(action);
  else if (open) openPaper(open as DocumentKind);
  else if (paper) returnPaper(paper as DocumentKind);
  else if (stamp) arm(stamp as Verdict);
  else if (evidence) chooseEvidence(control);
  else if (destination) {
    reference = destination as Reference;
    paint();
  }
});

app.addEventListener('submit', event => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement) || form.id !== 'ranking-form') return;
  event.preventDefault();
  if (rankingBusy || !rankingOnline) return;
  rankingNickname = String(new FormData(form).get('nickname') ?? '').trim();
  if (rankedToken && !window.confirm('Começar uma nova partida ranqueada vai substituir a partida que pode ser retomada neste navegador. Continuar?')) return;
  void rankingTask(async () => updateRankedSession(
    await rankingRequest<RankedSessionResponse>({ action: 'create', nickname: rankingNickname })));
});

app.addEventListener('change', event => {
  const control = event.target as HTMLSelectElement;
  if (control.id === 'note-case') {
    noteCaseId = control.value;
    paint();
  }
  if (control.id === 'reason') reason = Object.hasOwn(reasons, control.value) ? control.value as Reason : '';
});

app.addEventListener('input', event => {
  const input = event.target as HTMLTextAreaElement;
  if (input.id === 'ranked-nickname') rankingNickname = input.value;
  const id = input.dataset.noteCase;
  if (input.id === 'note' && save.shift && id) {
    save.shift.notes[id] = input.value.slice(0, 800);
    store();
  }
});

function dropTarget(event: DragEvent) {
  const node = event.target as HTMLElement;
  if (drag?.kind === 'stamp' && !stamped) return node.closest<HTMLElement>('[data-stamp-target]');
  if (drag?.kind === 'paper') return node.closest<HTMLElement>('[data-slot], [data-tray]');
  return null;
}

app.addEventListener('dragstart', event => {
  const control = (event.target as HTMLElement).closest<HTMLElement>('[data-drag-doc], [data-stamp]');
  if (rankingBusy || !control || !event.dataTransfer || (control instanceof HTMLButtonElement && control.disabled)) return;
  const { dragDoc, stamp } = control.dataset;
  if (!dragDoc && !stamp) return;
  drag = dragDoc ? { kind: 'paper', paper: dragDoc as DocumentKind } : { kind: 'stamp', stamp: stamp as Verdict };
  event.dataTransfer.setData('text/plain', drag.kind === 'paper' ? drag.paper : drag.stamp);
  event.dataTransfer.effectAllowed = 'move';
  app.classList.toggle('carrying-stamp', drag.kind === 'stamp');
});

app.addEventListener('dragover', event => {
  const target = dropTarget(event);
  if (!target) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  app.querySelector('.drop-ready:not(:hover)')?.classList.remove('drop-ready');
  target.classList.add('drop-ready');
});

function clearDrag() {
  drag = null;
  app.classList.remove('carrying-stamp');
  app.querySelectorAll('.drop-ready').forEach(node => node.classList.remove('drop-ready'));
}

app.addEventListener('dragend', clearDrag);
app.addEventListener('drop', event => {
  const target = dropTarget(event);
  const item = drag;
  clearDrag();
  if (rankingBusy || !target || !item) return;
  event.preventDefault();
  if (item.kind === 'paper') {
    if (target.hasAttribute('data-tray')) returnPaper(item.paper);
    else openPaper(item.paper, Number(target.dataset.slot) as Slot);
  } else {
    armed = item.stamp;
    if (armed === 'allow') reason = '';
    if (armed === 'deny' && !reason) {
      paint('#reason');
      return;
    }
    applyStamp();
  }
});

paint();
window.setInterval(checkTime, 250);
