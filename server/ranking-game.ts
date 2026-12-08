import { infiniteGeneration } from '../src/cases.js';
import { createShift, finishShift, initialCareer, nextCareer, queueForShift, recordDecision } from '../src/game.js';
import { parseRankingAvatar } from '../src/ranking-avatar.js';
import { canAdvanceRankedDay, parseRankedDays, parseRankedVerdict, rankedShiftDuration, replayRankedDays, scoreRankedDay, speedDuration } from '../src/ranked-batch.js';
import type { RankingCommand, RankingMove, RankedRun } from '../src/ranking-types.ts';

export const rankingSeason = 1;
export const speedRankingSeason = -1;

export function parseRankingCommand(input: unknown): RankingCommand | null {
  if (!input || typeof input !== 'object' || !('action' in input)) return null;
  const body = input as Record<string, unknown>;
  const { revision } = body;
  const validRevision = typeof revision === 'number' && Number.isSafeInteger(revision) && revision >= 0;
  if (body.action === 'create' || body.action === 'profile') {
    if (typeof body.nickname !== 'string') return null;
    const nickname = body.nickname.normalize('NFC').trim();
    if (!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} _.-]{1,23}$/u.test(nickname)) return null;
    const avatar = parseRankingAvatar(body.avatar);
    if (body.action === 'profile') {
      return avatar && validRevision ? { action: 'profile', nickname, avatar, revision } : null;
    }
    if (avatar) return { action: 'create', nickname, avatar };
    return body.avatar === undefined ? { action: 'create', nickname } : null;
  }
  if (body.action === 'sync') return { action: 'sync' };
  if (!validRevision) return null;
  if ((body.action === 'pause' || body.action === 'resume') && typeof body.startedAt === 'number' && Number.isSafeInteger(body.startedAt)) {
    return { action: body.action, startedAt: body.startedAt, revision };
  }
  if (body.action === 'begin' || body.action === 'close' || body.action === 'start-batch') return { action: body.action, revision };
  if (body.action === 'finish-batch') {
    const days = parseRankedDays(body.days);
    return days?.at(-1)?.endedBy ? { action: 'finish-batch', revision, days } : null;
  }
  const decision = body.action === 'decision' && parseRankedVerdict(body);
  return decision ? { action: 'decision', revision, ...decision } : null;
}

export function canContinue(run: RankedRun) {
  const shift = run.shift;
  return !shift || (!run.buffered && canAdvanceRankedDay(shift));
}

export function advanceRankedRun(run: RankedRun, move: RankingMove, now: number): RankedRun | null {
  if (move.action === 'profile') {
    const current = advanceRankedRun(run, { action: 'sync' }, now)!;
    return { ...current, nickname: move.nickname, avatar: move.avatar };
  }
  const shift = run.shift;
  if (move.action === 'finish-batch') {
    const finished = replayRankedDays(run, move.days, now);
    return finished?.shift?.end ? finished : null;
  }
  if (move.action === 'pause' || move.action === 'resume') {
    if (!run.buffered || !shift || shift.end) return null;
    const duration = rankedShiftDuration(shift);
    const firstStart = shift.deadline - duration;
    const pauses = run.pauses ?? [];
    const last = pauses.at(-1);
    const { startedAt } = move;
    if (startedAt < firstStart || startedAt > now ||
      (startedAt !== firstStart && (shift.speedTrial || startedAt < shift.deadline)) ||
      (last && (startedAt < last.startedAt || (startedAt !== last.startedAt && startedAt < (last.until ?? last.from))))) return null;
    if (last && last.until === undefined) {
      if (last.startedAt !== startedAt || now < last.from) return null;
      return move.action === 'pause' ? run : { ...run, pauses: [...pauses.slice(0, -1), { ...last, until: now }] };
    }
    if (move.action === 'resume') return run;
    const deadline = pauses.reduce((end, pause) =>
      pause.startedAt === startedAt ? end + ((pause.until ?? pause.from) - pause.from) : end, startedAt + duration);
    if (now >= deadline) return null;
    return { ...run, pauses: [...pauses, { startedAt, from: now }] };
  }
  if (run.buffered) return move.action === 'sync' || (move.action === 'start-batch' && !shift?.end) ? run : null;
  if (run.mode === 'speed') {
    if (move.action === 'sync') return run;
    if (move.action !== 'start-batch' || shift) return null;
    const trial = createShift('infinite', 0, run.seed, infiniteGeneration.seconds, initialCareer(), now);
    return { ...run, buffered: true, shift: { ...trial, speedTrial: true, deadline: now + speedDuration } };
  }
  if (move.action === 'start-batch') {
    const started = shift && !shift.end ? run : advanceRankedRun(run, { action: 'begin' }, now);
    return started?.shift && !started.shift.end ? { ...started, buffered: true } : null;
  }
  if (shift && !shift.end && now >= shift.deadline) {
    const ended = structuredClone(shift);
    finishShift(ended, 'time', 0);
    return scoreRankedDay(run, ended);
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
  return updated.end ? scoreRankedDay(run, updated) : { ...run, shift: updated };
}
