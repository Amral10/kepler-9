import test from 'node:test';
import assert from 'node:assert/strict';
import { makeQueue, shiftRules, violations } from '../src/cases.ts';
import { approvedShift, assess, availablePapers, compareFields, createShift, initialCareer, nextCareer,
  readSave, recordDecision, writeSave } from '../src/game.ts';

test('each campaign turn adds document checks and has a solvable queue', () => {
  const expected = [
    [[], ['expired'], [], ['identity']],
    [[], ['route'], ['health'], [], ['missing']],
    [['cargo'], [], [], ['cargo'], ['identity'], []],
  ];
  expected.forEach((keys, index) => {
    const queue = makeQueue('campaign', index, 1);
    const rules = shiftRules('campaign', index);
    assert.deepEqual(queue.map(person => violations(person, rules)), keys);
    const shift = createShift('campaign', index, 1, 600, initialCareer(), 0);
    for (const person of queue) {
      const [reason] = violations(person, rules);
      shift.questioned = !!person.extra;
      assert.equal(recordDecision(shift, queue, reason ? 'deny' : 'allow', reason ?? '', 100)?.correct, true);
    }
    assert.equal(shift.end, 'complete');
    assert.equal(approvedShift(shift, queue.length), true);
    assert.deepEqual(nextCareer(shift), { next: index + 1, credits: 24 + queue.length * 5 - 4, trust: 5 });
  });
});

test('asking about missing papers changes what is presented and affects the audit', () => {
  const queue = makeQueue('campaign', 0, 1);
  const candidate = queue[2];
  const shift = createShift('campaign', 0, 1, 600, initialCareer(), 0);
  assert.deepEqual(availablePapers(candidate, false).map(item => item.kind), ['passport']);
  assert.equal(assess(shift, candidate, 'deny', 'missing').headline, 'Recurso deferido');
  assert.equal(assess(shift, candidate, 'allow', '').headline, 'Embarque sem conferência');
  shift.questioned = true;
  assert.deepEqual(availablePapers(candidate, shift.questioned).map(item => item.kind), ['passport', 'visa']);
  assert.equal(assess(shift, candidate, 'allow', '').correct, true);
  assert.equal(assess(shift, queue[1], 'deny', 'identity').headline, 'Auto devolvido pela auditoria');
});

test('an incorrect clearance affects the budget and can suspend the license', () => {
  const queue = makeQueue('campaign', 2, 1);
  const shift = createShift('campaign', 2, 1, 600, { ...initialCareer(), trust: 2 }, 0);
  const decision = recordDecision(shift, queue, 'allow', '', 20);
  assert.equal(decision?.headline, 'Carga retida no destino');
  assert.equal(shift.end, 'suspended');
  assert.equal(shift.trust, 0);
  assert.equal(shift.credits, 10);
  assert.equal(recordDecision(shift, queue, 'allow', '', 40), undefined);
  assert.equal(approvedShift(shift, queue.length), false);
});

test('the deadline prevents late stamps and accounts for the remaining queue', () => {
  const queue = makeQueue('campaign', 0, 1);
  const shift = createShift('campaign', 0, 1, 1, initialCareer(), 0);
  assert.equal(recordDecision(shift, queue, 'allow', '', 1000), undefined);
  assert.equal(shift.end, 'time');
  assert.equal(shift.credits, 12);
});

test('infinite mode regenerates deterministic seven-person queues with four regular entries', () => {
  for (let day = 0; day < 24; day++) {
    const queue = makeQueue('infinite', day, 210);
    const rules = shiftRules('infinite', day);
    assert.equal(queue.length, 7);
    assert.equal(new Set(queue.map(person => person.portrait)).size, 7);
    assert.equal(queue.filter(person => violations(person, rules).length === 0).length, 4);
    assert.deepEqual(queue, makeQueue('infinite', day, 210));
    assert.notDeepEqual(queue.map(person => person.name), makeQueue('infinite', day + 1, 210).map(person => person.name));
  }
});

test('expiry is inclusive and saved shifts keep their deadlines and document locations', () => {
  assert.match(compareFields({ kind: 'today', value: '2186-07-14' }, { kind: 'expires', value: '2186-07-14' }), /^Confere/);
  assert.match(compareFields({ kind: 'expires', value: '2186-07-13' }, { kind: 'today', value: '2186-07-14' }), /vencido/);
  const shift = createShift('campaign', 0, 1, 360, initialCareer(), 50);
  shift.slots = ['visa', 'passport'];
  shift.notes['101'] = 'Conferir o visto';
  const career = initialCareer();
  const save = { version: 1 as const, career, shift };
  const data = new Map<string, string>();
  const storage = {
    getItem: (key: string) => data.get(key),
    setItem: (key: string, value: string) => data.set(key, value),
  } as unknown as Storage;
  assert.equal(writeSave(storage, save), true);
  assert.deepEqual(readSave(storage), save);
});
