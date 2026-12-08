import { currentRosterVersion, infiniteBatchSize, infiniteGeneration, makeQueue, reasons, shiftDate, shiftRules, violations, type Case, type DocumentKind, type Reason, type Rules } from './cases.js';

export type Mode = 'campaign' | 'infinite';
export type Verdict = 'allow' | 'deny';
export type Slot = 0 | 1;
export type End = 'complete' | 'closed' | 'time' | 'suspended';

export interface Decision {
  id: string;
  name: string;
  verdict: Verdict;
  reason: Reason | '';
  correct: boolean;
  credits: number;
  trust: number;
  headline: string;
  detail: string;
}

export interface Shift {
  mode: Mode;
  index: number;
  seed: number;
  expandedRoster?: true;
  randomNames?: true;
  continuous?: true;
  speedTrial?: true;
  speciesVariants?: true;
  rosterVersion?: 3 | 4 | 5 | 6 | 7 | 8 | 9 | typeof currentRosterVersion;
  deadline: number;
  pausedAt?: number;
  inspection?: { armed: Verdict | null; stamped: Verdict | null; reason: Reason | '' };
  credits: number;
  trust: number;
  decisions: Decision[];
  questioned: boolean;
  notes: Record<string, string>;
  slots: [DocumentKind | null, DocumentKind | null];
  end: End | null;
}

export interface Career {
  next: number;
  credits: number;
  trust: number;
}

export interface Save {
  version: 1;
  career: Career;
  shift: Shift | null;
}

export const initialCareer = (): Career => ({ next: 0, credits: 24, trust: 5 });
export const newSave = (): Save => ({ version: 1, career: initialCareer(), shift: null });

export function createShift(mode: Mode, index: number, seed: number, seconds: number, career: Career, now: number): Shift {
  const duration = mode === 'infinite' ? infiniteGeneration.seconds : seconds;
  return { mode, index, seed, ...(mode === 'infinite' ? { expandedRoster: true, randomNames: true, continuous: true, rosterVersion: currentRosterVersion } : {}), deadline: now + duration * 1000, credits: career.credits, trust: career.trust,
    decisions: [], questioned: false, notes: {}, slots: ['passport', null], end: null };
}

const rosterVersion = (shift: Shift) => shift.rosterVersion ?? (shift.speciesVariants ? 2 : 1);

export const rulesForShift = (shift: Shift) =>
  shiftRules(shift.mode, shift.index, shift.seed, rosterVersion(shift));

export function extendQueue(shift: Shift, queue: Case[]) {
  if (!shift.continuous || shift.end || shift.decisions.length < queue.length) return;
  const batch = queue.length / infiniteBatchSize(rosterVersion(shift));
  queue.push(...makeQueue(shift.mode, shift.index, shift.seed, true, true, batch, rosterVersion(shift)));
}

export function queueForShift(shift: Shift) {
  if (!shift.continuous) {
    return makeQueue(shift.mode, shift.index, shift.seed, shift.expandedRoster === true, shift.randomNames === true);
  }
  const queue: Case[] = [];
  for (let batch = 0; queue.length <= shift.decisions.length; batch++) {
    queue.push(...makeQueue(shift.mode, shift.index, shift.seed, true, true, batch, rosterVersion(shift)));
  }
  return queue;
}

export const availablePapers = (candidate: Case, questioned: boolean) =>
  questioned && candidate.extra ? [...candidate.papers, candidate.extra] : candidate.papers;

const admissions: Record<Reason, [string, string, number, number]> = {
  missing: ['Embarque interceptado', 'A patrulha reteve a nave e aplicou uma multa ao posto.', -8, -1],
  expired: ['Alerta na catraca', 'O crachá foi bloqueado no desembarque. A patrulha precisou escoltar o viajante de volta.', -8, -1],
  identity: ['Credencial apreendida', 'A segurança encontrou uma identidade divergente após a passagem e abriu uma investigação.', -12, -2],
  route: ['Conexão interrompida', 'A equipe do portão desviou a nave para corrigir o embarque fora da rota autorizada.', -8, -1],
  health: ['Doca isolada', 'Uma liberação sem aval sanitário fechou a doca para inspeção. Outros embarques atrasaram.', -14, -2],
  cargo: ['Carga retida no destino', 'A equipe das docas teve de interromper a descarga e inspecionar os volumes.', -14, -2],
};

export function assess(shift: Shift, candidate: Case, verdict: Verdict, reason: Reason | ''): Decision {
  const rules = rulesForShift(shift);
  const issues = violations(candidate, rules);
  const base = { id: candidate.id, name: candidate.name, verdict, reason };
  if (verdict === 'allow' && issues.length) {
    const [headline, effect, credits, trust] = admissions[issues[0]];
    return { ...base, correct: false, credits, trust, headline, detail: `${reasons[issues[0]]}. ${effect}` };
  }
  if (verdict === 'allow' && candidate.extra && !shift.questioned) {
    return { ...base, correct: false, credits: -6, trust: -1, headline: 'Embarque sem conferência',
      detail: 'A inspeção da catraca pediu o papel que ainda estava na bagagem. O posto foi autuado por liberar a entrada antes de conferi-lo.' };
  }
  if (verdict === 'deny' && !issues.length) {
    return { ...base, correct: false, credits: -8, trust: -1, headline: 'Recurso deferido',
      detail: candidate.extra && !shift.questioned
        ? 'O documento estava na bagagem. A diretoria concedeu o recurso e debitou a remarcação do posto.'
        : `${candidate.name} perdeu o embarque apesar da documentação regular. O posto pagou a remarcação.` };
  }
  if (verdict === 'deny' && reason && candidate.extra && !shift.questioned && issues.includes(reason) &&
      !violations({ ...candidate, extra: undefined }, rules).includes(reason)) {
    return { ...base, correct: false, credits: -4, trust: -1,
      headline: 'Auto devolvido pela auditoria', detail: 'A irregularidade estava em um papel que você ainda não tinha solicitado.' };
  }
  if (verdict === 'deny' && (!reason || !issues.includes(reason))) {
    return { ...base, correct: false, credits: -4, trust: -1, headline: 'Auto devolvido pela auditoria',
      detail: `A retenção era cabível por “${reasons[issues[0]].toLowerCase()}”. O motivo registrado não sustentou a recusa.` };
  }
  return { ...base, correct: true, credits: 5, trust: 0,
    headline: verdict === 'allow' ? 'Embarque confirmado' : 'Retenção confirmada',
    detail: verdict === 'allow' ? `O portão liberou a viagem para ${candidate.destination}.`
      : `${reasons[reason as Reason]}. A central encaminhou o caso para regularização.` };
}

export function finishShift(shift: Shift, end: End, total: number) {
  if (shift.end) return;
  delete shift.pausedAt;
  if (shift.speedTrial || end === 'suspended') {
    shift.end = end;
    return;
  }
  shift.credits -= 4 + (shift.continuous ? 0 : 2 * (total - shift.decisions.length));
  shift.end = shift.credits < 0 ? 'suspended' : end;
}

export function recordDecision(shift: Shift, queue: readonly Case[], verdict: Verdict, reason: Reason | '', now: number): Decision | undefined {
  const candidate = queue[shift.decisions.length];
  if (shift.end || shift.pausedAt !== undefined || !candidate) return;
  if (now >= shift.deadline) {
    finishShift(shift, 'time', queue.length);
    return;
  }
  if (verdict === 'deny' && !reason) return;
  const decision = assess(shift, candidate, verdict, reason);
  shift.decisions.push(decision);
  if (!shift.speedTrial) {
    shift.credits += decision.credits;
    shift.trust = Math.max(0, shift.trust + decision.trust);
  }
  shift.questioned = false;
  shift.slots = ['passport', null];
  if (shift.credits < 0 || !shift.trust) finishShift(shift, 'suspended', queue.length);
  else if (!shift.continuous && shift.decisions.length === queue.length) finishShift(shift, 'complete', queue.length);
  return decision;
}

export const approvedShift = (shift: Shift, total: number) =>
  shift.end !== null && shift.end !== 'suspended' &&
  shift.decisions.filter(item => item.correct).length >= Math.ceil(total * 2 / 3);

export function nextCareer(shift: Shift): Career {
  return { next: shift.index + 1, credits: shift.credits, trust: Math.min(5, shift.trust + 1) };
}

const storageKey = 'kepler-9-balcao-v1';
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value);
const isCareer = (value: Career | undefined) => value && isNumber(value.next) && value.next >= 0 && value.next <= 3
  && isNumber(value.credits) && value.credits >= 0 && isNumber(value.trust) && value.trust >= 1 && value.trust <= 5;

export function readSave(storage: Storage | undefined): Save {
  try {
    const save = JSON.parse(storage?.getItem(storageKey) ?? 'null') as Save | null;
    if (!save || save.version !== 1 || !isCareer(save.career)) return newSave();
    const shift = save.shift;
    if (!shift) return { ...save, shift: null };
    if (!['campaign', 'infinite'].includes(shift.mode) || !isNumber(shift.index) ||
        shift.index < 0 || shift.index > (shift.mode === 'campaign' ? 2 : 9999) ||
        !isNumber(shift.seed) || !isNumber(shift.deadline) || !isNumber(shift.credits) || !isNumber(shift.trust) ||
        shift.trust < 0 || shift.trust > 5 || !Array.isArray(shift.decisions) || !Array.isArray(shift.slots) ||
        ![null, 'complete', 'time', 'suspended', 'closed'].includes(shift.end) ||
        typeof shift.questioned !== 'boolean' || !shift.notes || typeof shift.notes !== 'object') return { ...save, shift: null };
    const queue = queueForShift(shift);
    if (shift.decisions.length > queue.length || shift.decisions.some((item, i) =>
      !item || item.id !== queue[i].id || typeof item.correct !== 'boolean')) return { ...save, shift: null };
    if (!shift.end && shift.decisions.length === queue.length) return { ...save, shift: null };
    if (!isNumber(shift.pausedAt) || shift.pausedAt >= shift.deadline || shift.end) delete shift.pausedAt;
    if (shift.inspection) {
      const { armed, stamped, reason } = shift.inspection;
      if (![null, 'allow', 'deny'].includes(armed) || ![null, armed].includes(stamped) ||
          (reason !== '' && !Object.hasOwn(reasons, reason)) || (stamped === 'deny' && !reason)) delete shift.inspection;
    }
    return save;
  } catch {
    return newSave();
  }
}

export function writeSave(storage: Storage | undefined, save: Save): boolean {
  if (!storage) return false;
  try {
    storage.setItem(storageKey, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

type ComparableField = { id?: string; kind: string; value: string };

export function compareFields(a: ComparableField, b: ComparableField, rules?: Rules): string {
  if ((a.kind === 'lot' && b.kind === 'cancelled-lot') || (b.kind === 'lot' && a.kind === 'cancelled-lot')) {
    return a.value === b.value ? 'Divergência · lote da chancela cancelado.' : 'Confere · este lote não consta no boletim.';
  }
  if (a.kind === 'expires' && b.kind === 'expires') return 'Compare a validade com a data de hoje no regulamento.';
  if ((a.kind === 'expires' && b.kind === 'today') || (b.kind === 'expires' && a.kind === 'today')) {
    const [expiry, today] = a.kind === 'expires' ? [a.value, b.value] : [b.value, a.value];
    if (rules?.event?.kind === 'registry-outage' && (a.id === 'passport-expires' || b.id === 'passport-expires')
        && expiry === shiftDate(today, -1)) return 'Passaporte vencido ontem · confira o protocolo de renovação.';
    return expiry < today ? 'Divergência · documento vencido.' : 'Confere · documento dentro da validade.';
  }
  if (a.kind !== b.kind) return 'Escolha dois campos equivalentes para cruzar os dados.';
  return a.value === b.value ? 'Confere · os dados coincidem.' : 'Divergência · os dados não coincidem.';
}
