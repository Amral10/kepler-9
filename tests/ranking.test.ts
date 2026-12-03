import assert from 'node:assert/strict';
import test from 'node:test';
import { violations } from '../src/cases.ts';
import { queueForShift, rulesForShift } from '../src/game.ts';
import type { RankedRun, RankingMove } from '../src/ranking-types.ts';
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
