// Fixed-seed, headless comparison of two simple policies. No UI, undo or retries.
// Run from the repository root with node scripts/debug/north-road-balance.mjs.
import { readFileSync } from 'node:fs';
import { starters, recruits, difficulty, createBattle, resolve, front, multiplier } from '../../data/story/first-badge/combat.js';

const file = name => JSON.parse(readFileSync('data/' + name + '.json', 'utf8'));
const data = { species: file('species')[9], chart: file('type-chart') };
const count = 48;
const seeds = Array.from({length: count}, (_, i) => (1 + 59 * i) % 256);

function partyFor(seed, difficulty, route, fight, prepared) {
  const bridge = route === 'rescue';
  const bakery = fight === 5;
  const names = [starters(seed)[bakery && bridge ? 1 : 0], bridge ? 'Drilbur' : 'Electrike', recruits(seed)[bakery ? 1 : 0]];
  const items = !prepared ? ['Sitrus Berry', 'Focus Sash', 'Expert Belt']
    : bakery ? ['Eviolite', 'Expert Belt', 'Focus Sash'] : ['Sitrus Berry', 'Eviolite', 'Focus Sash'];
  const party = names.map((name, i) => ({name, item: items[i], style: prepared ? 'solid' : 'swift'}));
  return {seed, difficulty, route, fight, rival: true, party, lead: prepared && bakery && bridge ? 0 : 1};
}

function action(view, run, prepared) {
  const r = view.requests.p1;
  if (r.phase === 'replace') return {kind: 'switch', slot: r.switches[0]};
  const self = front(view.player), target = front(view.foe);
  const score = m => {
    if (m.id === 'fakeout' && !self.fakeOutOk) return -1;
    const power = m.category === 'Physical' ? self.stats.atk : self.stats.spa;
    return m.power * multiplier(m, target, data) * power * (self.types.includes(m.type) ? 1.5 : 1);
  };
  const moves = r.moves.filter(m => !m.disabled);
  let move;
  if (prepared) {
    if (run.fight === 4 && view.turn === 2) move = moves.find(m => m.id === 'swordsdance');
    if ((run.fight === 4 && view.turn <= 2) || target.name === 'Bronzor') move ??= moves.find(m => m.id === 'snarl');
    if (target.name === 'Cubone' && self.name === 'Electrike' && r.switches.includes(0)) return {kind: 'switch', slot: 0};
  }
  move ??= moves.sort((a,b) => score(b) - score(a))[0];
  return {kind:'move', slot:move.slot};
}

function play(run, prepared) {
  const sim = createBattle(run, run.fight, data);
  let view = sim.view();
  for (let n = 0; n < 100; n++) {
    view = resolve(sim, action(view, run, prepared), run, run.fight, data);
    if (view.phase === 'ended') return view.winner === 'p1';
  }
  throw Error('Encounter exceeded 100 commands at seed ' + run.seed);
}

console.log('Encounter,mode,policy,bridge wins,spillway wins,seeds per route');
for (const fight of [4,5]) {
  for (let mode = 0; mode < difficulty.length; mode++) {
    for (const prepared of [false,true]) {
      const wins = ['rescue','sluice'].map(route => seeds.filter(seed =>
        play(partyFor(seed, mode, route, fight, prepared), prepared)).length);
      console.log([fight === 4 ? 'Raid' : 'Bakery', difficulty[mode], prepared ? 'Prepared' : 'Attack', ...wins, count].join(','));
    }
  }
}
