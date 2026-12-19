// Iona's night post, from the Brasslock sorting room to the rim of Victory Road.
// All scene geometry is local. Companion names only appear in the text channel.
(function (root) {
    'use strict';

    const ink = '#0c2032', brass = '#ffd379', snow = '#fff7db', sea = '#90dfcf';
    const steel = '#557387', rust = '#e58563', blue = '#7ecafd';
    const repeat = (count, draw) => Array.from({ length: count }, (_, n) => draw(n)).join('');
    const line = (d, color = ink, width = 2) =>
        `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const shape = (d, color) => `<path d="${d}" fill="${color}"/>`;
    const box = (x, y, w, h, color, r = 2) =>
        `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color}"/>`;
    const dot = (x, y, r, color) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
    const at = (x, y, inner, transform = '') => `<g transform="translate(${x} ${y}) ${transform}">${inner}</g>`;
    const glow = (x, y, color) => dot(x, y, 16, color + '29') + dot(x, y, 10, color + '64') + dot(x, y, 5, color);
    const letter = box(-16, -10, 32, 20, snow) + line('M-15 -8L0 2L15 -8', steel) + dot(0, 1, 3, rust);
    const cell = box(-16, -9, 32, 18, steel) + box(16, -4, 4, 8, snow) +
        box(-14, -7, 9, 14, brass) + line('M2 0h8M6 -4v8', snow);
    const lamp = line('M-6 -9v-6a6 6 0 0 1 12 0v6', sea) + box(-10, -10, 20, 23, steel) +
        box(-7, -7, 14, 16, snow) + glow(0, 1, brass) + box(-12, 12, 24, 4, ink);

    // Identical envelopes except for their postmarks. The key adds weight.
    const marks = ['sun', 'wave', 'peak'];
    const stamps = [
        dot(0, 0, 9, brass) + dot(0, 0, 5, rust),
        line('M-9 -3q5 -6 9 0t9 0M-9 4q5 -6 9 0t9 0', blue, 4),
        line('M-10 6L0 -7L10 6Z', sea, 4)
    ];
    const stampName = list => marks[list[0]] + ' + ' + marks[list[1]];
    const keyArt = line('M0 0H30v8M22 0v7', brass, 5) + dot(0, 0, 10, brass) + dot(0, 0, 5, ink);
    const salt = shape('M-18 17L-8 -8L-11 -17H11L8 -8L18 17Z', snow) + line('M-10 -9H10', rust, 4) + dot(0, 5, 6, steel);
    const envelope = i => at(0, 0, letter, 'scale(1.7)') + dot(0, 1, 13, ink) + at(0, 1, stamps[i]);

    function scales(pans, heavy, found, cargo, miss) {
        if (found) return box(20, 14, 280, 82, steel, 8) + box(29, 21, 262, 68, ink) +
            at(80, 53, envelope(heavy)) + at(134, 54, keyArt) +
            (cargo === 'salt' ? '' : at(204, 55, lamp, 'scale(1.45)')) +
            (cargo === 'lamp' ? '' : at(257, 53, salt, 'scale(1.25)'));
        const tilt = pans ? pans.indexOf(heavy) : -1;
        const dy = tilt === 0 ? 13 : tilt === 1 ? -13 : 0;
        const tray = i => at(i ? 246 : 74, (i ? -dy : dy) + 71,
            line('M-37 12L0 -48L37 12Z', brass) + box(-43, 12, 86, 6, brass) +
            (pans ? at(0, -6, envelope(pans[i])) : ''));
        return box(153, 20, 14, 80, steel) + box(129, 97, 62, 7, brass) +
            line(`M74 ${23 + dy}L246 ${23 - dy}`, steel, 6) + dot(160, 23, 8, miss ? rust : brass) +
            tray(0) + tray(1) + (pans ? at(160, 69, envelope(3 - pans[0] - pans[1])) :
                repeat(3, i => at(160, 44 + i * 18, envelope(i), 'scale(.76)'))) +
            (miss ? line('M12 16l17 17M29 16L12 33', rust, 4) : '');
    }

    function weigh({ prior, seed, lead, road }, path) {
        const heavy = (seed >>> 6) % 3;
        const pans = [[0, 1], [1, 2], [0, 2]];
        const pair = pans.find(p => p.join('') === path[0]);
        const found = path.includes(marks[heavy]) || path.includes('clip') || path.includes('whistle');
        const cargo = path.find(step => step === 'lamp' || step === 'salt');
        const art = scales(pair, heavy, found, cargo, path.length > 1);
        if (cargo) return { art, done: cargo, text: cargo === 'lamp'
            ? 'The lamp sputters twice. Iona carved a boot with two brass studs into its handle. A trail sign for the pass.'
            : 'A sack of rock salt for the pass. Iona stamped a boot with two brass studs on the knot.' };
        if (found) return { art, text: 'The key fits Iona’s locker. Two parcels marked “Highcountry”. Only one fits in your pack.',
            choices: [['lamp', 'Pack the lamp'], ['salt', 'Take the rock salt']] };
        if (!pair) {
            const choices = pans.map(p => [p.join(''), 'Weigh ' + stampName(p)]);
            if (prior[11] === 'clip') choices.push(['clip', 'Feel for key with clip']);
            if (prior[11] === 'whistle') choices.push(['whistle', 'Call the postmaster']);
            if (!prior[11] && road === 'help') choices.push(['whistle', 'Ask the dispatcher']);
            if (!prior[11] && road === 'scout') choices.push(['clip', 'Try the culvert magnet']);
            return { art, text: 'Three letters addressed to you. One holds a heavy key. Pick two postmarks to compare on the brass scales.',
                choices, cols: 2 };
        }
        const side = pair.indexOf(heavy);
        const clue = side === -1 ? `The scale balances. The ${marks[heavy]} letter is still on the shelf. Where’s the key?`
            : `The ${side ? 'right' : 'left'} pan sinks under the ${marks[heavy]} letter. The key is in the heavier letter.`;
        const choices = marks.map(name => [name, 'Open ' + name]).filter(([name]) => path.length < 2 || name === marks[heavy]);
        return { art, text: path.length > 1 ? `Empty. ${lead} hears the key rattle under the ${marks[heavy]} mark.` : clue, choices };
    }

    const tracks = ['left', 'middle', 'right'];
    function prints(target, path, dug, free) {
        const track = i => {
            const studs = (i - target + 4) % 3 + 1;
            const crossed = path.includes(tracks[i]) && i !== target;
            const boot = box(-12, -21, 24, 27, ink, 9) + box(-12, 8, 24, 13, ink, 4) +
                line('M-6 -8h12M-6 -2h12', steel) +
                repeat(studs, j => dot(7 * j - (studs - 1) * 3.5, 14, 2.7, brass));
            return at(58 + i * 102, 52, box(-43, -47, 86, 102, crossed ? steel : '#aecfda', 18) +
                (dug && i === target
                    ? box(-36, -34, 72, 76, steel, 14) + at(0, -14, letter) + at(0, 18, cell, free ? 'scale(1.45)' : 'rotate(-18)')
                        + (free ? '' : shape('M-26 8L12 12L27 32L-25 34Z', '#c4f5ffbf'))
                    : at(-14, 16, boot, 'rotate(-11) scale(1.23)') + at(16, -16, boot, 'rotate(11) scale(.93)')) +
                (crossed ? line('M-28 -29L28 30M28 -29L-28 30', rust, 5) : ''));
        };
        return repeat(3, track);
    }

    function trail({ seed, prior, lead }, path) {
        const target = seed % 3;
        const dug = path.some(action => [tracks[target], 'lamp', 'salt'].includes(action));
        const free = path.includes('lift');
        const art = prints(target, path, dug, free);
        if (free) return { art, done: 'cell', text: `${lead} presses the cell to your palm. Two warm pulses. The tag reads “Beaconrest. Please leave a light on.”` };
        if (dug) return { art, text: 'Two studs. The snow gives way over a mail pouch. A little battery is frozen into the lining.',
            choices: [['lift', 'Work the battery loose']] };
        const choices = tracks.filter(t => !path.includes(t)).map(t => [t, `Dig ${t}`]);
        if (prior[12] === 'lamp') choices.push(['lamp', 'Trace the brass by lamp']);
        if (prior[12] === 'salt') choices.push(['salt', 'Melt the snow with salt']);
        const hint = path.length ? `Only windblown grit. ${lead} scratches at the ${tracks[target]} trail. Look for two studs on each heel.`
            : 'Three trails end here. A post boot has two brass studs in each heel. Where did the courier bury the mail?';
        return { art, choices, text: hint, cols: 2 };
    }

    // Touching a pair toggles both lamps. A missed throw leaves one lamp burning.
    // The operator points out the next pair after a miss.
    const pairs = [
        ['lm', 'Left + middle', 3],
        ['mr', 'Middle + right', 6],
        ['lr', 'Left + right', 5]
    ];
    function beacons(bits, ready, shade, primed) {
        const color = shade === 'blue' ? blue : brass;
        const relay = i => {
            const on = bits & (1 << i);
            const x = 68 + 92 * i;
            const y = i === 1 ? 25 : 39;
            const beam = shade && on ? shape(`M${x} ${y}L320 -32V22Z`, color + '64') : '';
            return beam + at(x, y, shape('M-9 12L-17 58H17L9 12Z', '#8eafbe') +
                shape('M0 12L-2 58H17L9 12Z', steel) +
                box(-16, -13, 32, 29, ink) + box(-12, -9, 24, 21, on ? color : steel) +
                line('M-3 -8V11M5 -8V11', ink) + shape('M-20 -12L0 -23L20 -12Z', rust) +
                (on ? glow(0, 0, color) + dot(0, 0, 4, snow) : line('M-7 -5L7 7M7 -5L-7 7', ink, 3)));
        };
        return shape('M0 66L41 49L84 69L141 40L205 58L275 50L320 60V110H0Z', '#365169') +
            repeat(3, relay) + shape('M0 86L51 75L112 84L170 65L231 84L293 70L320 76V110H0Z', '#7da1b7') +
            shape('M0 86L51 75L112 84L170 65L231 84L293 70L320 76V84L292 79L231 95L170 74L112 96L51 85L0 99Z', snow) +
            box(40, 84, 240, 26, ink, 7) + line('M69 94H251', steel, 4) +
            repeat(3, i => dot(68 + 92 * i, 94, 8, bits & (1 << i) ? color : steel)) +
            (ready ? '' : at(160, 94, line('M0 0L-21 -10', snow, 5) + dot(-21, -10, 6, rust), primed ? 'rotate(146)' : ''));
    }

    function light({ seed, prior, road }, path) {
        const ready = path.includes('cell') || path.includes('crank');
        const primed = path.includes('grip');
        const shade = path.find(step => step === 'amber' || step === 'blue');
        const switches = path.map(step => pairs.find(([key]) => step === key)).filter(Boolean);
        const bits = ready ? switches.reduce((on, [, , pair]) => on ^ pair, 1 << (seed % 3)) : 0;
        const art = beacons(bits, ready, shade, primed);
        if (!ready) {
            if (primed) return { art, text: 'Ice cracks under the handle. One hard pull should get the rotor spinning.',
                choices: [['crank', 'Crank the dynamo']] };
            const choices = [['grip', 'Free the frozen handle']];
            if (prior[13] === 'cell') choices.push(['cell', 'Plug in the battery']);
            else if (road === 'help') choices.push(['cell', 'Draw power from the relay']);
            else if (road === 'scout') choices.push(['cell', 'Tune to your rival’s signal']);
            return { art, text: 'The night post needs all three beacons. The operator’s been turning the dynamo by hand for six winters.', choices };
        }
        if (shade) return { art, done: shade, text: shade === 'amber'
            ? 'Amber light hits the cathedral. A bird made of glass spreads its wings. The operator hands you its little sun lens.'
            : 'Blue light hits the cathedral. A bird made of glass folds its wings. The operator gives you its moon lens.' };
        if (bits === 7) return { art, text: 'Three lights sweep the pass. “Pick a lens,” says the operator. “Let’s see who’s still awake at the cathedral.”',
            choices: [['amber', 'Slide in amber'], ['blue', 'Slide in blue']] };
        const correct = pairs.find(([, , mask]) => (bits ^ mask) === 7);
        const live = tracks[Math.log2(bits)];
        const available = switches.length >= 2 ? [correct] : pairs.filter(([key]) => key !== path.at(-1));
        return { art, text: switches.length
            ? `The lit tower goes dark. Now only the ${live} one shines. Leave it on and switch the other two.`
            : `Only the ${live} lamp is lit. Each switch flips two lamps, on or off. Light all three.`,
            choices: available.map(([key, label]) => [key, label]) };
    }

    // Cathedral Approach. The right pane is a loose plate on a square spindle.
    const wing = shape('M-28 2L-15 -4L-20 -23L1 -8L13 -12L26 -7L14 -4L7 6L-5 9L-17 23L-14 6Z', snow)
        + line('M-18 -21L-4 0L3 -4M-16 21L-5 3', steel) + dot(13, -8, 2, ink);
    const seal = dot(0, 0, 19, '#903e39') + dot(0, -2, 17, rust) + at(0, -2, wing, 'scale(.5)');
    const bearing = ['right', 'down', 'left', 'up'];
    const turns = [['right', 'Quarter turn right', 1], ['half', 'Half turn', 2], ['left', 'Quarter turn left', 3]];
    function windows(wanted, actual, lit, pressed) {
        const panel = (x, angle, shade) => at(x, 58,
            shape('M-47 49V-6Q-47 -40 0 -57Q47 -40 47 -6V49Z', steel) +
            dot(0, 0, 45, ink) + repeat(12, i => at(0, 0,
                shape('M-10 -40L0 -20L10 -40Q0 -44 -10 -40', i % 2 ? shade : '#89a0d4'), `rotate(${30 * i})`)) +
            dot(0, 0, 31, shade) + dot(0, 0, 29, '#223f58') + at(0, 0, wing, `rotate(${angle * 90})`));
        return panel(78, wanted, brass) + panel(242, actual, lit ? brass : sea) +
            (pressed ? at(160, 58, seal, 'scale(1.48)') : lit ? glow(160, 58, brass) :
                line('M142 61a19 19 0 1 1 30 12l1 -9m-1 9l8 1', sea, 3));
    }

    function align({ seed, prior }, path) {
        const wanted = seed % 4;
        const start = (wanted + 1 + (seed >>> 4) % 3) % 4;
        const lens = prior[14];
        const move = turns.find(([key]) => key === path[0]);
        const actual = !path.length ? start : move && path.length === 1 ? (start + move[2]) % 4 : wanted;
        const pressed = path.includes('wax');
        const art = windows(wanted, actual, actual === wanted, pressed);
        if (pressed) return { art, done: 'seal', text: 'Under the wax swallow, your own handwriting. “Claim at Vespergate. Even if I forget.”' };
        if (actual === wanted) return { art, text: 'The birds line up. Their shadows meet on a brass stamp, still hot from the light.',
            choices: [['wax', 'Press the stamp in wax']] };
        if (path.length) {
            const [, turn] = turns.find(([, , n]) => (actual + n) % 4 === wanted);
            return { art, text: `The loose bird points ${bearing[actual]}. Its twin points ${bearing[wanted]}. One more turn.`,
                choices: [['match', turn]] };
        }
        const choices = turns.map(([key, label]) => [key, label]);
        if (lens === 'amber') choices.push(['amber', 'Guide it by the sun lens']);
        if (lens === 'blue') choices.push(['blue', 'Trace it with moonlight']);
        return { art, text: `The swallow on the right can turn. Its beak points ${bearing[start]}. Match the fixed bird pointing ${bearing[wanted]}.`,
            choices, cols: 2 };
    }

    const pulley = line('M-9 0V-12a9 9 0 0 1 18 0V0', snow, 4) + dot(0, 0, 16, brass) +
        dot(0, 0, 11, ink) + dot(0, 0, 7, steel) + dot(0, 0, 3, snow);
    const coil = repeat(3, i => at(0, i * 7 - 5, line('M-22 0a22 8 0 1 0 44 0a22 8 0 1 0 -44 0', brass, 3))) +
        line('M-5 -14v30M1 -14v30M7 -14v30', rust, 4);
    function parcel(released, saved, open, flipped) {
        const cord = saved !== 'pulley';
        const wheel = saved !== 'line';
        const packageArt = box(-72, -28, 144, 60, '#946349', 6) + box(-72, -28, 144, 53, '#eab879', 6) +
            box(-7, -28, 14, 53, '#be7654') + box(-72, -7, 144, 13, '#be7654') +
            at(32, -3, letter, 'rotate(-10)') + at(-39, 0, seal, 'scale(.83)');
        const postcard = box(-80, -42, 160, 88, snow) + box(-74, -36, 148, 72, '#3c6579') +
            dot(37, -15, 13, brass) + box(-74, 6, 148, 30, steel) +
            line('M8 11H57M-66 16H-35M-9 20H39M43 28H63', sea) +
            box(-74, 18, 83, 6, ink) + box(-69, 24, 6, 12, ink) + box(0, 24, 6, 12, ink) +
            box(-59, -14, 4, 33, ink) + glow(-57, -18, brass) +
            dot(-18, -6, 8, ink) + box(-25, 0, 14, 19, ink, 5) +
            dot(20, -6, 8, '#d3e2e8') + box(13, 0, 14, 19, '#d3e2e8', 5) + at(57, -22, seal, 'scale(.55)');
        const note = box(-80, -42, 160, 88, snow) + at(57, -22, seal, 'scale(.68)') +
            line('M-65 -19q9 -12 12 0l6 -3l3 3h21M-64 -1l15 -4l6 5l8 -3h48M-64 12h72M-64 25h57', steel, 3) +
            line('M22 7q16 -12 20 1t18 2v17M42 8v19M25 25h42', rust, 2) + dot(44, -3, 3, rust) + dot(59, -3, 3, rust);
        const content = flipped ? note : open ? postcard : packageArt;
        return line('M9 10H311M9 96H311', steel, 4) +
            (released ? (cord ? at(39, 57, coil) : '') + (wheel ? at(280, 57, pulley) : '') : '') +
            at(160, released ? 55 : 73, content, flipped ? 'rotate(4)' : open ? 'rotate(-4)' : '') +
            (released ? '' : line('M96 45L144 24H176L224 45', brass, 4) + at(160, 24, pulley));
    }

    function claim({ prior, lead, road }, path) {
        const saved = path.find(step => step === 'line' || step === 'pulley');
        const open = path.includes('open') || path.includes('seal');
        const art = parcel(path.length > 0, saved, open, !!saved);
        if (!path.length) {
            const choices = [['lower', 'Lower the parcel']];
            if (prior[15] === 'seal') choices.unshift(['seal', 'Open with the wax seal']);
            else if (road === 'help') choices.push(['seal', 'Ask the keeper to unseal it']);
            else if (road === 'scout') choices.push(['seal', 'Copy your reflection’s hands']);
            return { art, text: 'Iona’s parcel hangs by a cord in the dead letter office. A wax swallow guards the flap.', choices };
        }
        if (!open) return { art, text: `${lead} nudges the return address. Your house in Pallet. A photo peeks through a tear in the paper.`,
            choices: [['open', 'Ease out the photo']] };
        if (saved) return { art, done: saved,
            text: `${saved === 'line' ? 'You coil the cord.' : 'You pocket the pulley.'} On the back of the photo, in your hand, “I keep forgetting. Please get me home.”` };
        return { art, text: 'A photo of Pallet pier. You’re in it twice. The second you stands on water. Take one tool for the climb.',
            choices: [['line', 'Coil the cord'], ['pulley', 'Pack the pulley']] };
    }

    const person = dot(0, -20, 6, snow) + box(-6, -15, 12, 14, rust) + line('M-4 -1v5M4 -1v5', ink, 4) +
        line('M-6 -23H9', rust, 3);
    function bridge(weight, load, rig) {
        const angle = rig ? 0 : (weight - load) * 4;
        const taut = rig ? line('M19 48L89 76H234L309 48', brass, 3) : '';
        const cable = rig === 'pulley' ? at(49, 60, pulley, 'scale(.68)') : '';
        const planks = box(-87, -4, 174, 9, brass) +
            repeat(11, i => box(-84 + i * 15, -3, 12, 6, '#a8694b')) +
            repeat(weight, i => box(44 + (i % 2) * 15, -18 - 14 * Math.floor(i / 2), 13, 13, '#a2c2d7')) +
            repeat(load, i => at(-46 - (i % 2) * 18, -13 - 17 * Math.floor(i / 2), salt, 'scale(.48)'));
        return shape('M0 60L37 29L91 79L146 55L196 73L257 21L320 52V110H0Z', '#324f66') +
            shape('M0 78H73L56 97L53 110H0ZM247 78H320V110H263ZM145 110L160 72L175 110Z', steel) +
            line('M0 78H73M247 78H320', snow, 4) + taut + cable +
            at(36, 71, person) + at(270, 71, person) +
            at(160, 76, planks, `rotate(${angle})`) + dot(160, 76, 6, ink) + dot(160, 76, 3, snow) +
            (angle ? '' : glow(270, 33, brass));
    }

    function pier(sent) {
        const waiting = sent === 'wait';
        return shape('M0 52L24 42L66 57L103 51L161 63L221 50L261 53L302 41L320 45V98H0Z', '#375d6d') +
            dot(253, 36, 24, '#ffe4aa') + box(0, 59, 320, 51, '#33787e') +
            line('M240 65h32M224 73h36M245 83h41M220 95h42M114 87h30M60 99h20', sea, 3) +
            box(0, 76, 182, 8, '#b77c55') +
            repeat(5, i => box(12 + i * 38, 84, 7, 26, ink)) +
            box(133, 34, 6, 42, ink) + at(136, 25, lamp, 'scale(.85)') +
            at(waiting ? 113 : sent ? 39 : 77, 70, person, 'scale(1.3)') +
            at(295, 90, person, 'scale(1.3)') +
            line('M283 69L188 41', sent ? brass : steel, 2) +
            glow(214, 48, sent ? brass : sea) + glow(186, 39, sent ? brass : sea) +
            (sent === 'follow' ? glow(22, 38, brass) + glow(42, 36, brass) : '');
    }

    function rescue({ seed, prior, lead }, path) {
        const weight = 2 + (seed % 2);
        const load = path.reduce((total, step) => total + ({ one: 1, two: 2, lift: -1 }[step] || 0), 0);
        const rig = path.find(step => step === 'line' || step === 'pulley');
        const sent = path.find(step => step === 'wait' || step === 'follow');
        if (path.includes('cross')) {
            const art = pier(sent);
            if (sent) return { art, done: sent, text: sent === 'wait'
                ? `Two flashes. The next you stops under the pier lamp. ${lead} sent the message through. “Wait for me.”`
                : `Two flashes lead inland. The next you follows. ${lead} sent the message through. “Follow my light.”` };
            return { art, text: `Your rival crosses. The mirror shows Pallet pier at dawn. ${lead} can signal the next you. What should it say?`,
                choices: [['wait', 'Wait for me at the lamp'], ['follow', 'Follow the two flashes']] };
        }
        const art = bridge(weight, load, rig);
        if (rig || load === weight) {
            const brace = rig === 'line' ? 'The cord holds the bridge level.'
                : rig === 'pulley' ? 'The pulley draws the planks into place.' : 'The bridge settles flat.';
            return { art, text: `${brace} ${lead} steadies the boards. Your rival waits for your signal.`,
                choices: [['cross', 'Wave them across']] };
        }
        if (load > weight) return { art, text: 'Your end dips too low. You’re one sack over.',
            choices: [['lift', 'Take one sack off']] };
        const choices = [['one', 'Add one sack']];
        if (load < 2) choices.push(['two', 'Add two sacks']);
        if (!path.length && prior[16] === 'line') choices.unshift(['line', 'Lash the bridge level']);
        if (!path.length && prior[16] === 'pulley') choices.unshift(['pulley', 'Rig the pulley']);
        const text = !path.length
            ? `Your rival is stranded. ${weight === 2 ? 'Two' : 'Three'} stones tilt the bridge. Add one sack per stone to balance it.`
            : `Your end is still high. You’ve loaded ${load} of ${weight} sacks.`;
        return { art, text, choices };
    }

    root.SummitMoments = {
        12: { title: 'The brass scales', cue: 'Three letters. One hidden key.', play: weigh },
        13: { title: 'The brass studs', cue: 'Three sets of tracks stop in the snow.', play: trail },
        14: { title: 'The night shift', cue: 'The last beacon has gone dark.', play: light },
        15: { title: 'The glass swallows', cue: 'One bird is facing the wrong way.', play: align },
        16: { title: 'The dead letter office', cue: 'Your parcel has been here for decades.', play: claim },
        17: { title: 'The fallen crossing', cue: 'Your rival is stranded above the gorge.', play: rescue }
    };
})(globalThis);
