import assert from 'node:assert/strict';
import test from 'node:test';
import { violations } from '../src/cases.ts';
import { extendQueue, queueForShift, recordDecision, rulesForShift } from '../src/game.ts';
import { defaultRankingAvatar } from '../src/ranking-avatar.ts';
import { nextRankedDay, replayRankedDays, speedDuration } from '../src/ranked-batch.ts';
import type { RankedDay, RankedRun, RankingMove } from '../src/ranking-types.ts';
import { advanceRankedRun, canContinue, parseRankingCommand } from '../server/ranking-game.ts';

const initial = (): RankedRun => ({ nickname: 'Fiscal 9', seed: 2319, days: 0, correct: 0, shift: null });

function correctMove(run: RankedRun): Extract<RankingMove, { action: 'decision' }> {
  const shift = run.shift!;
  const candidate = queueForShift(shift)[shift.decisions.length];
  const issue = violations(candidate, rulesForShift(shift))[0];
  return {
    action: 'decision', candidate: candidate.id, verdict: issue ? 'deny' : 'allow',
    reason: issue ?? '', questioned: true,
  };
}

test('ranked decisions must follow the server queue and end at its deadline', () => {
  const run = advanceRankedRun(initial(), { action: 'begin' }, 1000)!;
  const move = correctMove(run);
  assert.equal(advanceRankedRun(run, { ...move, candidate: 'fake' }, 2000), null);

  const scored = advanceRankedRun(run, move, 3000)!;
  assert.equal(scored.shift!.decisions[0].correct, true);
  assert.equal(scored.correct, 0);
  assert.equal(advanceRankedRun(scored, move, 3001), null);

  const expired = advanceRankedRun(scored, correctMove(scored), scored.shift!.deadline)!;
  assert.equal(expired.shift!.end, 'time');
  assert.equal(expired.shift!.decisions.length, 1);
  assert.equal(expired.correct, 1);
  assert.equal(expired.days, 1);
  assert.equal(advanceRankedRun(expired, { action: 'sync' }, expired.shift!.deadline + 1000), expired);

  const next = advanceRankedRun(expired, { action: 'begin' }, expired.shift!.deadline + 1000)!;
  assert.equal(next.shift!.index, 1);
  assert.equal(next.shift!.credits, expired.shift!.credits);
  assert.equal(next.seed, run.seed);
  assert.equal(next.days, 1);
});

test('an unattended or manually closed shift cannot advance the ranked career', () => {
  const run = advanceRankedRun(initial(), { action: 'begin' }, 1000)!;
  const empty = advanceRankedRun(run, { action: 'sync' }, run.shift!.deadline)!;
  assert.equal(empty.days, 0);
  assert.equal(canContinue(empty), false);
  assert.equal(advanceRankedRun(empty, { action: 'begin' }, run.shift!.deadline + 10), null);

  const scored = advanceRankedRun(run, correctMove(run), 2000)!;
  const closed = advanceRankedRun(scored, { action: 'close' }, 3000)!;
  assert.equal(closed.days, 0);
  assert.equal(closed.correct, 1);
  assert.equal(canContinue(closed), false);
});

test('ranked commands validate nicknames, decision reasons and revisions', () => {
  assert.deepEqual(parseRankingCommand({ action: 'create', nickname: '  Fiscal Á. ' }), {
    action: 'create', nickname: 'Fiscal Á.',
  });
  assert.equal(parseRankingCommand({ action: 'create', nickname: '<script>' }), null);
  assert.equal(parseRankingCommand({ action: 'begin', revision: -1 }), null);
  assert.equal(parseRankingCommand({
    action: 'decision', revision: 1, candidate: '101', verdict: 'deny', reason: 'constructor', questioned: true,
  }), null);
});

test('character pieces are validated and profile edits preserve ranked progress', () => {
  const avatar = { head: 'robo', body: 'infinito-72-alternativo', accessory: 'kit-carimbos' };
  assert.deepEqual(parseRankingCommand({ action: 'create', nickname: 'Fiscal 9', avatar }), {
    action: 'create', nickname: 'Fiscal 9', avatar,
  });
  for (const invalid of [{ ...avatar, head: 'constructor' }, { ...avatar, accessory: 'orbita' }, { ...avatar, body: 'missing' }]) {
    assert.equal(parseRankingCommand({ action: 'create', nickname: 'Fiscal 9', avatar: invalid }), null);
    assert.equal(parseRankingCommand({ action: 'profile', nickname: 'Fiscal 9', revision: 1, avatar: invalid }), null);
  }
  assert.equal(parseRankingCommand({ action: 'profile', nickname: 'Lúmen 9', avatar }), null);
  const command = parseRankingCommand({ action: 'profile', nickname: ' Lúmen 9 ', revision: 2, avatar });
  assert.deepEqual(command, { action: 'profile', nickname: 'Lúmen 9', revision: 2, avatar });
  assert.equal(command?.action, 'profile');

  const started = advanceRankedRun({ ...initial(), days: 2, correct: 14 }, { action: 'begin' }, 1000)!;
  const scored = advanceRankedRun(started, correctMove(started), 2000)!;
  const updated = advanceRankedRun(scored, command!, 3000)!;
  assert.deepEqual(updated, { ...scored, nickname: 'Lúmen 9', avatar });
  assert.equal(scored.avatar, undefined);

  const expired = advanceRankedRun(updated, { ...command!, avatar: defaultRankingAvatar }, scored.shift!.deadline)!;
  assert.equal(expired.shift!.end, 'time');
  assert.equal(expired.days, 3);
  assert.equal(expired.correct, 15);
  assert.deepEqual(expired.avatar, defaultRankingAvatar);
  assert.equal(advanceRankedRun(expired, { action: 'sync' }, scored.shift!.deadline + 1), expired);
});

test('ranked batches publish the whole run and validate the order and deadline of each day', () => {
  const firstStarted = 1000;
  const anchor = advanceRankedRun(initial(), { action: 'start-batch' }, firstStarted)!;
  const first = anchor.shift!;
  const nextStarted = first.deadline + 300;
  const second = nextRankedDay({ ...first, credits: first.credits + 1, end: 'time' }, nextStarted);
  const { action: _firstAction, ...firstMove } = correctMove(anchor);
  const { action: _secondAction, ...secondMove } = correctMove({ ...anchor, shift: second });
  const days: RankedDay[] = [
    { startedAt: firstStarted, decisions: [{ ...firstMove, at: firstStarted + 500 }], endedBy: 'time' },
    { startedAt: nextStarted, decisions: [{ ...secondMove, at: nextStarted + 700 }], endedBy: 'closed', closedAt: nextStarted + 900 },
  ];

  assert.equal(advanceRankedRun(anchor, { action: 'sync' }, nextStarted), anchor);
  assert.equal(advanceRankedRun(anchor, { action: 'decision', ...firstMove }, firstStarted + 500), null);
  const finish = parseRankingCommand({ action: 'finish-batch', revision: 1, days });
  assert.equal(finish?.action, 'finish-batch');
  const published = advanceRankedRun(anchor, finish!, nextStarted + 1200)!;
  assert.equal(published.shift?.index, 1);
  assert.equal(published.shift?.end, 'closed');
  assert.equal(published.correct, 2);
  assert.equal(published.days, 1);
  assert.equal(canContinue(published), false);
  assert.equal(advanceRankedRun(published, finish!, nextStarted + 1200), null);
  assert.equal(anchor.shift?.decisions.length, 0);

  const invalidDays = structuredClone(days);
  invalidDays[0].decisions[0].at = first.deadline;
  assert.equal(advanceRankedRun(anchor, { action: 'finish-batch', days: invalidDays }, nextStarted + 1200), null);
  invalidDays[0].decisions[0] = { ...days[0].decisions[0], candidate: 'fake' };
  assert.equal(advanceRankedRun(anchor, { action: 'finish-batch', days: invalidDays }, nextStarted + 1200), null);
  assert.equal(advanceRankedRun(anchor, finish!, nextStarted + 800), null);
});

test('the speed ranking counts all travelers from one full three-minute attempt', () => {
  const startedAt = 1000;
  const anchor = advanceRankedRun({ ...initial(), mode: 'speed' }, { action: 'start-batch' }, startedAt)!;
  const shift = anchor.shift!;
  assert.equal(shift.deadline - startedAt, speedDuration);
  const played = structuredClone(shift);
  const queue = queueForShift(played);
  const count = queue.length + 2;
  const decisions: RankedDay['decisions'] = [];
  for (let index = 0; index < count; index++) {
    const { action, ...correct } = correctMove({ ...anchor, shift: played });
    const input: RankedDay['decisions'][number] = { ...correct, at: startedAt + (index + 1) * 500 };
    if (index > 0) {
      input.verdict = correct.verdict === 'allow' ? 'deny' : 'allow';
      input.reason = input.verdict === 'deny' ? 'identity' : '';
    }
    played.questioned = true;
    assert.equal(recordDecision(played, queue, input.verdict, input.reason, input.at)?.correct, index === 0);
    extendQueue(played, queue);
    decisions.push(input);
  }
  const day: RankedDay = { startedAt, decisions, endedBy: 'time' };
  const finish: RankingMove = { action: 'finish-batch', days: [day] };
  assert.equal(advanceRankedRun(anchor, finish, shift.deadline - 1), null);
  const result = advanceRankedRun(anchor, finish, shift.deadline)!;
  assert.equal(result.shift?.end, 'time');
  assert.equal(result.attended, decisions.length);
  assert.equal(result.correct, 1);
  assert.equal(result.days, 0);
  assert.equal(canContinue(result), false);
  assert.equal(advanceRankedRun(anchor, { ...finish, days: [day, { ...day, startedAt: shift.deadline }] }, shift.deadline), null);

  const closed = advanceRankedRun(anchor, {
    action: 'finish-batch', days: [{ ...day, endedBy: 'closed', closedAt: decisions.at(-1)!.at }],
  }, shift.deadline)!;
  assert.equal(closed.attended, 0);
  assert.equal(closed.correct, 0);
});

test('ranked pauses freeze the clock using server timestamps and reject decisions during a pause', () => {
  const startedAt = 1000;
  const run = advanceRankedRun({ ...initial(), mode: 'speed' }, { action: 'start-batch' }, startedAt)!;
  const originalDeadline = run.shift!.deadline;
  const move = correctMove(run);
  const paused = advanceRankedRun(run, { action: 'pause', startedAt }, 4000)!;
  assert.equal(advanceRankedRun(paused, { action: 'pause', startedAt }, 5000), paused);
  assert.equal(advanceRankedRun(run, { action: 'pause', startedAt }, originalDeadline), null);
  const day: RankedDay = { startedAt, decisions: [{ ...move, at: 2000 }], endedBy: 'time' };
  const restored = replayRankedDays(paused, [{ ...day, endedBy: null }], originalDeadline + 4000);
  assert.equal(restored?.shift?.pausedAt, 4000);
  assert.equal(restored?.shift?.decisions.length, 1);
  const resumed = advanceRankedRun(paused, { action: 'resume', startedAt }, originalDeadline + 4000)!;
  const deadline = originalDeadline * 2;
  assert.equal(advanceRankedRun(paused, { action: 'finish-batch', days: [day] }, deadline), null);
  assert.equal(advanceRankedRun(resumed, { action: 'finish-batch', days: [day] }, deadline - 1), null);
  assert.equal(advanceRankedRun(resumed, { action: 'finish-batch', days: [day] }, deadline)?.attended, 1);
  assert.equal(advanceRankedRun(resumed, { action: 'finish-batch', days: [
    { ...day, decisions: [{ ...move, at: 5000 }] },
  ] }, deadline), null);

  const closed = { ...day, endedBy: 'closed' as const, closedAt: 4000 };
  assert.equal(advanceRankedRun(paused, { action: 'finish-batch', days: [closed] }, deadline)?.attended, 0);
});

test('ranked infinite days can start after the extended deadline and pause independently', () => {
  const startedAt = 1000;
  const run = advanceRankedRun(initial(), { action: 'start-batch' }, startedAt)!;
  const firstPause = advanceRankedRun(run, { action: 'pause', startedAt }, 2000)!;
  const resumed = advanceRankedRun(firstPause, { action: 'resume', startedAt }, 4000)!;
  const deadline = run.shift!.deadline + 2000;
  const oldDay: RankedDay = { startedAt, decisions: [{ ...correctMove(run), at: 1500 }], endedBy: 'time' };
  const secondPause = advanceRankedRun(resumed, { action: 'pause', startedAt: deadline }, deadline + 1000)!;
  const closedDay: RankedDay = { startedAt: deadline, decisions: [], endedBy: 'closed', closedAt: deadline + 1000 };
  const result = advanceRankedRun(secondPause, { action: 'finish-batch', days: [oldDay, closedDay] }, deadline + 5000);
  assert.equal(result?.days, 1);
  assert.equal(result?.shift?.index, 1);
  assert.equal(result?.shift?.end, 'closed');
});
