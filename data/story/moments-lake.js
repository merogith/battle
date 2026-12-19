// Iona's night mail, from the school darkroom to the uphill sorting depot.
// Art is a pure projection of the choice history. No player strings enter the SVG.
(function (root) {
  'use strict';
  const ink = '#15283e', blue = '#367796', sea = '#65d5ce', paper = '#fff2cd',
    amber = '#ffc465', red = '#ee7657', wood = '#975e48', dark = '#0c1a31';
  const shape = (d, fill, stroke = 'none', w = 2) =>
    '<path d="' + d + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + w + '"/>';
  const stroke = (d, color = paper, w = 2) => shape(d, 'none', color, w);
  const box = (x, y, w, h, color, r = 0) =>
    '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + r + '" fill="' + color + '"/>';
  const dot = (x, y, r, color) =>
    '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + color + '"/>';
  const at = (x, y, art, transform = '') =>
    '<g transform="translate(' + x + ' ' + y + ') ' + transform + '">' + art + '</g>';
  const glint = shape('M0 -9 L2 -2 7 0 2 2 0 9 -2 2 -7 0 -2 -2Z', paper);
  const letter = box(-14, -9, 28, 18, paper, 2) + stroke('M-14 -8 L0 2 14 -8', wood) + dot(0, 2, 3, red);
  const row = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
  const places = ['left', 'middle', 'right'];

  // Each negative has its own silhouette. The translucent seal fits the bird exactly.
  const stamps = [
    'M-23 -12 Q-8 -11 0 -1 Q10 -15 23 -12 L15 1 4 5 7 14 0 11 -7 14 -4 5 -15 1Z',
    'M0 -18 L5 -6 19 -6 9 3 12 17 0 10 -12 17 -9 3 -19 -6 -5 -6Z',
    'M0 16 C-38 -9 -12 -24 0 -11 C12 -24 38 -9 0 16Z'
  ];
  function prints(bird, lit, pick, revealed) {
    return stroke('M0 5 Q160 22 320 5', paper) + row(3, i => {
      const match = i === bird && pick === i, wrong = pick === i && i !== bird;
      const symbol = at(0, 38, shape(stamps[(i + 3 - bird) % 3], match ? amber : paper));
      const image = dot(-9, 29, 8, ink) + dot(10, 30, 8, ink) +
        shape('M-22 60 V49 Q-9 31 0 47 Q12 32 22 50 V60Z', ink) + at(0, 51, letter, 'scale(.6)');
      return at(66 + i * 94, i === 1 ? 13 : 10,
        box(-34, 0, 68, 84, wrong ? red : match ? amber : paper, 2) +
        box(-29, 5, 58, 60, match && revealed ? sea : lit ? blue : ink) +
        (match && revealed ? image : lit ? symbol : '') +
        box(-4, -7, 8, 17, wood, 2) +
        (match ? at(25, 62, dot(0, 0, 16, amber) + dot(0, 0, 13, blue) + at(-3, -3, glint)) : ''),
        i === 0 ? 'rotate(4)' : i === 2 ? 'rotate(-5)' : '');
    });
  }

  function school(ctx, path) {
    const bird = ctx.seed % 3, side = places[bird];
    if (!path.length) {
      const choices = [['light', 'Lift the darkroom shade']];
      if (ctx.prior[5] === 'seal') choices.push(['seal', 'Fit the bird seal']);
      else if (ctx.road === 'help') choices.push(['class', 'Ask the student to point it out']);
      else if (ctx.road === 'scout') choices.push(['trees', 'Match the trees you mapped']);
      return { text: 'Three school prints hang back to front. The envelope says “For Iona” beside a tiny bird.',
        choices, art: prints(bird, false, -1) };
    }
    const pick = places.indexOf(path[1]);
    if (path[0] === 'light' && path.length === 1) {
      return { text: 'Light picks out three watermarks. Which print bears Iona’s bird?',
        choices: places.map(key => [key, 'Take the ' + key + ' print']), art: prints(bird, true, -1) };
    }
    if (path[0] === 'light' && pick !== bird && path.length === 2) {
      return { text: 'A sports day photo. Through the thin paper you spot two spread wings on the ' + side + ' print.',
        choices: [['swap', 'Take the ' + side + ' print']], art: prints(bird, true, pick) };
    }
    const done = path.includes('peel'), art = prints(bird, true, bird, done);
    if (!done) return { text: 'The bird print has a silver bulge under its backing. A loose corner catches on your thumb.',
      choices: [['peel', 'Peel back the paper']], art };
    return { text: 'Out slips a pocket mirror. In the photo you and Iona share a desk. ' + ctx.lead +
      ' sleeps between you. It was taken six years before you met.', done: 'mirror', art };
  }

  // Follow the moving cone of light. Getting spotted at either bend costs a recovery action.
  function woods(leftLit, bend, signal, home) {
    const pine = shape('M-6 0 V-80 H6 V0Z', wood) +
      shape('M0 -104 L-22 -63 H-12 L-31 -26 H31 L12 -63 H22Z', '#25656a', ink) +
      stroke('M-21 -63 L0 -104 5 -92 M-30 -26 L-13 -60', sea);
    const cart = home ? box(-25, 0, 50, 19, red, 3) + dot(-15, 21, 6, dark) + dot(15, 21, 6, dark) +
      at(0, -2, letter) + stroke('M-22 0 V-18 H-9', amber, 3) + dot(-9, -18, 5, amber) :
      dot(0, -17, 12, dark) + box(-14, -25, 28, 4, red, 2) +
      shape('M-10 -10 L-30 4 -23 10 -14 5 -19 25 19 25 14 5 23 10 30 4 10 -10Z', red, ink) +
      at(0, 5, letter, 'scale(.68)') + dot(leftLit ? -25 : 25, 6, 6, amber);
    return shape('M141 24 H179 L266 110 H54Z', '#79604d') +
      row(6, i => at([104,216,66,254,21,299][i], 49 + Math.floor(i / 2) * 30 + bend * 6, pine)) +
      (home ? '' : shape(leftLit ? 'M139 40 L4 91 135 110Z' : 'M181 40 L182 110 316 91Z', '#ffd66775')) +
      at(160, 39, cart, home ? 'scale(1.65)' : bend ? 'scale(1.15)' : 'scale(.8)') +
      (signal ? at(106, 76, glint) + at(120, 63, glint) : '') +
      (home ? box(196, 60, 19, 27, red) + stroke('M193 59 H218 M193 87 H218', paper, 5) +
        stroke('M208 75 Q240 73 248 103', red, 3) : '');
  }

  function track(ctx, path) {
    const leftLit = Boolean(ctx.seed & 1);
    const safe = leftLit ? 'right' : 'left';
    const flash = path[0] === 'flash';
    const caught = !flash && path[0] !== safe;
    const bend = path.length > 0;
    const dash = path[caught ? 2 : 1];
    const trapped = !flash && dash === safe;
    const home = flash ? path.length === 2 : Boolean(dash && (!trapped || path.includes('free')));
    const art = woods(bend ? !leftLit : leftLit, bend, flash || path[1] === 'still', home) +
      (trapped && !home ? stroke('M165 53 C252 47 199 92 288 79', red, 5) : '');
    if (home) return { text: 'A clockwork cart in a courier’s coat! A spool of red silk rolls out of one sleeve. The thread trails away toward Reedmarket.',
      done: 'spool', art };
    if (trapped) return { text: 'The courier swerves in the light. A red sleeve catches in the hedge and starts to unravel.',
      choices: [['free', 'Untangle the sleeve']], art };
    if (flash) return { text: ctx.lead + ' nudges your mirror twice. The courier answers with two flashes. The second barely glows.',
      choices: [['follow', 'Catch up at the ditch']], art };
    if (bend && caught && path.length === 1) return { text: 'The beam catches you. The courier stops so suddenly you hear the wheels skid.',
      choices: [['still', 'Crouch and hold still']], art };
    const choices = [['left', 'Slip left'], ['right', 'Slip right']];
    if (!bend && ctx.prior[6] === 'mirror') choices.push(['flash', 'Signal with the mirror']);
    return { text: bend ? 'At the bend the beam swings ' + safe + '. One last dash through the shade.' :
      'A courier with Iona’s bag keeps looking back. The lamp sweeps ' + (leftLit ? 'left' : 'right') + '. Follow in the shadows.',
      choices, art };
  }

  const lamp = stroke('M-8 -9 Q-11 -33 0 -33 Q11 -33 8 -9', amber, 3) +
    box(-13, -19, 26, 34, amber, 7) + shape('M0 10 Q-11 7 0 -14 Q11 7 0 10Z', paper) +
    stroke('M-14 -20 H14 M-15 17 H15', ink, 5);
  const bun = shape('M-24 8 C-26 -21 20 -26 24 6 Q14 21 -24 8Z', amber, wood, 3) +
    stroke('M-13 -6 L-8 1 M-4 -11 L1 -4 M5 -12 L10 -5', paper, 3);
  function bakery(job, purchase) {
    const up = Boolean(job);
    const roof = row(9, i => at(25 * i, 0,
      shape('M0 0 H25 V23 Q13 36 0 23Z', i % 2 ? paper : red))) +
      (job === 'mend' ? stroke('M201 6 l-4 9 m13 -8 l-4 9 m13 -8 l-4 9', ink, 3) :
        shape('M223 9 L197 12 211 15 195 19 223 18Z', ink));
    return box(51, 8, 8, 98, wood) + box(262, 8, 8, 98, wood) +
      box(31, 82, 258, 22, wood, 3) + box(28, 79, 264, 7, amber, 2) +
      at(111, 63, lamp) + at(208, 65, bun) +
      at(48, 3, roof, up ? '' : 'rotate(8)') +
      (job === 'hold' ? stroke('M281 100 L250 32', paper, 5) : '') +
      (purchase && purchase !== 'bun' ? at(138, 50, glint) : '') +
      (purchase && purchase !== 'lamp' ? at(235, 50, glint) : '');
  }

  function market(ctx, path) {
    const [job, purchase] = path, art = bakery(job, purchase);
    if (!job) {
      const choices = [['hold', 'Prop up the awning']];
      if (ctx.prior[7] === 'spool') choices.push(['mend', 'Stitch it with red silk']);
      else if (ctx.road === 'help') choices.push(['mend', 'Borrow a warden’s needle']);
      else if (ctx.road === 'scout') choices.push(['mend', 'Patch it with bell cord']);
      return { text: 'A gust tears the bakery awning. “Hold it up while I pack and take your pick.”' +
        (ctx.prior[7] === 'spool' ? ' The baker spots your silk. “Mend it for me and take both.”' : ''),
        choices, art };
    }
    if (!purchase) {
      const choices = [['lamp', 'Take the lamp'], ['bun', 'Take the bun']];
      if (job === 'mend') choices.push(['both', 'Pack both']);
      return { text: '“Something under the jetty stole the night mail. This lamp might help you spot it. A seed bun might coax it out.”',
        choices, art };
    }
    const pack = purchase === 'lamp' ? 'The lamp lights up a name scratched in its base.' :
      purchase === 'bun' ? 'The bun comes wrapped in a page from the order book.' : 'The baker wraps the bun and ties it to the lamp.';
    return { text: pack + ' “Iona used to buy two of everything. Said the other one was for you.”',
      done: purchase, art };
  }

  // A taut line digs into the swimmer. Lifting its weight gives the knot slack.
  function jetty(action, supported, tight, result) {
    const y = result ? 57 : supported ? 66 : 83;
    const visible = Boolean(action);
    const diver = shape('M-13 9 L-39 14 -33 3 -39 -10 -13 -5Z', sea, ink) +
      shape('M-24 -5 Q-17 -25 -7 -12 Q-3 -31 5 -11 Q26 -9 21 5 Q6 23 -21 11Z', '#89dee0', ink) +
      dot(8, -1, 4, ink) + dot(9, -2, 1, paper) + shape('M14 3 L29 6 13 9Z', amber);
    return box(0, 52, 320, 58, '#175672') +
      row(4, i => box(24 + i * 87, 18, 12, 92, wood) + box(24 + i * 87, 26, 4, 84, amber)) +
      box(0, 12, 320, 12, wood) + row(12, i => box(i * 28, 7, 26, 7, amber, 2)) +
      (action === 'lamp' || action === 'picnic' ? shape('M75 26 L81 110 H274Z', '#ffec9c42') + at(75, 38, lamp, 'scale(.65)') : '') +
      (!result && (action === 'lamp' || action === 'picnic') ? at(237, 82, buoy, 'scale(.85)') : '') +
      (action === 'bun' || action === 'picnic' ? at(185, 49, bun, 'scale(.44)') : '') +
      stroke('M0 52 H55 l15 2 h38 m16 0 h34 m22 -2 h56 l8 3 h78', sea) +
      (!result && visible ? stroke('M210 27 Q' + (supported ? '212 84' : '171 51') + ' 137 ' + y, tight ? red : paper, 3) : '') +
      (visible ? at(144, y, diver + (result ? '' :
        stroke(supported ? 'M-12 -14 C-49 -14 -42 29 -15 20' : 'M-18 -9 Q-13 -1 -20 11', tight ? red : paper, 4))) :
        dot(131, 84, 5, sea) + dot(149, 73, 4, sea) + dot(142, 56, 6, paper)) +
      (result === 'ring' ? at(240, 62, buoy) : result === 'line' ? at(240, 63, coil) : '');
  }

  const buoy = dot(0, 0, 17, red) + stroke('M0 -16 V16 M-16 0 H16', paper, 8) + dot(0, 0, 8, blue);
  const coil = row(3, i => at(0, i * 5, stroke('M-17 0 A17 7 0 1 1 17 0 A17 7 0 1 1 -17 0', amber, 3)));

  function lakeside(ctx, path) {
    const item = ctx.prior[8], method = path[0];
    const bait = method === 'picnic' || method === 'bun';
    const light = method === 'picnic' || method === 'lamp';
    const supported = bait || path.includes('lift');
    const tight = path.includes('pull') && !supported;
    const done = path.includes('loosen') ? 'line' : path.includes('cut') || path.includes('float') ? 'ring' : '';
    const art = jetty(method, supported, tight, done);
    if (!method) {
      const choices = [['reach', 'Feel along the line']];
      if (item === 'lamp' || item === 'both') choices.push(['lamp', 'Shine the lamp below']);
      if (item === 'bun' || item === 'both') choices.push(['bun', 'Scatter crumbs']);
      if (item === 'both') choices.push(['picnic', 'Float crumbs in the light']);
      return { text: 'Two bubbles rise under the boards. A fishing line jerks hard enough to shake the jetty.',
        choices, art, cols: choices.length === 4 ? 2 : 1 };
    }
    if (done) {
      const rescue = done === 'line' ? 'You coil the line.' : path.includes('float') ?
        'The ring lifts the swimmer free. You reel it back.' : 'A deckhand trades you a life ring for the broken line.';
      return { text: rescue + ' The diver spits out two tickets for tonight’s ferry. Same seats, twenty years apart.', done, art };
    }
    if (supported) {
      const choices = [['loosen', 'Slip the loop off']];
      if (light) choices.push(['float', 'Lift with the life ring']);
      return { text: bait ? 'A little diver rises for crumbs. A loop of fishing line slips loose around its tail.' +
        (light ? ' Your lamp also reveals a life ring.' : '') : 'You lift the diver. A loop hangs free under its tail.',
        choices, art };
    }
    if (light) return { text: 'The lamp picks out a knot around a little diver’s tail. A life ring bobs against a post beside it.',
      choices: [['float', 'Lift with the life ring'], ['lift', 'Lift the swimmer by hand']], art };
    const choices = [['lift', 'Lift the swimmer'], ['cut', 'Snip the line']];
    if (!tight) choices.push(['pull', 'Tug the knot']);
    return { text: tight ? 'The loop draws tight. Lift the swimmer to take its weight off the line, or cut it loose.' :
      'Your fingers brush a little diver’s tail, caught in the line. A tight knot digs into its scales.', choices, art };
  }

  // Three buoys, one buoy of wind drift. A wide ring covers an adjacent lane.
  function crossing(wind, rig, aim, rescued, ashore) {
    const center = 160;
    const target = rescued ? center : center + (places.indexOf(aim) - 1 + wind) * 55;
    const sailor = dot(0, -6, 9, amber) + box(-11, -16, 20, 6, paper, 3) +
      shape('M-13 12 V3 Q0 -5 13 3 V12Z', red) + stroke('M9 5 L20 -10', paper, 5);
    const flag = stroke('M160 35 V5', paper, 3) + at(160, 6,
      shape('M1 0 L54 2 43 9 54 15 1 17Z', red) + stroke('M14 1 V16 M26 1 V16', paper, 6),
      'scale(' + wind + ' 1)');
    return box(0, 40, 320, 70, '#1b5674') +
      shape('M10 28 H90 L78 45 H25Z', blue, ink) + box(25, 10, 48, 18, paper) +
      row(3, i => box(31 + i * 14, 14, 9, 8, ink)) + at(50, 37, letter, 'scale(.6)') +
      flag + row(3, i => at(105 + i * 55, 66, dot(0, 0, 6, amber) + stroke('M-12 5 H12', sea))) +
      at(ashore ? 262 : 160, ashore ? 78 : 48, sailor) +
      stroke('M18 57 H58 M64 81 H98 M191 84 H228 M235 52 H311', sea) +
      shape('M245 87 H320 V101 H233Z', wood) + stroke('M242 88 H320', amber, 4) +
      (ashore ? at(296, 68, glint) + at(306, 55, glint) :
        aim || rescued ? stroke('M263 87 Q268 19 ' + target + ' 53', paper, 3) +
          at(target, 57, rig === 'ring' ? buoy : dot(0, 0, 5, paper)) :
          at(276, 76, rig === 'ring' ? buoy : coil, rig ? 'scale(1.25)' : 'scale(.8)'));
  }

  function ferry(ctx, path) {
    const wind = ctx.seed & 1 ? -1 : 1;
    const [rig, aim] = path;
    const drift = Math.abs(places.indexOf(aim) - 1 + wind);
    const rescued = rig === 'guide' || path.includes('swing') || (!!aim && drift <= (rig === 'ring' ? 1 : 0));
    const ashore = path.includes('haul'), art = crossing(wind, rig, aim, rescued, ashore);
    if (!rig) {
      const choices = [['throw', 'Take the dock rope']];
      if (ctx.prior[9] === 'line') choices.push(['guide', 'Cast the fishing line first']);
      if (ctx.prior[9] === 'ring') choices.push(['ring', 'Throw the wide life ring']);
      if (!ctx.prior[9] && ctx.road === 'help') choices.push(['ring', 'Wave for the attendant’s ring']);
      if (!ctx.prior[9] && ctx.road === 'scout') choices.push(['guide', 'Cast from the reed bank']);
      return { text: 'A deckhand goes overboard as the night ferry pulls away! He surfaces by the middle buoy.',
        choices, art };
    }
    if (ashore) return { text: 'He coughs up lake water. “Iona went uphill with the mail. Here, she forgot this.” He presses a folding jack into your hands.',
      done: 'jack', art };
    if (rescued) return { text: (rig === 'guide' ? 'He catches the line and reels in the rope.' :
      rig === 'ring' ? 'He hooks one arm through the ring.' : 'He catches the rope.') + ' ' + ctx.lead + ' braces beside you.',
      choices: [['haul', 'Pull together']], art };
    if (aim) return { text: 'It lands wide. The ferry’s wake is bringing it across him. One hard pull will swing it within reach.',
      choices: [['swing', 'Sweep the rope across']], art };
    return { text: 'The wind carries a throw one buoy to the ' + (wind > 0 ? 'right' : 'left') +
      '. Aim for the deckhand in the middle.' + (rig === 'ring' ? ' The ring also reaches one buoy either side.' : ''),
      choices: places.map(key => [key, 'Aim ' + key]), art };
  }

  const clip = stroke('M-10 6 V-7 Q-10 -14 0 -14 Q10 -14 10 -7 V8 Q10 15 2 15 Q-4 15 -4 9 V-6 Q0 -13 4 -6 V7', sea, 4);
  const whistle = box(-13, -7, 27, 11, amber) + dot(10, 3, 10, amber) + dot(10, 3, 5, wood) + box(-5, -7, 6, 4, wood);
  function slope(rising, method, raised, done) {
    const incline = rising ? -8 : 8, low = rising ? -1 : 1;
    const wheel = dot(0, 0, 13, dark) + dot(0, 0, 8, wood) + dot(0, 0, 3, paper);
    const crate = box(-55, -46, 110, 46, wood, 3) +
      stroke('M-51 -42 L51 -4 M-51 -4 L51 -42 M-55 -44 H55 M-55 -3 H55', amber, 5) +
      at(0, -25, letter);
    const chock = method && method !== 'jack' ?
      at((method === 'left' ? -1 : 1) * 62, 18, shape('M-10 0 L0 -13 10 0Z', amber)) : '';
    return at(159, 60,
      stroke('M-164 21 H164', wood, 9) + stroke('M-164 18 H164', paper, 2) +
      at(-40, 4, wheel) + at(40, 4, wheel) + chock +
      at(0, raised ? -11 : 0, crate + box(-73, -4, 146, 7, ink)) +
      (raised ? stroke('M0 17 L-13 4 0 -9 13 4 0 17Z', sea, 4) : '') +
      (method && method !== 'jack' && method !== (rising ? 'left' : 'right') ?
        at(low * 99, -4, glint) : ''), 'rotate(' + incline + ')') +
      (raised ? at(54, 50, done === 'whistle' ? glint : clip) +
        at(266, 50, done === 'clip' ? glint : whistle) : '');
  }

  function switchback(ctx, path) {
    const rising = Boolean(ctx.seed & 1), low = rising ? 'left' : 'right';
    const method = path.includes('wedge') ? low : path[0];
    const raised = method === 'jack' || path.includes('raise');
    const done = path.find(step => step === 'clip' || step === 'whistle');
    const art = slope(rising, method, raised, done);
    if (!method) {
      const choices = [['left', 'Block the left wheel'], ['right', 'Block the right wheel']];
      if (ctx.prior[10] === 'jack') choices.push(['jack', 'Crank up the folding jack']);
      return { text: 'The mail cart has rolled onto Iona’s satchel. The road drops to the ' + low +
        '. Secure the downhill wheel before you lift.',
        choices, art };
    }
    if (!raised && method !== low) return { text: 'The cart inches away from the wedge. Move it downhill, to the ' + low + '.',
      choices: [['wedge', 'Move the wedge']], art };
    if (!raised) return { text: 'The wheel settles against the wedge. A spare rail fits under the axle.',
      choices: [['raise', 'Lever up the cart']], art };
    if (!done) return { text: 'The axle creaks. A steel clip and a brass whistle lie under the satchel. You can reach one before the cart drops.',
      choices: [['clip', 'Keep the clip'], ['whistle', 'Keep the whistle']], art };
    return { text: 'You pocket the ' + (done === 'clip' ? 'clip' : 'whistle') +
      '. Three envelopes inside all bear your name, each at a different house in Brasslock. You’ve never lived there.',
      done, art };
  }

  root.LakeMoments = {
    6: { title: 'The bird print', cue: 'Light leaks through a school photo.', play: school },
    7: { title: 'The red sleeve', cue: 'A courier keeps glancing back.', play: track },
    8: { title: 'The torn awning', cue: 'A baker grabs at a flapping roof.', play: market },
    9: { title: 'Under the jetty', cue: 'Something tugs the fishing line.', play: lakeside },
    10: { title: 'Man overboard', cue: 'A shout cuts through the ferry horn.', play: ferry },
    11: { title: 'The trapped satchel', cue: 'A mail cart slips down the grade.', play: switchback }
  };
})(globalThis);
