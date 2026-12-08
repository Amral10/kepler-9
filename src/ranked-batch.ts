import { infiniteGeneration, reasons } from './cases.js';
import { createShift, extendQueue, finishShift, nextCareer, queueForShift, recordDecision, type Shift } from './game.js';
import type { RankedDay, RankedRun, RankedVerdict } from './ranking-types.ts';

export const rankedDuration = infiniteGeneration.seconds * 1000;
export const speedDuration = 180_000;
export const lastRankedDay = 9999;

export const canAdvanceRankedDay = (shift: Shift) =>
  !shift.speedTrial && shift.end === 'time' && shift.index < lastRankedDay && shift.decisions.some(decision => decision.correct);

export const rankedShiftDuration = (shift: Shift) => shift.speedTrial ? speedDuration : rankedDuration;

export function scoreRankedDay(run: RankedRun, shift: Shift): RankedRun {
  const correct = shift.decisions.filter(decision => decision.correct).length;
  if (shift.speedTrial) {
    return { ...run, shift, attended: shift.end === 'time' ? shift.decisions.length : 0,
      correct: shift.end === 'time' ? correct : 0 };
  }
  return {
    ...run, shift, correct: run.correct + correct,
    days: run.days + Number(shift.end === 'time' && correct > 0),
  };
}

export function nextRankedDay(shift: Shift, now: number): Shift {
  const career = nextCareer(shift);
  const next = createShift('infinite', career.next, shift.seed, infiniteGeneration.seconds, career, now);
  next.rosterVersion = shift.rosterVersion;
  next.speciesVariants = shift.speciesVariants;
  return next;
}

export function parseRankedVerdict(input: unknown): RankedVerdict | null {
  if (!input || typeof input !== 'object') return null;
  const { candidate, verdict, reason, questioned } = input as Record<string, unknown>;
  if (typeof candidate !== 'string' || candidate.length > 128 || typeof questioned !== 'boolean') return null;
  if (verdict === 'allow' && reason === '') return { candidate, verdict, reason, questioned };
  if (verdict === 'deny' && typeof reason === 'string' && Object.hasOwn(reasons, reason)) {
    return { candidate, verdict, reason: reason as keyof typeof reasons, questioned };
  }
  return null;
}

export function parseRankedDays(input: unknown): RankedDay[] | null {
  if (!Array.isArray(input) || !input.length || input.length > lastRankedDay + 1) return null;
  const days: RankedDay[] = [];
  for (const item of input) {
    if (!item || typeof item !== 'object') return null;
    const { startedAt, decisions, endedBy, closedAt } = item;
    if (!Number.isSafeInteger(startedAt) || !Array.isArray(decisions) ||
        (endedBy !== null && endedBy !== 'time' && endedBy !== 'closed' && endedBy !== 'suspended') ||
        (endedBy === 'closed' && !Number.isSafeInteger(closedAt))) return null;
    const day: RankedDay = { startedAt, decisions: [], endedBy, ...(endedBy === 'closed' ? { closedAt } : {}) };
    for (const input of decisions) {
      const decision = parseRankedVerdict(input);
      if (!decision || !Number.isSafeInteger(input.at)) return null;
      day.decisions.push({ ...decision, at: input.at });
    }
    days.push(day);
  }
  return days;
}

export function replayRankedDays(run: RankedRun, days: RankedDay[], now: number): RankedRun | null {
  const anchor = run.shift;
  if (!run.buffered || !anchor || anchor.end || !days.length ||
      days[0].startedAt !== anchor.deadline - rankedShiftDuration(anchor)) {
    return null;
  }
  let shift = structuredClone(anchor);
  let result = run;
  for (const [index, day] of days.entries()) {
    if (day.startedAt > now) return null;
    if (index) {
      if (!canAdvanceRankedDay(shift) || day.startedAt < shift.deadline) return null;
      shift = nextRankedDay(shift, day.startedAt);
    }
    const pauses = run.pauses?.filter(pause => pause.startedAt === day.startedAt) ?? [];
    for (const pause of pauses) {
      if (pause.from >= shift.deadline) return null;
      if (pause.until !== undefined) shift.deadline += pause.until - pause.from;
    }
    const queue = queueForShift(shift);
    let lastAt = day.startedAt;
    for (const move of day.decisions) {
      if (shift.end || move.at < lastAt || move.at > now || move.at >= shift.deadline ||
          pauses.some(pause => move.at >= pause.from && (pause.until === undefined || move.at < pause.until)) ||
          queue[shift.decisions.length]?.id !== move.candidate) return null;
      shift.questioned = move.questioned;
      if (!recordDecision(shift, queue, move.verdict, move.reason, move.at)) return null;
      extendQueue(shift, queue);
      lastAt = move.at;
    }
    const latestPause = pauses.at(-1);
    if (!shift.end && latestPause && latestPause.until === undefined) shift.pausedAt = latestPause.from;
    if (day.endedBy === 'time' && !shift.end && shift.pausedAt === undefined && now >= shift.deadline) {
      finishShift(shift, 'time', queue.length);
    } else if (day.endedBy === 'closed' && !shift.end && day.closedAt !== undefined &&
        day.closedAt >= lastAt && day.closedAt < shift.deadline && day.closedAt <= now &&
        !pauses.some(pause => day.closedAt! > pause.from && (pause.until === undefined || day.closedAt! < pause.until))) {
      finishShift(shift, 'closed', queue.length);
    } else if (day.endedBy === 'suspended' && shift.end === 'suspended') {
      // A suspensão já foi aplicada pelo último veredito.
    } else if (day.endedBy !== null || shift.end || index !== days.length - 1) {
      return null;
    }
    result = shift.end ? scoreRankedDay(result, shift) : { ...result, shift };
  }
  return result;
}
