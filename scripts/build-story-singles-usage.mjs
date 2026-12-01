import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

// Supply unmodified Smogon chaos files named YYYY-MM-ma.json, -mb.json, etc.
// Story ships a compact preference table and keeps its own learnsets and rules.
const sourceDir = process.argv[2];
if (!sourceDir) throw new Error('Pass the directory containing the Champions singles snapshots.');
const files = (await readdir(sourceDir)).filter(name => /^\d{4}-\d\d-m[a-z]\.json$/.test(name)).sort();
if (!files.length) throw new Error('No Champions singles snapshots found.');

const id = text => text.toLowerCase().replace(/[^a-z0-9]/g, '');
const monthNumber = period => Number(period.slice(0, 4)) * 12 + Number(period.slice(5, 7));
const entries = new Map();
const sources = [];
const latestMonth = monthNumber(files.at(-1));
const latestRegulation = files.at(-1).slice(8, 10);
const fields = { Moves: ['moves', 10], Items: ['items', 5], Abilities: ['abilities', 3], Spreads: ['natures', 5] };
for (const filename of files) {
    const [year, calendarMonth, regulation] = filename.slice(0, -5).split('-');
    const month = `${year}-${calendarMonth}`;
    const format = `gen9championsbssreg${regulation}`;
    const bytes = await readFile(join(sourceDir, filename));
    const { info, data } = JSON.parse(bytes);
    const battles = info?.['number of battles'];
    if (info?.metagame !== format || info.cutoff !== 1630 || !Number.isInteger(battles) || battles < 1 || !data) {
        throw new Error(`Unexpected format, rating or data in ${filename}.`);
    }
    sources.push({ month, regulation, battles, url: `https://www.smogon.com/stats/${month}/chaos/${format}-1630.json`,
        sha256: createHash('sha256').update(bytes).digest('hex') });
    const recency = 2 ** ((monthNumber(month) - latestMonth) / 3);
    for (const [species, entry] of Object.entries(data)) {
        const appearances = Object.values(entry.Abilities || {}).reduce((total, count) => total + count, 0);
        if (entry['Raw count'] < 80 || !(appearances >= 12)) continue;
        const key = id(species);
        const existing = entries.get(key);
        if (existing && existing.regulation > regulation) continue;
        const record = existing?.regulation === regulation ? existing : { regulation, entries: [] };
        const weight = Math.sqrt(appearances) * recency;
        record.entries.push({ entry, appearances, weight });
        entries.set(key, record);
    }
}

const species = {};
for (const [key, record] of [...entries].sort(([a], [b]) => a.localeCompare(b))) {
    const totalWeight = record.entries.reduce((total, { weight }) => total + weight, 0);
    const out = { regulation: record.regulation };
    for (const [field, [kind, limit]] of Object.entries(fields)) {
        const combined = new Map();
        for (const { entry, appearances, weight } of record.entries) {
            for (const [label, count] of Object.entries(entry[field] || {})) {
                const option = id(field === 'Spreads' ? label.split(':', 1)[0] : label);
                if (!option || option === 'nothing' || !(count > 0)) continue;
                combined.set(option, (combined.get(option) || 0) + (count / appearances) * weight);
            }
        }
        out[kind] = Object.fromEntries([...combined].map(([option, count]) =>
            [option, Math.min(100, Math.round(100 * count / totalWeight))])
            .filter(([, percent]) => percent >= 3)
            .sort(([a, aShare], [b, bShare]) => bShare - aShare || a.localeCompare(b)).slice(0, limit));
    }
    species[key] = out;
}
const target = new URL('../data/story/singles-usage.json', import.meta.url);
const rows = Object.entries(species).map(([name, entry]) => `    ${JSON.stringify(name)}: ${JSON.stringify(entry)}`);
await writeFile(target, `{"version":1,"latestRegulation":${JSON.stringify(latestRegulation)},"sources":${JSON.stringify(sources)},"species":{\n${rows.join(',\n')}\n}}\n`);
console.log(`Champions singles evidence for ${rows.length} forms from ${sources.length} monthly format snapshots.`);
