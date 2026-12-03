import { infiniteGeneration, reasons } from '../src/cases.ts';
import { createShift, finishShift, initialCareer, nextCareer, queueForShift, recordDecision } from '../src/game.ts';
import type { RankingCommand, RankingMove, RankedRun } from '../src/ranking-types.ts';

export const rankingSeason = 1;
const lastDay = 9999;

export function parseRankingCommand(input: unknown): RankingCommand | null {
  if (!input || typeof input !== 'object' || !('action' in input)) return null;
  const body = input as Record<string, unknown>;
  if (body.action === 'create') {
    if (typeof body.nickname !== 'string') return null;
    const nickname = body.nickname.normalize('NFC').trim();
    return /^[\p{L}\p{N}][\p{L}\p{M}\p{N} _.-]{1,23}$/u.test(nickname) ? { action: 'create', nickname } : null;
  }
  if (body.action === 'sync') return { action: 'sync' };
  const { revision, candidate, verdict, reason, questioned } = body;
  if (typeof revision !== 'number' || !Number.isSafeInteger(revision) || revision < 0) return null;
  if (body.action === 'begin' || body.action === 'close') return { action: body.action, revision };
  if (body.action !== 'decision' || typeof candidate !== 'string' || candidate.length > 128
      || typeof questioned !== 'boolean') return null;
  if (verdict === 'allow' && reason === '') return { action: 'decision', revision, candidate, verdict, reason, questioned };
  if (verdict === 'deny' && typeof reason === 'string' && Object.hasOwn(reasons, reason)) {
    return { action: 'decision', revision, candidate, verdict, reason: reason as keyof typeof reasons, questioned };
  }
  return null;
}

export function canContinue(run: RankedRun) {
  const shift = run.shift;
  return !shift || (shift.end === 'time' && shift.index < lastDay && shift.decisions.some(decision => decision.correct));
}

export function advanceRankedRun(run: RankedRun, move: RankingMove, now: number): RankedRun | null {
  const shift = run.shift;
  if (shift && !shift.end && now >= shift.deadline) {
    const ended = structuredClone(shift);
    finishShift(ended, 'time', 0);
    return settle(run, ended);
  }
  if (move.action === 'sync') return run;
  if (move.action === 'begin') {
    if (!canContinue(run)) return null;
    const career = shift ? nextCareer(shift) : initialCareer();
    return { ...run, shift: createShift('infinite', career.next, run.seed, infiniteGeneration.seconds, career, now) };
  }
  if (!shift || shift.end) return null;
  const updated = structuredClone(shift);
  if (move.action === 'close') {
    finishShift(updated, 'closed', 0);
  } else {
    const queue = queueForShift(updated);
    if (queue[updated.decisions.length]?.id !== move.candidate) return null;
    updated.questioned = move.questioned;
    if (!recordDecision(updated, queue, move.verdict, move.reason, now)) return null;
  }
  return updated.end ? settle(run, updated) : { ...run, shift: updated };
}

function settle(run: RankedRun, shift: NonNullable<RankedRun['shift']>): RankedRun {
  const correct = shift.decisions.filter(decision => decision.correct).length;
  return {
    ...run,
    shift,
    correct: run.correct + correct,
    days: run.days + Number(shift.end === 'time' && correct > 0),
  };
}
