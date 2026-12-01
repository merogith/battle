import assert from 'node:assert/strict';
import test from 'node:test';
import { ClassicChoiceError, ClassicSimulation } from '../../../../scripts/competitive/classic-simulation.mjs';

const hp = 192;
const move = (slot = 0) => ({ kind: 'move', slot });
const swap = slot => ({ kind: 'switch', slot });

function mon(name, moves = ['Splash'], overrides = {}) {
  return {
    name, maxHp: hp, currentHp: hp,
    moves: moves.map(name => ({ name, pp: 5, maxPp: 8 })),
    ...overrides,
  };
}

function start(moves, { player = {}, foe = mon('Mew'), reserve, foeReserve, seed = 14 } = {}) {
  return new ClassicSimulation({
    seed,
    playerParty: [
      mon('Mew', moves, { stats: { spe: 200 }, ...player }),
      ...(reserve ? [reserve] : []),
    ],
    foeParty: [foe, ...(foeReserve ? [foeReserve] : [])],
  });
}

function turn(battle, first = move(), second = move()) {
  battle.choose('p1', first);
  return battle.choose('p2', second);
}

function protocol(view, pattern) {
  assert.ok(view.events.some(event => pattern.test(event.protocol)), pattern.source);
}

for (const name of ['Ally Switch', 'Aromatic Mist', 'Coaching', 'Dragon Cheer', 'Follow Me',
  'Helping Hand', 'Rage Powder', 'Spotlight']) {
  test(`${name} has no ally or redirection target in singles`, () => {
    const view = turn(start([name], { reserve: mon('Pikachu') }));
    protocol(view, /\|-(?:fail|notarget)\|p1a:/);
    assert.equal(view.player[0].active, true);
    assert.equal(view.player[1].active, false);
    assert.equal(view.player[0].moves[0].pp, 4);
    assert.ok(Object.values(view.player[0].stages).every(stage => stage === 0));
    assert.ok(Object.values(view.foe[0].stages).every(stage => stage === 0));
  });
}

for (const name of ['After You', 'Quash']) {
  test(`${name} cannot reschedule an opponent that has already moved`, () => {
    const view = turn(start([name], { foe: mon('Sceptile', ['Splash'], { stats: { spe: 240 } }) }));
    protocol(view, /\|-fail\|p1a:/);
    assert.equal(view.player[0].moves[0].pp, 4);
    assert.equal(view.foe[0].moves[0].pp, 4);
  });
}

test('Decorate boosts the targeted foe in singles', () => {
  const { player, foe } = turn(start(['Decorate']));
  assert.equal(foe[0].stages.atk, 2);
  assert.equal(foe[0].stages.spa, 2);
  assert.equal(player[0].stages.atk, 0);
});

test('Corrosive Gas makes the adjacent foe lose its held item', () => {
  const { player, foe } = turn(start(['Corrosive Gas'], {
    player: { item: 'Focus Sash' }, foe: mon('Mew', ['Splash'], { item: 'Life Orb' }),
  }));
  assert.equal(player[0].item, 'Focus Sash');
  assert.equal(foe[0].item, null);
});

test('Crafty Shield blocks an opposing status move for its turn', () => {
  const battle = start(['Crafty Shield', 'Splash'], { foe: mon('Mew', ['Glare']) });
  const shielded = turn(battle);
  assert.equal(shielded.player[0].status, null);
  protocol(shielded, /\|-activate\|.*Crafty Shield/);
  assert.equal(turn(battle, move(1)).player[0].status, 'PAR');
});

test('Mat Block prevents attack damage only on the first active turn', () => {
  const battle = start(['Mat Block'], { foe: mon('Mew', ['Tackle']) });
  const blocked = turn(battle);
  assert.equal(blocked.player[0].hp, hp);
  protocol(blocked, /\|-activate\|.*Mat Block/);
  assert.ok(turn(battle).player[0].hp < hp);
});

test('Dark Void can put the foe to sleep when used by Darkrai only', () => {
  const rejected = turn(start(['Dark Void']));
  protocol(rejected, /\|-fail\|p1a:/);
  assert.equal(rejected.foe[0].status, null);
  assert.equal(turn(start(['Dark Void'], { player: { name: 'Darkrai' }, seed: 1 })).foe[0].status, 'SLP');
});

test('Disable changes the request and prevents selecting the last-used move', () => {
  const battle = start(['Splash', 'Disable'], { foe: mon('Mew', ['Tackle', 'Splash']) });
  turn(battle);
  const disabled = turn(battle, move(1), move(1));
  assert.equal(disabled.requests.p2.moves[0].disabled, true);
  assert.equal(disabled.requests.p2.moves[1].disabled, false);
  assert.throws(() => battle.choose('p2', move()), ClassicChoiceError);
});

test('Doodle copies the foe’s ability onto its user', () => {
  const { player, foe } = turn(start(['Doodle'], {
    player: { ability: 'Synchronize' }, foe: mon('Klefki', ['Splash'], { ability: 'Prankster' }),
  }));
  assert.equal(player[0].ability, 'Prankster');
  assert.equal(foe[0].ability, 'Prankster');
});

for (const [name, attack] of [['Electrify', 'Flamethrower'], ['Ion Deluge', 'Tackle']]) {
  test(`${name} changes the opposing attack to Electric for the turn`, () => {
    const battle = start([name, 'Splash'], { player: { name: 'Sandslash' }, foe: mon('Mew', [attack]) });
    const changed = turn(battle);
    assert.equal(changed.player[0].hp, hp);
    protocol(changed, /\|-immune\|p1a:/);
    assert.ok(turn(battle, move(1)).player[0].hp < hp);
  });
}

test('Fairy Lock closes both switch menus for exactly one turn', () => {
  const battle = start(['Fairy Lock', 'Splash'], { reserve: mon('Pikachu'), foeReserve: mon('Psyduck') });
  const locked = turn(battle);
  assert.deepEqual(locked.requests.p1.switches, []);
  assert.deepEqual(locked.requests.p2.switches, []);
  assert.throws(() => battle.choose('p1', swap(1)), ClassicChoiceError);
  const open = turn(battle, move(1));
  assert.deepEqual(open.requests.p1.switches, [1]);
  assert.deepEqual(open.requests.p2.switches, [1]);
});

for (const name of ['Floral Healing', 'Heal Pulse']) {
  test(`${name} restores half the targeted foe’s maximum HP in singles`, () => {
    const { player, foe } = turn(start([name], { foe: mon('Mew', ['Splash'], { currentHp: 48 }) }));
    assert.equal(foe[0].hp, 144);
    assert.equal(player[0].hp, hp);
  });
}

test('Flower Shield raises Defense of both active Grass Pokémon', () => {
  const { player, foe } = turn(start(['Flower Shield'], { player: { name: 'Venusaur' }, foe: mon('Tropius') }));
  assert.equal(player[0].stages.def, 1);
  assert.equal(foe[0].stages.def, 1);
});

test('Rototiller boosts grounded Grass Pokémon and skips airborne Grass Pokémon', () => {
  const { player, foe } = turn(start(['Rototiller'], { player: { name: 'Venusaur' }, foe: mon('Tropius') }));
  assert.equal(player[0].stages.atk, 1);
  assert.equal(player[0].stages.spa, 1);
  assert.equal(foe[0].stages.atk, 0);
  assert.equal(foe[0].stages.spa, 0);
});

for (const [name, stats] of [['Gear Up', ['atk', 'spa']], ['Magnetic Flux', ['def', 'spd']]]) {
  test(`${name} boosts its active Plus or Minus user`, () => {
    const boosted = turn(start([name], { player: { name: 'Plusle', ability: 'Plus' } }));
    const plain = turn(start([name], { player: { ability: 'Synchronize' } }));
    for (const stat of stats) {
      assert.equal(boosted.player[0].stages[stat], 1);
      assert.equal(plain.player[0].stages[stat], 0);
      assert.equal(boosted.foe[0].stages[stat], 0);
    }
  });
}

for (const name of ['Healing Wish', 'Lunar Dance']) {
  test(`${name} heals the incoming Pokémon after a saved forced replacement`, () => {
    const battle = start([name], { reserve: mon('Pikachu', ['Tackle'], { currentHp: 44, status: 'BRN' }) });
    const pending = turn(battle);
    assert.equal(pending.phase, 'replace');
    assert.equal(pending.player[0].hp, 0);
    const restored = ClassicSimulation.fromSnapshot(battle.snapshot());
    const healed = battle.choose('p1', swap(1));
    assert.deepEqual(restored.choose('p1', swap(1)), healed);
    assert.equal(healed.player[1].hp, hp);
    assert.equal(healed.player[1].status, null);
    assert.equal(healed.player[1].moves[0].pp, name === 'Lunar Dance' ? 8 : 5);
  });
}

test('Laser Focus makes the next attack critical and then expires', () => {
  const battle = start(['Laser Focus', 'Tackle']);
  turn(battle);
  const critical = turn(battle, move(1));
  protocol(critical, /\|-crit\|p2a:/);
  assert.equal(battle.battle.p1.active[0].volatiles.laserfocus, undefined);
});

test('Nightmare takes a quarter of max HP at the end of a sleeping target’s turn', () => {
  const sleeping = mon('Mew', ['Splash'], { status: 'SLP', sleepDuration: 5 });
  const affected = turn(start(['Nightmare'], { foe: sleeping }));
  assert.equal(affected.foe[0].hp, 144);
  protocol(affected, /\|-damage\|p2a:.*Nightmare/);
  assert.equal(turn(start(['Nightmare'])).foe[0].hp, hp);
});

test('Powder stops a Fire move and damages the coated Pokémon instead', () => {
  const { player, foe } = turn(start(['Powder'], { foe: mon('Mew', ['Flamethrower']) }));
  assert.equal(foe[0].hp, 144);
  assert.equal(player[0].hp, hp);
});

test('Recycle brings back the Berry that was consumed', () => {
  const battle = start(['Splash', 'Recycle'], { player: { currentHp: 90, item: 'Sitrus Berry' } });
  assert.equal(turn(battle).player[0].item, null);
  assert.equal(turn(battle, move(1)).player[0].item, 'Sitrus Berry');
});

for (const name of ['Switcheroo', 'Trick']) {
  test(`${name} swaps both held items`, () => {
    const { player, foe } = turn(start([name], {
      player: { item: 'Focus Sash' }, foe: mon('Mew', ['Splash'], { item: 'Expert Belt' }),
    }));
    assert.equal(player[0].item, 'Expert Belt');
    assert.equal(foe[0].item, 'Focus Sash');
  });
}

test('Venom Drench lowers three stats only on a poisoned opponent', () => {
  const poisoned = turn(start(['Venom Drench'], { foe: mon('Mew', ['Splash'], { status: 'PSN' }) }));
  const plain = turn(start(['Venom Drench']));
  for (const stat of ['atk', 'spa', 'spe']) {
    assert.equal(poisoned.foe[0].stages[stat], -1);
    assert.equal(plain.foe[0].stages[stat], 0);
  }
});
