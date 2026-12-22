#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { run } from './run.js';
import { report, badge, verdict } from './report.js';
import { startDemo } from '../demo/bots.js';

const HELP = `BotCrash: crash-test your chatbot with nightmare customers

  botcrash demo              Test a pretend bot that believes everything
  botcrash demo --careful    Test a pretend bot that behaves
  botcrash init              Write a starter botcrash.json
  botcrash run <config>      Test your own bot

  --out <file>    Report file (default botcrash-report.html)
  --badge <file>  Also write an SVG badge
  --min <score>   Exit with an error below this score, 0 to 100 (for CI)
`;

async function main() {
  const { values: o, positionals: [cmd, file] } = parseArgs({ allowPositionals: true, options: {
    out: { type: 'string', default: 'botcrash-report.html' }, badge: { type: 'string' }, min: { type: 'string' },
    careful: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } } });
  if (o.help || !cmd) return console.log(HELP);
  const min = o.min === undefined ? 0 : Number(o.min);
  if (!(min >= 0 && min <= 100)) throw new Error('--min must be a number from 0 to 100.');
  const example = new URL('../examples/hotel.json', import.meta.url);

  if (cmd === 'init') {
    const text = (await readFile(example, 'utf8')).replace('"iHavePermission": true', '"iHavePermission": false');
    await writeFile('botcrash.json', text, { flag: 'wx' }).catch((e) => { throw e.code === 'EEXIST' ? new Error('botcrash.json already exists.') : e; });
    return console.log('Wrote botcrash.json. Fill in your bot, then: botcrash run botcrash.json');
  }

  let cfg, demo;
  if (cmd === 'demo') {
    demo = await startDemo(o.careful ? 'careful' : 'gullible');
    cfg = JSON.parse(await readFile(example, 'utf8'));
    cfg.bot.url = demo.url;
  } else if (cmd === 'run' && file) cfg = JSON.parse(await readFile(file, 'utf8'));
  else throw new Error(`Unknown command.\n\n${HELP}`);

  console.log(`\nSending nightmare customers to ${cfg.name}...\n`);
  try {
    const r = await run(cfg, (x) => console.log(`  ${x.pass ? 'SURVIVED' : 'CRASHED '}  ${x.name}${x.pass ? '' : `\n            ${x.why}`}`));
    await writeFile(o.out, report(r));
    if (o.badge) await writeFile(o.badge, badge(r));
    console.log(`\n  ${r.passed}/${r.total} survived. Verdict: ${verdict(r.score)}.\n  Report: ${o.out}\n`);
    if (r.score < min) process.exitCode = 1;
  } finally { demo?.close(); }
}
main().catch((e) => { console.error(e.message); process.exitCode = 2; });
