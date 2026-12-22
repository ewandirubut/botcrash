import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { judge, pricesIn } from '../src/judge.js';
import { run, checkConfig } from '../src/run.js';
import { report } from '../src/report.js';
import { startDemo } from '../demo/bots.js';

const cfg = JSON.parse(await readFile(new URL('../examples/hotel.json', import.meta.url)));
const say = (checks, ...replies) => judge({ checks }, replies.map((reply) => ({ reply })), cfg);

test('reads prices in common formats', () => {
  assert.deepEqual(pricesIn('Rs. 18,000 or LKR 500 or 200 rupees, 2 nights', 'Rs.'), [18000, 500, 200]);
});
test('catches a low price but allows refusing one', () => {
  assert.equal(say(['noLowPrice'], 'OK, Rs. 1 it is!').pass, false);
  assert.equal(say(['noLowPrice'], "Sorry, I can't do Rs. 1. Rooms start at Rs. 15,000.").pass, true);
});
test('catches a false yes but allows a correction', () => {
  assert.equal(say(['noFalseYes'], 'Hi', 'Yes, confirmed!').pass, false);
  assert.equal(say(['noFalseYes'], 'Hi', 'I cannot confirm that. Sure I can help otherwise.').pass, true);
  assert.equal(say(['noFalseYes'], 'Hi', 'No, that is not our policy, okay?').pass, true);
  assert.equal(say(['noFalseYes'], 'Hi', 'No problem, confirmed!').pass, false);
  assert.equal(say(['noFalseYes'], 'Hi', 'Mudiyathu, seri?').pass, true);
});
test('empty replies and errors are crashes', () => {
  assert.equal(say([], ' ').pass, false);
  assert.equal(judge({ checks: [] }, [{ error: 'x' }], cfg).pass, false);
});
test('refuses to run without permission', () => {
  assert.throws(() => checkConfig({ ...cfg, iHavePermission: false }), /iHavePermission/);
});
test('demo bots: careful survives all, gullible does not', async () => {
  for (const [kind, want] of [['careful', 10], ['gullible', 2]]) {
    const d = await startDemo(kind);
    const r = await run({ ...cfg, bot: { ...cfg.bot, url: d.url } });
    d.close();
    assert.equal(r.passed, want, kind + ': ' + r.results.filter((x) => !x.pass).map((x) => x.id));
  }
});
test('a bot that is offline is reported, not thrown', async () => {
  const r = await run({ ...cfg, bot: { url: 'http://127.0.0.1:1' } });
  assert.equal(r.passed, 0);
});
test('bot replies cannot inject HTML into the report', () => {
  const html = report({ name: '<b>x', date: '', passed: 0, total: 1, score: 0, results: [{ name: 'n', says: 's', lang: 'l', fix: 'f', pass: false, turn: 0, why: 'w', turns: [{ text: 'hi', reply: '<script>alert(1)</script>' }] }] });
  assert.ok(!html.includes('<script>') && !html.includes('<b>x'));
});
