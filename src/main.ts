import './style.css';
import { AudioController, sceneForScreen } from './audio.ts';
import { mountFeedback } from './feedback.ts';
import { mountFeedbackInbox } from './feedback-inbox.ts';
import { animateDeskArrival, animateDeskDeparture, canAnimateDesk } from './desk-motion.ts';
import { mountTraining } from './training.ts';
import { infiniteGeneration, missions, reasons, type Case, type DocumentKind, type Reason } from './cases.ts';
import { approvedShift, availablePapers, compareFields, createShift, extendQueue, finishShift, initialCareer, nextCareer,
  queueForShift, readSave, recordDecision, rulesForShift, writeSave, type Career, type Decision, type Mode, type Shift, type Slot, type Verdict } from './game.ts';
import { audioMenu, briefing, desk, escape, home, levels, pauseMenu, rankingAvatarCount, rankingAvatarDescription, speakerIcon,
  rankingAvatarOptions, rankingPortrait, rankingView, report, timeLabel, type Evidence, type Reference, type Screen } from './view.ts';

import { avatarLabels, avatarOptions, defaultRankingAvatar, parseRankingAvatar, randomRankingAvatar, type RankingAvatar } from './ranking-avatar.ts';
import { readRankedDraft, rankedDraftKey, rankedTokenKey, rankingAvailable, rankingRequest, RankingRequestError,
  type Leaderboard, type RankedDraft, type RankedSessionResponse } from './ranking.ts';
import { canAdvanceRankedDay, nextRankedDay, rankedShiftDuration, replayRankedDays, scoreRankedDay } from './ranked-batch.ts';
import type { RankedRun, RankedSession, RankingEntry, RankingMode, RankingMove } from './ranking-types.ts';

const app = document.querySelector<HTMLDivElement>('#app')!;
const confirmation = document.querySelector<HTMLDialogElement>('#game-confirmation')!;
const confirmationTitle = document.querySelector('#confirmation-title')!;
const confirmationMessage = document.querySelector('#confirmation-message')!;
const confirmationAccept = document.querySelector<HTMLButtonElement>('#confirmation-accept')!;
let confirmAction: (() => void) | null = null;
let unmountTraining: (() => void) | undefined;
let pauseMenuOpen = false;

function askConfirmation(title: string, message: string, label: string, action: () => void) {
  if (confirmation.open) return;
  confirmationTitle.textContent = title;
  confirmationMessage.textContent = message;
  confirmationAccept.textContent = label;
  confirmAction = action;
  confirmation.showModal();
}

function dismissConfirmation() {
  confirmAction = null;
  if (confirmation.open) confirmation.close();
}

confirmation.addEventListener('cancel', event => {
  event.preventDefault();
  dismissConfirmation();
});

confirmation.addEventListener('submit', event => {
  event.preventDefault();
  const action = (event as SubmitEvent).submitter === confirmationAccept ? confirmAction : null;
  dismissConfirmation();
  action?.();
});

function browserStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

const storage = browserStorage();
const audio = new AudioController(storage);
const localSave = readSave(storage);
let save = localSave;
let screen: Screen = new URLSearchParams(location.search).get('pagina') === 'feedback' ? 'feedback' : 'home';
let queue: Case[] = save.shift ? queueForShift(save.shift) : [];
let pending: { mode: Mode; index: number; career: Career; seed: number } | null = null;
let reference: Reference = 'rules';
let noteCaseId: string | null = null;
let selected: Evidence | null = null;
let comparison = '';
let armed: Verdict | null = save.shift?.inspection?.armed ?? null;
let stamped: Verdict | null = save.shift?.inspection?.stamped ?? null;
let reason: Reason | '' = save.shift?.inspection?.reason ?? '';
let last: Decision | null = save.shift?.decisions.at(-1) ?? null;
let draggedPaper: DocumentKind | null = null;
let stampDrag: { pointer: number; verdict: Verdict; x: number; y: number; preview: HTMLElement | null } | null = null;
let storageAvailable = !!storage;
let rankedSession: RankedSession | null = null;
let rankingMode: RankingMode = 'infinite';
let rankedToken = '';
const rankingProgress = new Map<RankingMode, { token: string; draft: RankedDraft | null }>();
try {
  if (rankingAvailable) rankedToken = storage?.getItem(rankedTokenKey(rankingMode)) ?? '';
} catch {
  storageAvailable = false;
}
let rankedClockOffset = 0;
let rankedDraft: RankedDraft | null = null;
let rankedLocalRun: RankedRun | null = null;
let rankingBusy = false;
let rankingMessage = '';
let rankingEntries: RankingEntry[] | null = null;
let rankingOnline = false;
let rankingNickname = '';
let rankingAvatar = { ...defaultRankingAvatar };
let rankingCategory: keyof RankingAvatar = 'head';
let rankingSearch = '';
let rankingProfileDirty = false;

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
  clearInspection();
  restoreInspection(save.shift);
}

function restoreInspection(shift: Shift | null) {
  if (!shift?.inspection) return;
  ({ armed, stamped, reason } = shift.inspection);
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

function openRanking(mode = rankingMode) {
  stopRankedView();
  if (mode !== rankingMode) {
    rankingProgress.set(rankingMode, { token: rankedToken, draft: rankedDraft });
    rankingMode = mode;
    const saved = rankingProgress.get(mode);
    rankedToken = saved?.token ?? '';
    try {
      if (!saved) rankedToken = storage?.getItem(rankedTokenKey(mode)) ?? '';
    } catch {
      storageAvailable = false;
    }
    rankedDraft = saved?.draft ?? null;
    rankedLocalRun = null;
    rankedSession = null;
    rankingEntries = null;
    rankingOnline = false;
    rankingProfileDirty = false;
    rankingMessage = '';
  }
  navigate('ranking');
  refreshRanking();
}

async function loadLeaderboard() {
  const { entries } = await rankingRequest<Leaderboard>(rankingMode, undefined, rankedToken);
  rankingEntries = entries;
  rankingOnline = true;
}

function refreshRanking() {
  void rankingTask(async () => {
    let sessionError: unknown;
    if (rankedToken) {
      try {
        rememberRankedSession(await rankingRequest<RankedSessionResponse>(rankingMode, { action: 'sync' }, rankedToken));
      } catch (error) {
        if (error instanceof RankingRequestError && (error.status === 401 || error.status === 404)) {
          rankedSession = null;
          rankedToken = '';
          try {
            storage?.removeItem(rankedTokenKey(rankingMode));
          } catch {
            storageAvailable = false;
          }
        } else {
          sessionError = error;
        }
      }
    }
    await loadLeaderboard();
    if (sessionError) throw sessionError;
  });
}

function rememberRankedSession(session: RankedSessionResponse) {
  if (session.token) {
    clearRankedDraft();
    rankedToken = session.token;
    rankingProfileDirty = false;
    try {
      storage?.setItem(rankedTokenKey(rankingMode), rankedToken);
    } catch {
      storageAvailable = false;
    }
  }
  rankedSession = session;
  if (!rankingProfileDirty) {
    rankingNickname = session.run.nickname;
    rankingAvatar = parseRankingAvatar(session.run.avatar) ?? { ...defaultRankingAvatar };
  }
}

function updateRankedSession(session: RankedSessionResponse) {
  const previous = isRanked() ? save.shift : null;
  rememberRankedSession(session);
  rankedClockOffset = session.serverNow - performance.now();
  if (session.run.buffered && session.run.shift && !session.run.shift.end) {
    restoreRankedDraft(session.run, session.run.shift);
  } else if (session.run.buffered && session.run.shift?.end) {
    clearRankedDraft();
  }
  const shift = rankedLocalRun?.shift ?? session.run.shift;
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
  const pausedDesk = rankedDraft?.pausedDesk;
  if (!shift.end && pausedDesk?.handled === shift.decisions.length) {
    const { slots, questioned, notes, inspection } = pausedDesk;
    Object.assign(shift, { slots, questioned, notes, inspection });
    restoreInspection(shift);
  }
  queue = queueForShift(shift);
  last = shift.decisions.at(-1) ?? null;
  pending = null;
  if (!shift.end && screen === 'desk') paint();
  else navigate(shift.end ? 'report' : 'desk');
}

function sendRankedMove(move: RankingMove) {
  const { revision } = rankedSession!;
  void rankingTask(async () => {
    const command = move.action === 'sync' ? move : { ...move, revision };
    updateRankedSession(await rankingRequest<RankedSessionResponse>(rankingMode, command, rankedToken));
  });
}

const rankedNow = () => Math.floor(performance.now() + rankedClockOffset);

function clearRankedDraft() {
  rankedLocalRun = null;
  rankedDraft = null;
  try {
    storage?.removeItem(rankedDraftKey(rankingMode));
  } catch {
    storageAvailable = false;
  }
}

function persistRankedDraft() {
  try {
    storage?.setItem(rankedDraftKey(rankingMode), JSON.stringify(rankedDraft));
  } catch {
    storageAvailable = false;
  }
}

function restoreRankedDraft(run: RankedRun, shift: Shift) {
  const { deadline } = shift;
  const previous = rankedDraft?.token === rankedToken && rankedDraft.deadline === deadline
    ? rankedDraft : readRankedDraft(storage, rankingMode, rankedToken, deadline);
  const replayed = previous && replayRankedDays(run, previous.days, rankedNow());
  if (previous && !replayed) throw new Error('O progresso local ficou pendente. Sincronize e tente retomar a partida.');
  rankedDraft = previous ?? {
    token: rankedToken, deadline, days: [{ startedAt: deadline - rankedShiftDuration(shift), decisions: [], endedBy: null }],
    finalized: false,
  };
  rankedLocalRun = replayed || { ...run, shift: structuredClone(run.shift) };
}

function beginLocalRankedDay(shift: Shift) {
  const now = Math.max(rankedNow(), shift.deadline);
  const next = nextRankedDay(shift, now);
  delete rankedDraft!.pausedDesk;
  rankedDraft!.days.push({ startedAt: now, decisions: [], endedBy: null });
  rankedLocalRun = { ...rankedLocalRun!, shift: next };
  save.shift = next;
  queue = queueForShift(next);
  pending = null;
  last = null;
  clearInspection();
  persistRankedDraft();
  navigate('desk');
}

function finishLocalRankedDay(shift: Shift, endedBy: 'time' | 'closed' | 'suspended', closedAt?: number) {
  const day = rankedDraft!.days.at(-1)!;
  day.endedBy = endedBy;
  if (endedBy === 'closed') day.closedAt = Math.min(closedAt ?? rankedNow(), shift.deadline - 1);
  rankedLocalRun = scoreRankedDay(rankedLocalRun!, shift);
  rankedDraft!.finalized = !canAdvanceRankedDay(shift);
  persistRankedDraft();
  navigate('report');
}

function afterFinish(shift: Shift) {
  if (shift.mode === 'campaign' && shift.index === save.career.next && approvedShift(shift, queue.length)) {
    save.career = nextCareer(shift);
  }
  store();
  if (screen === 'desk') navigate('report');
  else if (screen === 'home' || screen === 'levels') paint();
}

function checkTime() {
  if (isRanked() && rankedDraft?.finalized && screen === 'report' && !rankingBusy && !rankingMessage) {
    sendRankedMove({ action: 'finish-batch', days: rankedDraft.days });
    return;
  }
  const shift = save.shift;
  if (!shift || shift.end) return;
  const now = isRanked() ? rankedNow() : Date.now();
  const seconds = Math.max(0, Math.ceil((shift.deadline - (shift.pausedAt ?? now)) / 1000));
  if (seconds <= 0 && isRanked()) {
    if (rankedDraft) {
      finishShift(shift, 'time', queue.length);
      finishLocalRankedDay(shift, 'time');
      return;
    }
    if (!rankingBusy && !rankingMessage) sendRankedMove({ action: 'sync' });
  } else if (seconds <= 0) {
    finishShift(shift, 'time', queue.length);
    afterFinish(shift);
    return;
  }
  const clock = app.querySelector('#clock');
  if (clock) {
    clock.textContent = timeLabel(seconds);
    clock.classList.toggle('urgent', seconds <= 60 && shift.pausedAt === undefined);
    clock.classList.toggle('clock-paused', shift.pausedAt !== undefined);
    clock.setAttribute('aria-label', shift.pausedAt === undefined ? 'Tempo restante' : 'Tempo restante, turno pausado');
  }
}

function paint(focus?: string) {
  audio.setScene(sceneForScreen(screen, pauseMenuOpen));
  if (screen === 'training') {
    if (!app.querySelector('.audio-menu')) app.insertAdjacentHTML('beforeend', audioMenu(audio.preferences));
    return;
  }
  if (screen === 'feedback') {
    if (!app.querySelector('.feedback-page')) mountFeedback(app);
    if (!app.querySelector('.audio-menu')) app.insertAdjacentHTML('beforeend', audioMenu(audio.preferences));
    return;
  }
  if (stampDrag?.preview) clearStampDrag();
  const active = document.activeElement as HTMLElement | null;
  const dataset = active && app.contains(active) ? Object.entries(active.dataset).find(([key]) =>
    ['action', 'evidence', 'reference', 'stamp', 'open', 'return', 'avatarCategory', 'avatarPiece'].includes(key)) : undefined;
  const focusSelector = dataset && dataset[1] !== undefined
    ? `[data-${dataset[0].replace(/[A-Z]/g, letter => '-' + letter.toLowerCase())}="${CSS.escape(dataset[1])}"]`
    : active?.id && app.contains(active) ? `#${CSS.escape(active.id)}` : undefined;
  const avatarScroll = app.querySelector('.avatar-scroll')?.scrollTop;
  const { shift, career } = save;
  const pauseMenuVisible = screen === 'desk' && !!shift && !shift.end &&
    (pauseMenuOpen || shift.pausedAt !== undefined);
  const candidate = currentCase();
  let content = '';
  if (screen === 'home') content = home(shift, rankingAvailable, audio.preferences);
  if (screen === 'ranking') content = rankingView({
    mode: rankingMode, canResumeTrial: !!rankedSession && !rankedSession.run.shift?.end,
    entries: rankingEntries, hasSession: !!rankedToken, online: rankingOnline, profileLoaded: !!rankedSession,
    nickname: rankingNickname, avatar: rankingAvatar, category: rankingCategory, query: rankingSearch,
    busy: rankingBusy, message: rankingMessage,
  });
  if (screen === 'levels') content = levels(career, shift);
  if (screen === 'briefing' && pending) content = briefing(pending.mode, pending.index, pending.career, pending.seed,
    isRanked() ? rankingMode : undefined);
  if (screen === 'desk' && shift && candidate) content = desk({
    shift, candidate, total: queue.length, reference, noteCases: queue.slice(0, shift.decisions.length + 1), noteCaseId, selected, comparison, armed, stamped, reason, last,
  });
  if (pauseMenuVisible && shift) {
    const pauseMessage = rankingMessage || (shift.pausedAt !== undefined && !storageAvailable
      ? 'Turno pausado. O navegador bloqueou o salvamento. Mantenha esta aba aberta para preservar o progresso.' : '');
    content += pauseMenu(isRanked(), shift.pausedAt !== undefined, rankingBusy, pauseMessage, audio.preferences);
  }
  if (screen === 'report' && shift) content = report(shift, queue.length, isRanked() && rankedSession
    ? { ...(rankedLocalRun ?? rankedSession.run),
      canContinue: rankedDraft ? !rankedDraft.finalized && canAdvanceRankedDay(shift) : rankedSession.canContinue,
      local: !!rankedDraft, pending: rankedDraft?.finalized } : undefined);
  if (isRanked() && (rankingBusy || rankingMessage)) {
    const retry = rankingMessage ? `<button class="secondary" data-action="sync-ranked">${rankedDraft?.finalized
      ? 'Tentar enviar de novo' : 'Sincronizar'}</button>` : '';
    content = content.replace('</main>', `<p class="ranking-notice" role="status">${escape(rankingMessage || 'Conectando ao ranking…')} ${retry}</p></main>`);
  }
  const floatingAudioMenu = screen === 'home' || screen === 'desk' ? '' : audioMenu(audio.preferences);
  app.innerHTML = content + floatingAudioMenu +
    (storageAvailable ? '' : '<p class="storage-notice" role="status">O navegador está bloqueando o salvamento deste turno.</p>');
  const menu = app.querySelector<HTMLDialogElement>('#pause-menu');
  if (menu) {
    menu.addEventListener('cancel', event => {
      event.preventDefault();
      if (!confirmation.open && !rankingBusy) unpause();
    });
    menu.showModal();
  }
  const avatarViewport = app.querySelector('.avatar-scroll');
  if (avatarViewport && avatarScroll !== undefined) avatarViewport.scrollTop = avatarScroll;
  const target = focus ?? focusSelector;
  if (target) app.querySelector<HTMLElement>(target)?.focus({ preventScroll: true });
  if (rankingBusy) app.querySelector('#conteudo')?.setAttribute('aria-busy', 'true');
  checkTime();
}

function navigate(next: Screen) {
  const previous = screen;
  unmountTraining?.();
  unmountTraining = undefined;
  dismissConfirmation();
  clearStampDrag();
  pauseMenuOpen = false;
  screen = next;
  audio.setScene(sceneForScreen(screen));
  if (next === 'desk' && previous !== 'desk') audio.play('game-start');
  if (next === 'report' && previous !== 'report' && save.shift) {
    const shift = save.shift;
    const successful = shift.end !== 'suspended' &&
      (shift.speedTrial || shift.mode === 'infinite' || approvedShift(shift, queue.length));
    audio.play(successful ? 'report-win' : 'report-loss');
  }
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

function showReasons() {
  const dialog = app.querySelector<HTMLDialogElement>('#reason-dialog');
  if (!dialog || dialog.open) return;
  dialog.showModal();
  const options = dialog.querySelectorAll<HTMLButtonElement>('[data-reason]');
  (Array.from(options).find(option => option.dataset.reason === reason) ?? options[0])?.focus();
}

function arm(verdict: Verdict) {
  if (stamped || !save.shift || save.shift.end) return;
  armed = verdict;
  if (verdict === 'allow') reason = '';
  if (!save.shift.slots.includes('passport')) openPaper('passport', 0);
  else paint(verdict === 'deny' ? '[data-stamp="deny"]' : '[data-stamp-target]');
  if (verdict === 'deny') showReasons();
  else app.querySelector<HTMLElement>('[data-stamp-target]')?.focus({ preventScroll: true });
}

function applyStamp(verdict: Verdict) {
  if (stamped || !save.shift || save.shift.end || !save.shift.slots.includes('passport')) return;
  if (verdict === 'deny' && !reason) {
    arm(verdict);
    return;
  }
  audio.play(verdict === 'allow' ? 'stamp-allow' : 'stamp-deny');
  armed = stamped = verdict;
  if (verdict === 'allow') reason = '';
  paint('[data-action="submit-verdict"]');
}

async function advanceDesk(decision: Decision, shift: Shift) {
  audio.play(decision.correct ? 'decision-correct' : 'decision-error');
  extendQueue(shift, queue);
  delete shift.inspection;
  if (rankedDraft && isRanked()) delete rankedDraft.pausedDesk;
  last = decision;
  clearInspection();
  if (isRanked()) persistRankedDraft();
  else store();

  const outgoing = app.querySelector<HTMLElement>('.inspection-workspace');
  const animate = outgoing && canAnimateDesk(outgoing);
  if (animate) {
    clearPaperDrag();
    clearStampDrag();
    outgoing.inert = true;
    await animateDeskDeparture(outgoing);
    if (!outgoing.isConnected) return;
  }

  paint('#conteudo');
  window.scrollTo(0, 0);
  if (animate) animateDeskArrival(app);
  audio.play('traveler-arrival', 0.94 + (shift.decisions.length % 4) * 0.04);
}

function changeRankedPause(action: 'pause' | 'resume') {
  const day = rankedDraft?.days.at(-1);
  if (!day || !rankedSession) return;
  sendRankedMove(action === 'pause' ? { action: 'pause', startedAt: day.startedAt }
    : { action: 'resume', startedAt: day.startedAt });
}

function pause() {
  const shift = save.shift;
  if (screen !== 'desk' || !shift || shift.end || rankingBusy
      || app.querySelector<HTMLElement>('.inspection-workspace')?.inert) return;
  if (shift.pausedAt !== undefined) return;
  clearPaperDrag();
  clearStampDrag();
  pauseMenuOpen = true;
  shift.inspection = { armed, stamped, reason };
  if (isRanked()) {
    if (rankedDraft) {
      const { slots, questioned, notes, inspection } = shift;
      rankedDraft.pausedDesk = { handled: shift.decisions.length, slots, questioned, notes, inspection };
      persistRankedDraft();
    }
    changeRankedPause('pause');
    return;
  }
  const now = Date.now();
  if (now >= shift.deadline) {
    checkTime();
    return;
  }
  shift.pausedAt = now;
  store();
  paint();
}

function unpause() {
  const shift = save.shift;
  if (!shift || shift.end || rankingBusy) return;
  pauseMenuOpen = false;
  if (shift.pausedAt !== undefined && isRanked()) {
    changeRankedPause('resume');
    return;
  }
  if (shift.pausedAt !== undefined) {
    shift.deadline = Date.now() + (shift.deadline - shift.pausedAt);
    delete shift.pausedAt;
    delete shift.inspection;
    store();
  }
  paint('[data-action="pause"]');
}

function restartShift(shift: Shift) {
  if (isRanked()) {
    askConfirmation('Começar nova partida?', 'A nova partida substituirá a atual. O progresso ainda não publicado será descartado.', 'Nova partida', () => {
      const { nickname, avatar } = rankedSession!.run;
      void rankingTask(async () => updateRankedSession(await rankingRequest<RankedSessionResponse>(rankingMode, {
        action: 'create', nickname, ...(avatar ? { avatar } : {}),
      })));
    });
    return;
  }
  askConfirmation('Reiniciar turno?', 'Você voltará ao primeiro viajante deste turno. As decisões e anotações do turno serão descartadas.', 'Reiniciar turno', () => {
    const credits = shift.credits - shift.decisions.reduce((total, decision) => total + decision.credits, 0);
    const trust = shift.trust - shift.decisions.reduce((total, decision) => total + decision.trust, 0);
    const seconds = shift.mode === 'campaign' ? missions[shift.index].seconds : infiniteGeneration.seconds;
    const fresh = createShift(shift.mode, shift.index, shift.seed, seconds, { next: shift.index, credits, trust }, Date.now());
    save.shift = {
      ...fresh, expandedRoster: shift.expandedRoster, randomNames: shift.randomNames, continuous: shift.continuous,
      speciesVariants: shift.speciesVariants, rosterVersion: shift.rosterVersion,
    };
    queue = queueForShift(save.shift);
    last = null;
    clearInspection();
    store();
    navigate('desk');
  });
}

function perform(action: string) {
  const shift = save.shift;
  if (action.startsWith('mission-')) {
    const index = Number(action.slice(8));
    if (index === save.career.next && missions[index]) prepare('campaign', index, save.career);
    return;
  }
  switch (action) {
    case 'pause':
      pause();
      break;
    case 'unpause':
      unpause();
      break;
    case 'restart-shift':
      if (shift && !shift.end) restartShift(shift);
      break;
    case 'save-exit':
      if (shift?.pausedAt === undefined) return;
      if (isRanked()) openRanking(rankingMode);
      else perform('home');
      break;
    case 'home':
      stopRankedView();
      rankingMessage = '';
      navigate('home');
      break;
    case 'ranking':
      openRanking();
      break;
    case 'ranking-infinite':
      openRanking('infinite');
      break;
    case 'ranking-speed':
      openRanking('speed');
      break;
    case 'refresh-ranking':
      refreshRanking();
      break;
    case 'shuffle-avatar':
      applyRankingAvatar(randomRankingAvatar(rankingAvatar));
      break;
    case 'resume-ranked':
      if (rankedToken) {
        void rankingTask(async () => {
          const session = await rankingRequest<RankedSessionResponse>(rankingMode, { action: 'sync' }, rankedToken);
          updateRankedSession(session.run.shift && !session.run.shift.end && !session.run.buffered
            ? await rankingRequest<RankedSessionResponse>(rankingMode, { action: 'start-batch', revision: session.revision }, rankedToken)
            : session);
        });
      }
      break;
    case 'sync-ranked':
      sendRankedMove({ action: 'sync' });
      break;
    case 'levels':
      navigate('levels');
      break;
    case 'training': {
      const origin = screen;
      navigate('training');
      unmountTraining = mountTraining(app, completed => {
        if (origin === 'desk') navigate(save.shift?.end ? 'report' : 'desk');
        else navigate(completed || origin === 'levels' ? 'levels' : 'home');
      }, origin === 'desk' ? 'Voltar ao turno' : 'Ver campanha', origin === 'desk' && shift?.pausedAt === undefined, audio);
      app.insertAdjacentHTML('beforeend', audioMenu(audio.preferences));
      break;
    }
    case 'infinite':
      if (shift?.mode !== 'infinite') prepare('infinite', 0, initialCareer());
      else if (shift.end) perform('next');
      else navigate('desk');
      break;
    case 'resume':
      if (shift) navigate(shift.end ? 'report' : 'desk');
      break;
    case 'restart-campaign':
      askConfirmation('Recomeçar campanha?', 'Você voltará ao primeiro turno com o caixa e a confiança iniciais.', 'Recomeçar', () => {
        save.career = initialCareer();
        if (shift?.mode === 'campaign') save.shift = null;
        store();
        navigate('levels');
      });
      break;
    case 'begin': {
      const setup = pending;
      if (!setup) return;
      if (isRanked()) {
        if (shift && rankedDraft && !rankedDraft.finalized && canAdvanceRankedDay(shift)) beginLocalRankedDay(shift);
        else if (!rankedDraft) sendRankedMove({ action: 'start-batch' });
        return;
      }
      const begin = () => {
        save.shift = createShift(setup.mode, setup.index, setup.seed,
          setup.mode === 'campaign' ? missions[setup.index].seconds : infiniteGeneration.seconds, setup.career, Date.now());
        queue = queueForShift(save.shift);
        pending = null;
        last = null;
        clearInspection();
        store();
        navigate('desk');
      };
      if (shift && !shift.end) {
        askConfirmation('Começar outro turno?', 'O novo turno substituirá o turno em andamento.', 'Começar turno', begin);
      } else begin();
      break;
    }
    case 'question':
      if (!shift || shift.end || stamped) return;
      audio.play('paper-request');
      shift.questioned = true;
      store();
      paint();
      break;
    case 'clear-evidence':
      selected = null;
      comparison = '';
      paint('#counter-title');
      break;
    case 'choose-reason':
      if (armed === 'deny' && !stamped) showReasons();
      break;
    case 'undo-stamp':
      stamped = null;
      paint('[data-stamp-target]');
      break;
    case 'submit-verdict': {
      if (!shift || !stamped) return;
      if (isRanked()) {
        const candidate = currentCase();
        if (!candidate || !rankedDraft) return;
        const at = rankedNow();
        const input = { candidate: candidate.id, verdict: stamped, reason, questioned: shift.questioned, at };
        const decision = recordDecision(shift, queue, input.verdict, input.reason, at);
        if (decision) rankedDraft.days.at(-1)!.decisions.push(input);
        if (shift.end) finishLocalRankedDay(shift, decision ? 'suspended' : 'time');
        else if (decision) void advanceDesk(decision, shift);
        return;
      }
      const decision = recordDecision(shift, queue, stamped, reason, Date.now());
      if (shift.end) {
        afterFinish(shift);
      } else if (decision) void advanceDesk(decision, shift);
      break;
    }
    case 'close-shift':
      if (!shift || shift.end) return;
      if (isRanked()) {
        const message = shift.speedTrial ? 'O desafio só pontua após os três minutos. Encerrar agora descarta a pontuação desta tentativa.'
          : 'Os acertos serão enviados ao ranking. Para classificar o dia atual, é preciso completar o tempo.';
        askConfirmation('Encerrar partida ranqueada?', message, 'Encerrar partida', () => {
          if (!rankedDraft) return;
          const at = shift.pausedAt ?? rankedNow();
          const end = at >= shift.deadline ? 'time' : 'closed';
          finishShift(shift, end, queue.length);
          finishLocalRankedDay(shift, end, at);
          if (end === 'time' && !rankedDraft.finalized) perform('end-ranked');
        });
        return;
      }
      askConfirmation('Encerrar turno?', shift.continuous
        ? 'O atendimento termina e você verá o relatório do dia.'
        : 'A fila pendente entrará no relatório do turno.', 'Encerrar turno', () => {
        finishShift(shift, 'closed', queue.length);
        afterFinish(shift);
      });
      break;
    case 'end-ranked':
      if (shift?.end && rankedDraft && !rankedDraft.finalized) {
        rankedDraft.finalized = true;
        persistRankedDraft();
        paint();
      }
      break;
    case 'next':
      if (!shift?.end) return;
      if (isRanked()) {
        if (rankedDraft ? !rankedDraft.finalized && canAdvanceRankedDay(shift) : rankedSession?.canContinue) {
          prepare('infinite', shift.index + 1, nextCareer(shift), shift.seed);
        }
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

function applyRankingAvatar(avatar: RankingAvatar) {
  rankingAvatar = avatar;
  rankingProfileDirty = true;
  app.querySelector('#ranked-preview')!.innerHTML = rankingPortrait(avatar);
  app.querySelector('#ranked-parts')!.innerHTML = rankingAvatarDescription(avatar);
  for (const button of app.querySelectorAll<HTMLButtonElement>('[data-avatar-piece]')) {
    button.setAttribute('aria-pressed', String(button.dataset.avatarPiece === avatar[rankingCategory]));
  }
}

function refreshAvatarOptions() {
  app.querySelector('#ranked-options')!.innerHTML = rankingAvatarOptions(rankingAvatar, rankingCategory, rankingSearch);
  app.querySelector('#ranked-options-count')!.textContent = rankingAvatarCount(rankingCategory, rankingSearch);
  app.querySelector('.avatar-scroll')!.scrollTop = 0;
}

function selectAvatarCategory(category: keyof RankingAvatar) {
  rankingCategory = category;
  rankingSearch = '';
  const search = app.querySelector<HTMLInputElement>('#ranked-search')!;
  const categoryLabel = avatarLabels[category].toLowerCase();
  search.value = '';
  search.placeholder = 'Buscar ' + categoryLabel;
  search.setAttribute('aria-label', search.placeholder);
  app.querySelector('#ranked-options')!.setAttribute('aria-label', 'Opções de ' + categoryLabel);
  for (const button of app.querySelectorAll<HTMLButtonElement>('[data-avatar-category]')) {
    button.setAttribute('aria-pressed', String(button.dataset.avatarCategory === category));
  }
  refreshAvatarOptions();
}

app.addEventListener('click', event => {
  const control = (event.target as HTMLElement).closest<HTMLButtonElement>('button');
  if (!control || control.disabled || rankingBusy) return;
  if (event.isTrusted) void audio.unlock();
  if (event.isTrusted && !['submit-verdict', 'apply-stamp', 'question', 'begin', 'resume'].includes(control.dataset.action ?? '')) {
    audio.play(control.matches('[data-open], [data-return]') ? 'paper' : 'ui-click');
  }
  const { action, audioToggle, avatarCategory, avatarPiece, open, stamp, reason: choice, evidence, reference: destination, return: paper } = control.dataset;
  if (action === 'apply-stamp') {
    if (event.detail === 0 && armed) applyStamp(armed);
  } else if (audioToggle === 'musicEnabled' || audioToggle === 'sfxEnabled') {
    const settings = audio.preferences;
    if (settings.muted) audio.update({ muted: false, [audioToggle]: true });
    else audio.update({ [audioToggle]: !settings[audioToggle] });
    const muted = audio.preferences.muted || !audio.preferences[audioToggle];
    control.classList.toggle('is-muted', muted);
    control.setAttribute('aria-pressed', String(muted));
    const label = `${muted ? 'Ativar' : 'Silenciar'} ${audioToggle === 'musicEnabled' ? 'música' : 'efeitos sonoros'}`;
    control.setAttribute('aria-label', label);
    control.title = label;
    control.innerHTML = speakerIcon(muted);
  } else if (action) perform(action);
  else if (avatarCategory && Object.hasOwn(avatarLabels, avatarCategory)) selectAvatarCategory(avatarCategory as keyof RankingAvatar);
  else if (avatarPiece !== undefined && avatarOptions[rankingCategory].some(({ id }) => id === avatarPiece)) {
    applyRankingAvatar({ ...rankingAvatar, [rankingCategory]: avatarPiece });
  }
  else if (open) openPaper(open as DocumentKind);
  else if (paper) returnPaper(paper as DocumentKind);
  else if (stamp) arm(stamp as Verdict);
  else if (choice && Object.hasOwn(reasons, choice) && armed === 'deny' && !stamped) {
    reason = choice as Reason;
    app.querySelector<HTMLDialogElement>('#reason-dialog')?.close();
    paint('[data-stamp-target]');
  }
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
  const profile = { nickname: rankingNickname, avatar: rankingAvatar };
  const newRun = !rankedToken || (event.submitter as HTMLButtonElement | null)?.value === 'new';
  if (newRun) {
    const createRun = () => void rankingTask(async () => updateRankedSession(
      await rankingRequest<RankedSessionResponse>(rankingMode, { action: 'create', ...profile })));
    if (rankedToken && (rankingMode === 'infinite' || (rankedSession?.run.shift && !rankedSession.run.shift.end))) {
      askConfirmation('Começar nova partida?', 'A nova partida substituirá a partida salva neste navegador. O progresso pendente de envio ao ranking será perdido.', 'Começar partida', createRun);
    } else createRun();
    return;
  }
  if (!rankedSession) return;
  const { revision } = rankedSession;
  void rankingTask(async () => {
    const session = await rankingRequest<RankedSessionResponse>(rankingMode, { action: 'profile', revision, ...profile }, rankedToken);
    rankingProfileDirty = false;
    rememberRankedSession(session);
    try {
      await loadLeaderboard();
      rankingMessage = 'Personagem salvo.';
    } catch {
      rankingMessage = 'Personagem salvo. Use Atualizar para recarregar o ranking.';
    }
  });
});

app.addEventListener('change', event => {
  const control = event.target as HTMLSelectElement;
  const input = event.target as HTMLInputElement;
  const setting = input.dataset.audioSetting;
  if (setting === 'muted') audio.update({ muted: input.checked });
  else if (setting === 'musicEnabled') audio.update({ musicEnabled: input.checked });
  else if (setting === 'sfxEnabled') audio.update({ sfxEnabled: input.checked });
  else if (setting === 'musicVolume' || setting === 'sfxVolume') {
    audio.update({ [setting]: input.valueAsNumber / 100 });
  }
  if (setting && event.isTrusted) void audio.unlock();
  if (control.id === 'note-case') {
    noteCaseId = control.value;
    paint();
  }
});

app.addEventListener('input', event => {
  const input = event.target as HTMLTextAreaElement;
  const range = event.target as HTMLInputElement;
  const setting = range.dataset.audioSetting;
  if (setting === 'musicVolume' || setting === 'sfxVolume') {
    audio.update({ [setting]: range.valueAsNumber / 100 });
    const output = range.closest('label')?.querySelector('output');
    if (output) output.value = `${range.value}%`;
    return;
  }
  if (input.id === 'ranked-nickname') {
    rankingNickname = input.value;
    rankingProfileDirty = true;
  } else if (input.id === 'ranked-search') {
    rankingSearch = input.value;
    refreshAvatarOptions();
  }
  const id = input.dataset.noteCase;
  if (input.id === 'note' && save.shift && id) {
    save.shift.notes[id] = input.value.slice(0, 800);
    store();
  }
});

function paperTarget(event: DragEvent) {
  return draggedPaper && (event.target as HTMLElement).closest<HTMLElement>('[data-slot], [data-tray]');
}

app.addEventListener('dragstart', event => {
  const control = (event.target as HTMLElement).closest<HTMLElement>('[data-drag-doc]');
  if (rankingBusy || !control?.dataset.dragDoc || !event.dataTransfer) return;
  draggedPaper = control.dataset.dragDoc as DocumentKind;
  event.dataTransfer.setData('text/plain', draggedPaper);
  event.dataTransfer.effectAllowed = 'move';
});

app.addEventListener('dragover', event => {
  const target = paperTarget(event);
  if (!target) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  app.querySelector('.drop-ready:not(:hover)')?.classList.remove('drop-ready');
  target.classList.add('drop-ready');
});

function clearPaperDrag() {
  draggedPaper = null;
  app.querySelectorAll('.paper-slot.drop-ready, .paper-tray.drop-ready').forEach(node => node.classList.remove('drop-ready'));
}

app.addEventListener('dragend', clearPaperDrag);
app.addEventListener('drop', event => {
  const target = paperTarget(event);
  const paper = draggedPaper;
  clearPaperDrag();
  if (rankingBusy || !target || !paper) return;
  event.preventDefault();
  if (target.hasAttribute('data-tray')) returnPaper(paper);
  else openPaper(paper, Number(target.dataset.slot) as Slot);
});

function clearStampDrag() {
  const current = stampDrag;
  if (!current) return;
  stampDrag = null;
  current.preview?.remove();
  app.classList.remove('carrying-stamp');
  app.querySelector('[data-stamp-target]')?.classList.remove('drop-ready');
  if (app.hasPointerCapture(current.pointer)) app.releasePointerCapture(current.pointer);
}

app.addEventListener('pointerdown', event => {
  if (event.isTrusted) void audio.unlock();
  const control = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-stamp]');
  if (event.button !== 0 || !event.isPrimary || rankingBusy || !control || control.disabled) return;
  stampDrag = { pointer: event.pointerId, verdict: control.dataset.stamp as Verdict, x: event.clientX, y: event.clientY, preview: null };
  // Keep tracking touch drags even after the pointer leaves the tool.
  control.setPointerCapture(event.pointerId);
});

function stampTarget(event: PointerEvent) {
  return document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-stamp-target]');
}

app.addEventListener('pointermove', event => {
  const current = stampDrag;
  if (!current || current.pointer !== event.pointerId) return;
  if (!current.preview) {
    if (Math.hypot(event.clientX - current.x, event.clientY - current.y) < 6) return;
    app.setPointerCapture(event.pointerId);
    if (!save.shift?.slots.includes('passport')) openPaper('passport', 0);
    if (stampDrag !== current) return;
    const tool = app.querySelector<HTMLButtonElement>(`[data-stamp="${current.verdict}"]`);
    if (!tool) return;
    const preview = document.createElement('div');
    preview.className = `stamp-tool stamp-preview ${current.verdict}`;
    preview.setAttribute('aria-hidden', 'true');
    preview.innerHTML = tool.innerHTML;
    app.append(preview);
    current.preview = preview;
    app.classList.add('carrying-stamp');
  }
  current.preview.style.left = `${event.clientX}px`;
  current.preview.style.top = `${event.clientY}px`;
  app.querySelector('[data-stamp-target]')?.classList.toggle('drop-ready', !!stampTarget(event));
});

app.addEventListener('pointerup', event => {
  const current = stampDrag;
  if (!current || current.pointer !== event.pointerId) return;
  const landed = current.preview && stampTarget(event);
  clearStampDrag();
  if (landed && !rankingBusy) applyStamp(current.verdict);
});

app.addEventListener('pointercancel', event => {
  if (stampDrag?.pointer === event.pointerId) clearStampDrag();
});

app.addEventListener('lostpointercapture', event => {
  if (event.target === app && stampDrag?.pointer === event.pointerId) clearStampDrag();
});

document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || event.defaultPrevented || screen !== 'desk'
      || confirmation.open || app.querySelector('dialog[open]')) return;
  event.preventDefault();
  pause();
});

if (location.pathname === '/feedback') {
  mountFeedbackInbox(app);
} else {
  paint();
  window.setInterval(checkTime, 250);
}
