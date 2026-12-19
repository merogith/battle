import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const path = 'data/story/field-journey.js';
const host = {};
if (existsSync(path)) runInNewContext(readFileSync(path, 'utf8'), host);
const field = host.FieldJourney;

test('a practice prediction distinguishes immunities, resistance and ordinary damage', () => {
    assert.equal(field.prediction(0), 0);
    assert.equal(field.prediction(0.5), 1);
    assert.equal(field.prediction(1), 2);
    assert.equal(field.prediction(2), 3);
    assert.equal(field.prediction(4), 3);
});
test('only valid unfinished shutter positions can resume and a committed road clears its inspection', () => {
    const run = { fieldJourney: field.start(33) };
    run.fieldJourney.approach = {stage:'signal', aim:2};
    assert.equal(field.restore(run.fieldJourney).approach.aim, 2);
    const finished = field.arrive(run,1,'pass',{},null);
    assert.equal(finished.approach, undefined);
    assert.equal(field.restore({...finished,approach:{stage:'signal',aim:0}}).approach, undefined);
    assert.equal(field.restore({...run.fieldJourney,approach:{stage:'commit',aim:8}}).approach, undefined);
});
test('new adventures receive their own field record, old adventures stay on their route', () => {
    assert.ok(field, 'field journey module loads');
    const echo = { ending: 'remember', mark: 'lantern' };
    const f = field.start(0, echo);
    assert.equal(f.echo.mark, 'lantern');
    echo.mark = 'unknown';
    assert.equal(f.echo.mark, 'lantern');
    assert.equal(field.restore(null), null);
    assert.equal(field.restore({ version: 99 }), null);
    assert.equal(field.start(9, { mark: 'unknown' }).echo, null);
    assert.equal(field.restore(JSON.parse(JSON.stringify(f))).echo.ending, 'remember');
});

test('the shutter puzzle is repeatable and has a visible answer on every tide', () => {
    assert.ok(field);
    const targets = new Set();
    for (let i = 0; i < 50; i++) {
        const f = field.start(i);
        const first = field.signal(f);
        assert.equal(first, field.signal(field.restore(JSON.parse(JSON.stringify(f)))));
        assert.ok([0,1,2].includes(first));
        targets.add(first);
    }
    assert.equal(targets.size, 3);
});

test('a later shared discovery changes camp conversation without rewriting another partner’s memory', () => {
    const run = { fieldJourney:field.start(42) };
    const lead = { id:'a' }, friend = { id:'b' };
    run.fieldJourney=field.arrive(run,1,'help',{aligned:true},lead);
    assert.match(field.memory(run.fieldJourney,lead),/Iona/);
    assert.doesNotMatch(field.memory(run.fieldJourney,lead),/far bank/);
    run.fieldJourney=field.arrive(run,2,'scout',{aligned:true},friend);
    run.fieldJourney=field.arrive(run,5,'help',{aligned:true},lead);
    assert.match(field.memory(run.fieldJourney,lead),/boardwalk/);
    assert.match(field.memory(run.fieldJourney,friend),/lift/);
    run.fieldJourney=field.arrive(run,8,'pass',{aligned:false},lead);
    assert.match(field.memory(run.fieldJourney,lead),/boardwalk/);
});
test('a bonded memory stays with the individual after evolution and is never attributed to a replacement', () => {
    assert.ok(field);
    const run = { fieldJourney: field.start(42), team: [{ id:'one',name:'Rolycoly' }] };
    const next = field.arrive(run, 1, 'help', { aligned:true }, run.team[0]);
    assert.notEqual(next,run.fieldJourney);
    run.fieldJourney = next;
    assert.match(field.memory(next, { id:'one', name:'Carkol' }), /Iona/);
    assert.equal(field.memory(next, { id:'two',name:'Rolycoly' }), '');
    assert.equal(field.trace(run,'forget').mark,'lantern');
    assert.equal(field.trace(run,'remember').ending,'remember');
    assert.equal(field.trace(run,''),null);
    assert.equal(field.trace({fieldJourney:field.start(9)},'remember'),null);
});

test('finding the trail changes the approach without weakening the one-throw challenge', () => {
    assert.ok(field);
    const f = field.start(94);
    const run = { fieldJourney:f, storyDifficulty:'normal' };
    assert.equal(field.catchRate(run, 'Suicune'), 0.30);
    f.trail = { species:'Suicune', located:true };
    assert.equal(field.catchRate(run, 'Suicune'), 0.45);
    assert.equal(field.catchRate(run,'Zapdos'), 0.30);
    run.storyDifficulty='challenge';
    assert.equal(field.catchRate(run,'Suicune'), 0.30);
    assert.equal(field.catchRate({},'Suicune'), 0.30);
});

test('only eligible creatures leave a trail and the clues do not depend on world RNG', () => {
    assert.ok(field);
    const f=field.start(0);
    assert.equal(field.quarry(f, []), null);
    const species = ['Moltres','Suicune','Regice'];
    const first = field.quarry(f, species);
    assert.ok(species.includes(first));
    assert.equal(first,field.quarry(f,species));
    assert.equal(field.quarry(f,['Regice']),'Regice');
    assert.equal(field.quarry(null,species),null);
});

test('the first observation changes with the animal and names no other partner', () => {
    assert.ok(field);
    assert.notEqual(field.firstGesture('Flittle','Psychic'), field.firstGesture('Geodude','Rock'));
    assert.notEqual(field.firstGesture('Applin','Grass'), field.firstGesture('Beldum','Steel'));
});
