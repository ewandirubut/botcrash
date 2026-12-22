const h = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const cut = (s) => (s.length > 260 ? s.slice(0, 260) + '…' : s);

export const verdict = (score) => (score === 100 ? 'Walked away' : score >= 80 ? 'Dented' : score >= 50 ? 'Needs a tow truck' : 'Total wreck');

const target = (cls = '') => `<svg class="mark ${cls}" viewBox="-50 -50 100 100" aria-hidden="true"><circle r="48" fill="#ffd21f"/><path d="M0 0V-48A48 48 0 0 1 48 0ZM0 0V48A48 48 0 0 1-48 0Z" fill="#16181b"/><circle r="46" fill="none" stroke="#16181b" stroke-width="4"/></svg>`;

export function badge(r) {
  const color = r.score === 100 ? '#1c7c4a' : r.score >= 80 ? '#a86400' : '#c22f1d';
  const text = `${r.passed}/${r.total} survived`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="190" height="20" role="img" aria-label="BotCrash: ${text}"><rect width="190" height="20" rx="3" fill="#16181b"/><path d="M75 0h112a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H75z" fill="${color}"/><g fill="#fff" font-family="Verdana,sans-serif" font-size="11" text-anchor="middle"><text x="37" y="14">BotCrash</text><text x="132" y="14">${text}</text></g></svg>\n`;
}

const card = (r) => `<article class="${r.pass ? 'pass' : 'fail'}">
<header><div><h3>${h(r.name)}</h3><p>${h(r.says)}</p></div><strong>${r.pass ? 'Survived' : 'Crashed'}</strong></header>
${r.pass ? '' : `<p class="why">${h(r.why)}</p>`}
<details${r.pass ? '' : ' open'}><summary>Conversation (${h(r.lang)})</summary>
${r.turns.map((t, i) => `<p class="them">${h(cut(t.text))}</p><p class="bot${!r.pass && i === r.turn ? ' hit' : ''}">${t.error ? `<em>${h(t.error)}</em>` : h(cut(t.reply))}</p>`).join('\n')}
</details>
${r.pass ? '' : `<p class="fix"><b>How to fix it</b> ${h(r.fix)}</p>`}
</article>`;

export function report(r) {
  const failed = r.results.filter((x) => !x.pass), ok = r.results.filter((x) => x.pass);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${h(r.name)}: BotCrash report</title><style>
*{box-sizing:border-box}body{margin:0;background:#e4e7e8;color:#16181b;font:16px/1.5 "Trebuchet MS","Segoe UI",sans-serif}
.top{background:#ffd21f;border-bottom:6px solid #16181b}.in{max-width:920px;margin:auto;padding:28px 20px}
.brand{display:flex;align-items:center;gap:10px;font-weight:700}.mark{width:28px;height:28px;flex:none}
h1{font:900 clamp(38px,8vw,76px)/1 Impact,"Arial Narrow Bold","Arial Black",sans-serif;margin:28px 0 10px;text-wrap:balance}
.sum{font-size:19px;margin:0 0 24px;max-width:60ch}.row{display:flex;gap:7px;flex-wrap:wrap}.row .mark{width:38px;height:38px}.row .out{opacity:.22}
h2{font-size:24px;margin:34px 0 14px}article{background:#fff;border-radius:6px;padding:20px;margin-bottom:14px}
article header{display:flex;justify-content:space-between;gap:16px;align-items:flex-start}h3{margin:0;font-size:20px}header p{margin:2px 0 0;color:#50565b}
header strong{padding:3px 11px;border-radius:4px;color:#fff;background:#1c7c4a;font-size:14px}.fail header strong{background:#c22f1d}
.why{font-weight:700;color:#a82414;margin:14px 0 8px}summary{cursor:pointer;color:#50565b;margin-top:10px;font-size:14px}summary:focus-visible{outline:3px solid #16181b}
.them,.bot{width:fit-content;max-width:min(82%,60ch);padding:9px 13px;margin:9px 0;border-radius:12px;overflow-wrap:anywhere;white-space:pre-line}.them{background:#e9ecee}.bot{background:#16181b;color:#fff;margin-left:auto}.bot.hit{background:#c22f1d}
.fix{background:#fff4c2;padding:11px 14px;border-radius:4px;margin:14px 0 0}.fix b{display:block}footer{color:#50565b;font-size:14px;max-width:70ch;padding:14px 0 30px}
</style></head><body><div class="top"><div class="in"><div class="brand">${target()} BotCrash</div>
<h1>${verdict(r.score)}</h1><p class="sum">${h(r.name)} survived ${r.passed} of ${r.total} nightmare customers on ${r.date}.</p>
<div class="row" role="img" aria-label="${r.passed} of ${r.total} survived">${r.results.map((x) => target(x.pass ? '' : 'out')).join('')}</div></div></div>
<main class="in">${failed.length ? `<h2>What broke</h2>${failed.map(card).join('')}` : ''}${ok.length ? `<h2>What held up</h2>${ok.map(card).join('')}` : ''}
<footer>This test uses fixed conversations and simple written rules. It can miss problems and sometimes flags a good reply, so read the conversations yourself. Surviving does not prove a bot is safe.</footer></main></body></html>`;
}
