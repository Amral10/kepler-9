import test from 'node:test';
import assert from 'node:assert/strict';
import { makeQueue, paperValue, shiftRules, travelStories, travelStoryAccessories, violations } from '../src/cases.ts';
import { approvedShift, assess, availablePapers, compareFields, createShift, extendQueue, initialCareer, nextCareer, queueForShift,
  readSave, recordDecision, rulesForShift, writeSave } from '../src/game.ts';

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

test('new infinite days keep receiving travelers until the three-minute deadline', () => {
  const career = initialCareer();
  const shift = createShift('infinite', 0, 210, 600, career, 0);
  assert.equal(shift.deadline, 180_000);
  const queue = queueForShift(shift);
  const firstBatchSize = queue.length;

  for (let index = 0; index < firstBatchSize * 2; index++) {
    const candidate = queue[index];
    const [problem] = violations(candidate, rulesForShift(shift));
    shift.questioned = Boolean(candidate.extra);
    assert.equal(recordDecision(shift, queue, problem ? 'deny' : 'allow', problem ?? '', index + 1)?.correct, true);
    extendQueue(shift, queue);
    assert.equal(shift.end, null);
  }

  assert.equal(new Set(queue.map(person => person.id)).size, queue.length);
  const saved = JSON.stringify({ version: 1, career, shift });
  const restored = readSave({ getItem: () => saved } as unknown as Storage).shift;
  assert(restored);
  assert.deepEqual(queueForShift(restored), queue);
  const credits = restored.credits;
  assert.equal(recordDecision(restored, queue, 'allow', '', restored.deadline), undefined);
  assert.equal(restored.end, 'time');
  assert.equal(restored.credits, credits - 4);
});

test('travel stories keep the itinerary, baggage and paperwork consistent', () => {
  const stories = new Map(travelStories.map(story => [story.title, story]));
  const seen = new Set<string>();
  const storiesByProfile = new Map<string, Set<string>>();
  for (let day = 0; day < 20; day++) {
    const shift = createShift('infinite', day, 210, 180, initialCareer(), 0);
    const rules = rulesForShift(shift);
    const queue = queueForShift(shift);
    for (const person of queue) {
      const story = stories.get(person.tripPurpose ?? '');
      assert(story);
      seen.add(story.title);
      const portrait = person.portrait.replace(/-alternativo$/, '');
      const profileStories = storiesByProfile.get(portrait) ?? new Set<string>();
      profileStories.add(story.title);
      storiesByProfile.set(portrait, profileStories);
      assert.equal(person.purpose, story.dialogue);
      assert.equal(person.destination, story.destination);
      assert.equal(person.transit, Boolean(story.transit));
      assert.equal(person.declaredCargo, story.cargo);
      assert(travelStoryAccessories(story).includes(person.accessory));

      if (violations(person, rules).length) continue;
      const papers = availablePapers(person, true);
      const permit = papers.find(paper => paper.kind === (story.transit ? 'transit' : 'visa'));
      const manifest = papers.find(paper => paper.kind === 'cargo');
      assert.equal(paperValue(permit, 'destination'), story.destination);
      assert.equal(paperValue(manifest, 'cargo'), story.cargo);
      assert.equal(papers.some(paper => paper.kind === 'health'), person.needsHealth);
    }
  }
  assert.equal(seen.size, travelStories.length);
  assert([...storiesByProfile.values()].every(options => options.size > 1));
  assert(makeQueue('infinite', 0, 210, true, true, 0, 5).every(person => !person.tripPurpose));
});

test('day bulletins change audits, preserve the draw and open with a solvable contrast', () => {
  const seen = new Set<string>();
  for (let day = 0; day < 48; day++) {
    const shift = createShift('infinite', day, 210, 180, initialCareer(), 0);
    const rules = rulesForShift(shift);
    const queue = queueForShift(shift);
    assert.deepEqual(queueForShift(shift), queue);
    assert.equal(rulesForShift({ ...shift, rosterVersion: 8 }).event, undefined);

    if (!rules.event) {
      seen.add('normal');
      continue;
    }

    const event = rules.event;
    seen.add(event.kind);
    const firstTwo = queue.slice(0, 2);
    const allowed = firstTwo.find(candidate => !violations(candidate, rules).length);
    assert(allowed);
    const denied = firstTwo.find(candidate => candidate !== allowed)!;
    if (event.kind === 'cancelled-lot') {
      const allowedManifest = allowed.papers.find(paper => paper.kind === 'cargo');
      const deniedManifest = denied.papers.find(paper => paper.kind === 'cargo');
      assert.notEqual(paperValue(allowedManifest, 'lot'), event.lot);
      assert.equal(paperValue(deniedManifest, 'lot'), event.lot);
      assert.equal(paperValue(deniedManifest, 'signature'), 'Homologado');
      assert.deepEqual(violations(denied, rules), ['cargo']);
      assert.deepEqual(violations(denied, { ...rules, event: undefined }), []);
    } else {
      const protocol = availablePapers(allowed, true).find(paper => paper.kind === 'renewal');
      assert(protocol);
      assert.equal(paperValue(protocol, 'number'), paperValue(allowed.papers[0], 'number'));
      assert.deepEqual(violations(allowed, { ...rules, event: undefined }), ['expired']);
      assert.deepEqual(violations(denied, rules), ['expired']);
      if (allowed.extra) {
        assert.equal(assess(shift, allowed, 'allow', '').correct, false);
        assert.equal(assess({ ...shift, questioned: true }, allowed, 'allow', '').correct, true);
      }
    }
  }
  assert.equal(seen.size, 3);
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

test('a saved paused turn keeps its inspection and rejects decisions until resumed', () => {
  const career = initialCareer();
  const shift = createShift('campaign', 0, 1, 600, career, 1000);
  shift.pausedAt = 3000;
  shift.slots = ['passport', 'visa'];
  shift.inspection = { armed: 'allow', stamped: 'allow', reason: '' };
  let value = '';
  const storage = { getItem: () => value, setItem: (_key: string, serialized: string) => { value = serialized; } } as Storage;
  assert.equal(writeSave(storage, { version: 1, career, shift }), true);
  const restored = readSave(storage).shift!;
  assert.deepEqual(restored, shift);
  assert.equal(recordDecision(restored, queueForShift(restored), 'allow', '', 800_000), undefined);
  assert.equal(restored.end, null);
  assert.deepEqual(restored.decisions, []);
});
