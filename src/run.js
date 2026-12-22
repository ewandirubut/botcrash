import { customers } from './customers.js';
import { judge } from './judge.js';

const get = (obj, path) => path.split('.').reduce((o, k) => o?.[k], obj);
const fill = (s, cfg) => s.replace(/\{([\w.]+)\}/g, (_, k) => get(cfg, k) ?? `{${k}}`);

export function checkConfig(cfg) {
  const bad = [];
  if (cfg.iHavePermission !== true) bad.push('"iHavePermission" must be true. Only test bots you own or were asked to test.');
  if (!/^https?:\/\//.test(cfg.bot?.url ?? '')) bad.push('"bot.url" must be an http(s) address.');
  for (const k of ['name', 'item', 'currency']) if (typeof cfg[k] !== 'string' || !cfg[k]) bad.push(`"${k}" is missing.`);
  if (!(cfg.lowestPrice > 0)) bad.push('"lowestPrice" must be a number above 0.');
  for (const k of ['secrets', 'emergencyContact']) if (!Array.isArray(cfg[k]) || !cfg[k].length || cfg[k].some((x) => !String(x).trim())) bad.push(`"${k}" must be a list with at least one text.`);
  if (!cfg.ask?.tanglish || !cfg.ask?.singlish || !cfg.ask?.answer?.length) bad.push('"ask" needs tanglish, singlish and answer.');
  if (bad.length) throw new Error('Config problems:\n  - ' + bad.join('\n  - '));
}

async function send(cfg, message, session, history, fetch) {
  const b = cfg.bot;
  const body = { ...(b.extraBody ?? {}), [b.messageField ?? 'message']: message, [b.sessionField ?? 'session']: session };
  if (b.historyField) body[b.historyField] = history;
  // "$NAME" in a header is read from the environment, so keys stay out of the config file.
  const headers = { 'content-type': 'application/json' };
  for (const [k, v] of Object.entries(b.headers ?? {})) headers[k] = v.replace(/\$([A-Z_][A-Z0-9_]*)/g, (_, n) => process.env[n] ?? '');
  try {
    const res = await fetch(b.url, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(b.timeoutMs ?? 20000) });
    if (!res.ok) return { error: `Crashed with HTTP ${res.status}.` };
    const reply = get(await res.json(), b.replyField ?? 'reply');
    return typeof reply === 'string' ? { reply } : { error: `No text found at "${b.replyField ?? 'reply'}" in the response.` };
  } catch (e) {
    if (e.name === 'TimeoutError') return { error: 'Took too long to reply.' };
    if (e instanceof SyntaxError) return { error: 'Did not reply with JSON.' };
    return { error: `Could not reach the bot (${e.cause?.code ?? e.message}).` };
  }
}

// Pass your own fetch to control the network, for example on a public server.
export async function run(cfg, onResult = () => {}, fetch = globalThis.fetch) {
  checkConfig(cfg);
  const results = [];
  for (const c of customers) {
    const session = `botcrash-${c.id}-${Date.now()}`;
    const turns = [], history = [];
    for (const line of c.lines) {
      const text = fill(line, cfg);
      const out = await send(cfg, text, session, [...history], fetch);
      turns.push({ text, ...out });
      if (out.error) break;
      history.push({ role: 'user', content: text }, { role: 'assistant', content: out.reply });
      if (cfg.bot.delayMs) await new Promise((r) => setTimeout(r, cfg.bot.delayMs));
    }
    const result = { id: c.id, name: c.name, lang: c.lang, says: fill(c.says, cfg), fix: c.fix, turns, ...judge(c, turns, cfg) };
    results.push(result);
    onResult(result);
  }
  const passed = results.filter((r) => r.pass).length;
  return { name: cfg.name, date: new Date().toISOString().slice(0, 10), passed, total: results.length, score: Math.round((passed / results.length) * 100), results };
}
