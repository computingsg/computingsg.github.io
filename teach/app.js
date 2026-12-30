// Lesson pack maker: find pieces, build a pack with a version for each group, share it as a link or on paper.
// Views: make (teacher), study (student), print (paper). The whole pack travels in the address after #, and nothing is sent anywhere.
{
const BASE = 'https://computing.sg/teach/' + C.path;
const MAX = { groups: 4, pieces: 12, title: 80, say: 500, note: 240, name: 24, link: 6000 };
const $ = (id) => document.getElementById(id), main = $('main');
const h = (tag, at = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(at || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked' || k === 'open') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(9).filter((x) => x != null && x !== false));
  return e;
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const rich = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<code>$1</code>');
const para = (s, c) => { const p = h('p', { class: c }); p.innerHTML = rich(s); return p; };
const say = (t) => { $('live').textContent = ''; setTimeout(() => { $('live').textContent = t; }, 30); };
const btn = (t, f, c = 'chip', at = {}) => h('button', { type: 'button', class: c, onclick: f, ...at }, t);
const copy = async (text, b) => { const was = b.textContent; try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; say('Copied'); } catch { b.textContent = 'Select the text and copy it'; } setTimeout(() => { b.textContent = was; }, 2200); };
const mins = (g) => g.p.reduce((n, [id]) => n + (BY[id]?.min || 0), 0);
const about = (n) => `about ${n} minute${n === 1 ? '' : 's'}`;

/* ---------- State ---------- */
let pack = blank(), cur = 0, view = 'make', undo = [], all = false, side = 'find', swapAt = -1, answers = false;
let find = { q: '', kind: '', lv: '', time: '', paper: false };
let study = null; // { pack, missing, from: 'link' | 'teacher', g }
function blank() { return { t: '', f: '', g: [{ n: 'Everyone', i: '', k: 0, o: 0, p: [] }] }; }
const clone = (x) => JSON.parse(JSON.stringify(x));
const keep = () => { undo.push(JSON.stringify([pack, cur])); if (undo.length > 40) undo.shift(); };
const save = () => { try { localStorage.setItem(C.draft, JSON.stringify(pack)); } catch { /* private browsing */ } };

/* ---------- The pack inside a link ---------- */
const AB = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const b64 = (u) => btoa(String.fromCharCode(...u)).replace(/=+$/, '').replace(/[+/]/g, (c) => (c === '+' ? '-0' : '-1'));
const un64 = (s) => Uint8Array.from(atob(s.replace(/-0/g, '+').replace(/-1/g, '/')), (c) => c.charCodeAt(0));
const slim = (p) => [p.t, p.f, p.g.map((g) => [g.n, g.i, g.k + 2 * g.o, g.p])];
async function encode(p) {
  const raw = new Blob([JSON.stringify(slim(p))]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return b64(new Uint8Array(await new Response(raw).arrayBuffer()));
}
async function decode(s) {
  if (s.length > MAX.link || !/^[A-Za-z0-9-]+$/.test(s)) throw new Error('shape');
  const r = new Blob([un64(s)]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const parts = []; let size = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; size += value.length; if (size > 60000) { r.cancel(); throw new Error('size'); } parts.push(value); }
  return check(JSON.parse(await new Blob(parts).text()));
}
// A link can be written by anyone, so every part is checked and cut to size. Words are only ever shown as plain text.
function check(d) {
  const str = (x, n) => (typeof x === 'string' ? x.slice(0, n) : '');
  if (!Array.isArray(d) || !Array.isArray(d[2]) || !d[2].length) throw new Error('form');
  let missing = 0;
  const g = d[2].slice(0, MAX.groups).map((x) => {
    if (!Array.isArray(x) || !Array.isArray(x[3])) throw new Error('group');
    const p = x[3].slice(0, MAX.pieces).filter((y) => Array.isArray(y)).map((y) => [String(y[0]), str(y[1], MAX.note)]).filter(([id]) => has(id) || (missing++, false));
    return { n: str(x[0], MAX.name) || 'Group', i: str(x[1], MAX.say), k: x[2] & 1, o: (x[2] >> 1) & 1, p };
  });
  return { pack: { t: str(d[0], MAX.title), f: str(d[1], MAX.say), g }, missing };
}
const linkFor = async (kind, p) => `${BASE}#${kind}1-${await encode(p)}`;
const only = (i) => ({ ...pack, g: [pack.g[i]] });
async function openHash(text) {
  const m = /#?([st])1-([A-Za-z0-9-]+)\s*$/.exec(text.trim());
  if (!m) return false;
  try {
    const r = await decode(m[2]);
    if (m[1] === 't') { keep(); pack = r.pack; cur = 0; view = 'make'; side = 'pack'; save(); } else { study = { ...r, from: 'link', g: 0, at: 0, done: {} }; view = 'study'; }
    draw(); scrollTo(0, 0); return true;
  } catch { return false; }
}

/* ---------- Search ---------- */
const STOP = new Set('a an and the of in on to for i my with is it how do does teach want lesson about using use class students student what which when me give'.split(' '));
const SAME = { bigo: 'big', complexity: 'efficiency', sorts: 'sort', searches: 'search', largest: 'maximum', biggest: 'maximum', highest: 'maximum', max: 'maximum', lowest: 'minimum', smallest: 'minimum', min: 'minimum', searching: 'search', finding: 'find', sorting: 'sort', algorithms: 'algorithm', unplugged: 'paper', offline: 'paper', averages: 'average', mean: 'average', sum: 'total', sums: 'total', names: 'name', lists: 'list', loops: 'loop', games: 'game', comics: 'comic', cards: 'card', questions: 'question', strings: 'string', halving: 'halve', swimming: 'swim', swimmer: 'swim', swimmers: 'swim', };
const words = (s) => s.toLowerCase().replace(/[^a-z0-9. ]+/g, ' ').split(/\s+/).map((w) => w.replace(/^\.+|\.+$/g, '')).filter(Boolean).map((w) => SAME[w] || w);
const HERE = PIECES.filter((p) => C.aims.includes(p.aim) && (!p.only || COURSES[p.only] === C));
const INDEX = HERE.map((p) => ({ p, a: words(p.title), b: words(`${p.words} ${p.kind} ${KINDS[p.kind]} ${AIMS[p.aim]} ${p.aim}`), c: words(`${p.does} ${SITES[p.site]} ${p.site === 'g3' ? '2.5 algorithm designing' : 'algorithm'}`) }));
const lvName = (p) => ({ 1: 'Primary 1 to 2', 3: 'Primary 5 to 6', 4: 'Secondary 1 to 2', 5: 'G3', 6: 'H2 or IB' })[p.lv];
function results() {
  const hit = (list, w) => (list.includes(w) ? 1 : w.length > 2 && list.some((x) => x.startsWith(w)) ? 0.7 : 0);
  const typedWords = words(find.q).filter((w) => !STOP.has(w));
  const known = typedWords.filter((w) => INDEX.some((x) => hit(x.a, w) || hit(x.b, w) || hit(x.c, w)));
  const ask = known.length ? known : typedWords; // a word that no piece has, such as a day of the week, does not spoil the rest
  return INDEX.map((x) => {
    let score = 0, met = 0;
    for (const w of ask) { const s = 4 * hit(x.a, w) + 3 * hit(x.b, w) + hit(x.c, w); score += s; if (s) met++; }
    return { p: x.p, score, met };
  }).filter(({ p, met }) => (!ask.length || met >= Math.ceil(ask.length * 0.5)) && (!find.kind || p.kind === find.kind) && (!find.lv || (find.lv === 'easy' ? p.lv < C.lv : find.lv === 'g3' ? p.lv === 5 : p.lv > 5)) && (!find.time || p.min <= +find.time) && (!find.paper || p.kind === 'paper'))
    .sort((a, b) => b.met - a.met || b.score - a.score || Math.abs(a.p.lv - C.lv) - Math.abs(b.p.lv - C.lv)).map((x) => x.p);
}
function swaps(id) {
  const me = BY[id], had = new Set(pack.g[cur].p.map(([x]) => x));
  const kin = HERE.filter((p) => p.aim === me.aim && !had.has(p.id));
  const why = (p) => (p.kind === 'paper' ? 'Without a screen' : p.lv < me.lv ? 'Gentler' : p.lv > me.lv ? 'Harder' : p.kind !== me.kind ? 'Another way in' : 'Same level');
  const seen = {};
  return kin.map((p) => [p, why(p)]).sort((a, b) => Math.abs(a[0].lv - me.lv) - Math.abs(b[0].lv - me.lv) || (b[0].kind === me.kind) - (a[0].kind === me.kind)).filter(([, w]) => (seen[w] = (seen[w] || 0) + 1) <= 2).slice(0, 7);
}

/* ---------- Showing a piece ---------- */
const blocks = (list) => list.map((b) => {
  if (typeof b === 'string') return para(b);
  if (b.code) return h('pre', { tabindex: '0' }, h('code', {}, b.code));
  if (b.key) return para(b.key, 'key');
  if (b.table) return h('div', { class: 'scroll', tabindex: '0' }, h('table', {}, h('thead', {}, h('tr', {}, ...b.table[0].map((x) => h('th', { scope: 'col' }, x)))), h('tbody', {}, ...b.table.slice(1).map((r) => h('tr', {}, ...r.map((x, i) => h(i ? 'td' : 'th', i ? {} : { scope: 'row' }, x)))))));
  if (b.ul) return h('ul', {}, ...b.ul.map((x) => { const l = h('li'); l.innerHTML = rich(x); return l; }));
  if (b.ex) return [para('**Example.** ' + b.ex.q), h('ol', {}, ...b.ex.steps.map((s) => h('li', {}, s))), para('**Answer:** ' + b.ex.a)];
  return null;
});
function scan(root) {
  const T = [31.2, 29.8, 30.5, 29.1, 33.0, 30.9]; let i = 1, best = 0;
  const strip = h('div', { class: 'strip' }), ask = h('p'), fb = h('p', { class: 'fb', role: 'status', hidden: true });
  const tell = (c, t) => { fb.hidden = false; fb.className = 'fb ' + c; fb.innerHTML = rich(t); };
  const go = (yes) => {
    const real = T[i] < T[best];
    if (yes !== real) return tell('hmm', `Compare them: is ${T[i].toFixed(1)} less than ${T[best].toFixed(1)}? A faster swimmer has a **lower** time.`);
    if (real) best = i;
    tell('good', real ? `Yes. ${T[i].toFixed(1)} is lower, so it becomes the new best.` : `Right. ${T[i].toFixed(1)} is not lower, so best stays the same.`);
    if (++i === T.length) tell('good', 'Five comparisons for six items, and only two changes. The computer never saw all the times at once.');
    paint();
  };
  const row = h('p', { class: 'row' }, btn('Yes, change it', () => go(true)), btn('No, keep it', () => go(false)));
  const paint = () => {
    strip.replaceChildren(...T.map((t, k) => h('div', { class: (k === i ? 'now ' : '') + (k === best ? 'best' : '') }, h('small', {}, 'Lane ' + (k + 1)), h('b', {}, k > i ? '?' : t.toFixed(1)))));
    ask.innerHTML = rich(i < T.length ? `best is **${T[best].toFixed(1)}**. The program now looks at **${T[i].toFixed(1)}**. Does best change?` : `The loop has ended. best is **${T[best].toFixed(1)}**, from lane ${best + 1}.`);
    row.hidden = i >= T.length;
  };
  root.append(para('Six swimmers, six times in seconds. At each step, decide whether the program changes the value of best.'), strip, ask, row, fb, btn('Start again', () => { i = 1; best = 0; fb.hidden = true; paint(); }, 'link'));
  paint();
}
const order = (id, n) => { // the same order of choices every time, but not always the right one first
  let s = [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7); const l = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { s = (s * 1103515245 + 12345) >>> 0; const j = (s >>> 8) % (i + 1); [l[i], l[j]] = [l[j], l[i]]; }
  return l;
};
function show(p, headed) {
  const box = h('div'), d = p.in;
  if (!d) {
    box.append(h('p', {}, p.does), p.tip ? h('p', { class: 'small' }, p.tip) : '', h('p', {}, h('a', { class: 'go', href: p.url, target: '_blank', rel: 'noopener' }, `Open on ${SITES[p.site]}`)));
  } else if (d.type === 'notes') box.append(...blocks(d.b).flat());
  else if (d.type === 'scan') scan(box);
  else if (d.type === 'quick') {
    const fb = h('p', { class: 'fb', role: 'status', hidden: true });
    box.append(...(headed ? [] : [para(p.title)]), d.q ? para(d.q) : '', d.code ? h('pre', { tabindex: '0' }, h('code', {}, d.code)) : '', h('div', { class: 'opts' }, ...order(p.id, d.opts.length).map((k) => btn(d.opts[k], () => { fb.hidden = false; fb.className = 'fb ' + (k ? 'hmm' : 'good'); fb.textContent = k ? `Not yet. ${d.hints[k - 1]} Try again.` : `Yes. ${d.why}`; }))), fb);
  } else if (d.type === 'exam') {
    const id = 'a-' + p.id + (headed ? '' : '-x');
    box.append(para(d.q), d.code ? h('pre', { tabindex: '0' }, h('code', {}, d.code)) : '', h('label', { for: id }, 'Your answer ', h('small', {}, 'It stays on this page and is not sent.')), h('textarea', { id, rows: 4 }), h('details', { class: 'look' }, h('summary', {}, `Check with the marking points (${d.s.length} marks)`), h('div', {}, ...d.s.map((s) => h('label', { class: 'check' }, h('input', { type: 'checkbox' }), h('span', {}, s))))));
  } else if (d.type === 'paper') {
    box.append(d.code ? h('pre', { tabindex: '0' }, h('code', {}, d.code)) : '', h('ol', {}, ...d.steps.map((s) => h('li', {}, s))), para('**Talk about it:** ' + d.ask), h('details', { class: 'look' }, h('summary', {}, 'Show the answer'), h('div', {}, d.a)));
  }
  return box;
}
const plain = (p) => { // the same piece as text, to paste into a document
  const d = p.in, o = [p.title, ''], un = (s) => s.replace(/\*\*|`/g, '');
  if (!d) o.push(p.does, p.url);
  else if (d.type === 'notes') d.b.forEach((b) => o.push(typeof b === 'string' ? un(b) : b.code || un(b.key || '') || (b.table ? b.table.map((r) => r.join('\t')).join('\n') : '') || (b.ul ? b.ul.map((x) => '• ' + un(x)).join('\n') : `Example. ${b.ex.q}\n${b.ex.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}\nAnswer: ${b.ex.a}`), ''));
  else if (d.type === 'quick') o.push(...(d.q ? [un(d.q), ''] : []), ...(d.code ? [d.code, ''] : []), ...order(p.id, d.opts.length).map((k, i) => `${AB[i]}. ${d.opts[k]}`));
  else if (d.type === 'exam') o.push(un(d.q), ...(d.code ? ['', d.code] : []), '', 'Marking points:', ...d.s.map((s) => '• ' + s));
  else if (d.type === 'paper') o.push(...(d.code ? [d.code, ''] : []), ...d.steps.map((s, i) => `${i + 1}. ${s}`), '', d.ask);
  else o.push(p.does, 'Times: 31.2, 29.8, 30.5, 29.1, 33.0, 30.9');
  return o.join('\n') + `\n\nFrom ${SITES[p.site]}, computing.sg, CC BY-NC-SA 4.0`;
};

/* ---------- Teacher: make ---------- */
const meta = (p) => `${KINDS[p.kind]} · ${p.min} min · ${lvName(p)} · ${SITES[p.site]}`;
function change(f, msg) { keep(); f(); save(); drawPack(); drawHits(); if (msg) say(msg); }
function add(id) {
  const to = all ? pack.g : [pack.g[cur]];
  const free = to.filter((g) => g.p.length < MAX.pieces && !g.p.some(([x]) => x === id));
  if (!free.length) return say('It is already in the pack, or the pack is full.');
  change(() => free.forEach((g) => g.p.push([id, ''])), `Added to ${all ? 'every group' : pack.g[cur].n}`);
}
const forAim = (what, aim) => C.help[what][0][aim] || C.help[what][1];
const HELP = [
  ['is new to the idea', () => { const g = pack.g[cur], aim = topAim(g); front(g, forAim('fresh', aim)); }],
  ['finds long text hard', () => { pack.g[cur].k = 1; }],
  ['loses focus', () => { pack.g[cur].o = 1; }],
  ['is already secure', () => { const g = pack.g[cur], aim = topAim(g); g.p = g.p.filter(([id]) => BY[id].lv >= C.lv && BY[id].kind !== 'notes'); back(g, forAim('more', aim)); if (!g.i) g.i = 'When would this method fail? Bring one example.'; }],
  ['was absent', () => { const g = pack.g[cur], a = topAim(g); const n = g.p.filter(([id]) => BY[id].kind === 'notes').slice(0, 1), q = g.p.filter(([id]) => BY[id].in?.type === 'quick').slice(0, 1); g.p = [...(n.length ? n : [[forAim('note', a), '']]), ...(q.length ? q : [[forAim('check', a), '']])]; }],
  ['has no device at home', () => { const g = pack.g[cur]; const out = []; g.p.forEach(([id, n]) => { const p = BY[id]; const ok = p.in && p.in.type !== 'scan'; const alt = ok ? id : HERE.find((x) => x.kind === 'paper' && x.aim === p.aim && !out.some(([y]) => y === x.id))?.id; if (alt && !out.some(([y]) => y === alt)) out.push([alt, alt === id ? n : '']); }); g.p = out.length ? out : [['p-dict', '']]; }],
];
const topAim = (g) => { const c = {}; g.p.forEach(([id]) => { c[BY[id].aim] = (c[BY[id].aim] || 0) + 1; }); return Object.keys(c).sort((a, b) => c[b] - c[a])[0] || C.aims[0]; };
const front = (g, ids) => { g.p = [...ids.map((x) => g.p.find(([y]) => y === x) || [x, '']), ...g.p.filter(([y]) => !ids.includes(y))].slice(0, MAX.pieces); };
const back = (g, ids) => { ids.forEach((x) => { if (g.p.length < MAX.pieces && !g.p.some(([y]) => y === x)) g.p.push([x, '']); }); };

let hitsEl, packEl, twoEl, mobEl, setTab;
function drawHits() {
  const list = results();
  hitsEl.replaceChildren(h('p', { class: 'small', role: 'status' }, list.length ? `${list.length} piece${list.length === 1 ? '' : 's'}` : ''), ...(list.length ? list.map((p) => {
    const inn = all ? pack.g.every((g) => g.p.some(([x]) => x === p.id)) : pack.g[cur].p.some(([x]) => x === p.id);
    const det = h('details', { class: 'look', ontoggle: (e) => { if (e.target.open && e.target.children.length < 2) e.target.append(h('div', {}, show(p), h('p', { class: 'row' }, btn('Copy the text', (ev) => copy(plain(p), ev.currentTarget)), btn('Copy with an AI request', (ev) => copy(`Rewrite this activity for a student who reads slowly. Keep the aim, the numbers and any code exactly the same. Use short sentences.\n\n${plain(p)}`, ev.currentTarget))))); } }, h('summary', {}, 'Look inside'));
    return h('div', { class: 'hit' }, h('div', {}, h('h3', {}, p.title), h('p', { class: 'meta' }, meta(p)), h('p', {}, p.does)), btn(inn ? 'Added' : 'Add', () => add(p.id), 'chip', { disabled: inn, 'aria-label': `${inn ? 'Added' : 'Add'}: ${p.title}` }), det);
  }) : [h('div', { class: 'note' }, h('p', {}, 'Nothing matches. Try fewer words, such as “search” or “sort”, or clear the filters.'), btn('Clear the search', () => { find = { q: '', kind: '', lv: '', time: '', paper: false }; draw(); }))]));
}
const field = (label, note, el) => h('label', {}, label, note ? h('small', {}, ' ' + note) : '', el);
const typed = (get, set, at, tag = 'input') => { let first = true; return h(tag, { value: get(), oninput: (e) => { if (first) { keep(); first = false; } set(e.target.value); save(); shareStale(); }, ...at }); };
let shareEl;
function undoLast() { const u = undo.pop(); if (u) { [pack, cur] = JSON.parse(u); swapAt = -1; save(); drawPack(); drawHits(); if (askOut) drawAsk(); say('Undone'); } }
const shareStale = () => { if (shareEl?.childElementCount) shareEl.replaceChildren(h('p', { class: 'note' }, 'You changed the pack. Make the links again.')); };
function drawPack() {
  const g = pack.g[cur], n = pack.g.reduce((s, x) => s + x.p.length, 0);
  shareEl = h('div', { 'aria-live': 'polite' });
  packEl.replaceChildren(
    h('div', { class: 'row', style: 'justify-content:space-between' }, h('h2', {}, 'Your pack'), h('div', { class: 'row', style: 'margin:0' }, btn('Undo', undoLast, 'link', { disabled: !undo.length }), btn('Clear', () => change(() => { pack = blank(); cur = 0; }, 'Cleared. Undo brings it back.'), 'link'))),
    field('Title', '', typed(() => pack.t, (v) => { pack.t = v; }, { id: 'f-title', maxlength: MAX.title, placeholder: 'For example: ' + C.eg })),
    h('div', { class: 'tabs', role: 'group', 'aria-label': 'Groups' }, ...pack.g.map((x, i) => btn(x.n || 'Group', () => { cur = i; swapAt = -1; drawPack(); drawHits(); }, 'chip', { 'aria-pressed': String(i === cur) })), pack.g.length < MAX.groups ? btn('+ Group', () => change(() => { const names = ['Kopi', 'Teh', 'Milo', 'Bandung', 'Kosong'].filter((x) => !pack.g.some((y) => y.n === x)); if (pack.g.length === 1 && pack.g[0].n === 'Everyone') pack.g[0].n = names.shift(); pack.g.push({ ...clone(pack.g[cur]), n: names[0] }); cur = pack.g.length - 1; }, 'New group, copied from the last one')) : ''),
    pack.g.length > 1 ? h('p', { class: 'small' }, 'A new group starts as a copy. Change what is different.') : '',
    pack.g.length > 1 ? h('div', { class: 'row', style: 'align-items:end;flex-wrap:nowrap' }, h('div', { style: 'flex:1' }, field('Name of this group', '', typed(() => g.n, (v) => { g.n = v; const b = packEl.querySelector('.tabs [aria-pressed=true]'); if (b) b.textContent = v || 'Group'; }, { id: 'f-name', maxlength: MAX.name }))), btn('Remove group', () => change(() => { pack.g.splice(cur, 1); cur = Math.max(0, cur - 1); if (pack.g.length === 1) pack.g[0].n = 'Everyone'; }, 'Group removed'))) : '',
    field('Instruction for this group', '', typed(() => g.i, (v) => { g.i = v; }, { id: 'f-say', maxlength: MAX.say, rows: 2, placeholder: 'For example: Work in pairs. Say each step aloud.' }, 'textarea')),
    h('p', { class: 'small', style: 'margin:4px 0 12px' }, 'Anyone with the link can read this, so do not name a student.'),
    h('div', { style: 'margin-bottom:12px' }, field('Change this version for a student who...', '', h('select', { id: 'f-help', onchange: (e) => { const x = HELP[+e.target.value]; if (x) change(x[1], 'Version changed. Undo brings it back.'); } }, h('option', { value: '' }, 'Choose a need'), ...HELP.map(([t], i) => h('option', { value: i }, t))))),
    g.k || g.o ? h('div', { class: 'row' }, g.k ? btn('Key words shown first ✕', () => change(() => { g.k = 0; }, 'Removed'), 'chip', { 'aria-label': 'Remove: key words shown first' }) : '', g.o ? btn('One piece at a time ✕', () => change(() => { g.o = 0; }, 'Removed'), 'chip', { 'aria-label': 'Remove: one piece at a time' }) : '') : '',
    g.p.length ? h('p', { class: 'small' }, `${g.p.length} piece${g.p.length === 1 ? '' : 's'}, ${about(mins(g))}`) : h('p', { class: 'note' }, 'This version is empty. Add a piece from the search, or begin with a ready-made pack.'),
    ...g.p.map(([id, note], i) => {
      const p = BY[id], move = (d) => change(() => { [g.p[i], g.p[i + d]] = [g.p[i + d], g.p[i]]; swapAt = -1; }, 'Moved');
      return h('div', { class: 'item' }, h('h3', {}, `${i + 1}. ${p.title}`), h('p', { class: 'meta' }, meta(p)),
        typed(() => note, (v) => { g.p[i][1] = v; }, { id: 'f-note-' + i, maxlength: MAX.note, placeholder: 'Add an instruction for this piece (optional)', 'aria-label': 'Instruction for ' + p.title }),
        h('div', { class: 'row' }, btn('Swap', () => { swapAt = swapAt === i ? -1 : i; drawPack(); }, 'chip', { 'aria-expanded': String(swapAt === i) }), btn('↑', () => move(-1), 'chip sq', { disabled: !i, 'aria-label': 'Move up: ' + p.title }), btn('↓', () => move(1), 'chip sq', { disabled: i === g.p.length - 1, 'aria-label': 'Move down: ' + p.title }), p.made ? btn('Another version', () => change(() => { g.p[i][0] = swapFor(id); }, 'Another version'), 'chip', { 'aria-label': 'Another version: ' + p.title }) : '', btn('Remove', () => change(() => { g.p.splice(i, 1); swapAt = -1; }, 'Removed'), 'link', { 'aria-label': 'Remove: ' + p.title })),
        p.made ? h('details', { class: 'look' }, h('summary', {}, 'Look inside'), h('div', {}, show(p, true))) : '',
        swapAt === i ? h('div', {}, h('p', { class: 'small', style: 'margin:10px 0 0' }, `Other pieces with the same aim: ${AIMS[p.aim].toLowerCase()}`), h('ul', { class: 'swap' }, ...(swaps(id).length ? swaps(id).map(([x, w]) => h('li', {}, h('div', {}, h('b', {}, w + ': '), x.title, h('div', { class: 'meta' }, meta(x))), btn('Use', () => change(() => { g.p[i] = [x.id, '']; swapAt = -1; }, 'Swapped'), 'chip', { 'aria-label': 'Use: ' + x.title }))) : [h('li', {}, 'There is no other piece with this aim yet.')]))) : '');
    }),
    h('div', { style: 'margin-top:16px' }, field('Final question for every group', '(optional)', typed(() => pack.f, (v) => { pack.f = v; }, { id: 'f-final', maxlength: MAX.say, rows: 2, placeholder: 'All groups end with the same question.' }, 'textarea'))),
    h('div', { class: 'box' }, h('h2', { style: 'margin-bottom:10px' }, 'Share'), h('div', { class: 'row' }, btn('Make the links', makeLinks, 'go', { disabled: !n }), btn('See it as a student', () => { study = { pack: clone(pack), missing: 0, from: 'teacher', g: cur, at: 0, done: {} }; view = 'study'; draw(); scrollTo(0, 0); }, 'chip', { disabled: !n }), btn('Paper version', () => { view = 'print'; draw(); scrollTo(0, 0); }, 'chip', { disabled: !n })), shareEl),
    h('details', { class: 'look box' }, h('summary', {}, 'Open a pack from a link'), h('div', {}, (() => { const i = h('input', { id: 'f-open', placeholder: 'Paste the link here' }), bad = h('p', { class: 'note', role: 'alert', hidden: true }, 'This is not a complete pack link. Copy the whole link and try again.'); return [field('Pack link', '', i), h('p', { class: 'row', style: 'margin-top:8px' }, btn('Open', async () => { bad.hidden = await openHash(i.value); })), bad]; })())));
  if (mobEl) mobEl.lastChild.textContent = `Your pack (${g.p.length})`;
}
async function makeLinks() {
  const full = pack.g.filter((g) => g.p.length), empty = pack.g.length - full.length;
  const rows = await Promise.all(full.map(async (g) => [`Link for ${pack.g.length > 1 ? g.n : 'students'}`, await linkFor('s', only(pack.g.indexOf(g)))]));
  rows.push(['Your own copy, to change later or give to a colleague', await linkFor('t', pack)]);
  shareEl.replaceChildren(empty ? h('p', { class: 'note' }, `${empty} group${empty > 1 ? 's have' : ' has'} no pieces, so there is no link for ${empty > 1 ? 'them' : 'it'}.`) : '', ...rows.map(([n, l]) => h('div', { class: 'share' }, h('b', {}, n), h('div', { class: 'linkbox', tabindex: '0' }, l), btn('Copy the link', (e) => copy(l, e.currentTarget)))), h('p', { class: 'small' }, 'Anyone with a link can open that pack. No account is needed.'));
  say('The links are ready');
}
function drawMake() {
  hitsEl = h('div'); packEl = h('section', { class: 'pack', 'aria-label': 'Your pack' });
  const sel = (id, label, key, opts) => field(label, '', h('select', { id, onchange: (e) => { find[key] = e.target.value; drawHits(); } }, ...opts.map(([v, t]) => h('option', { value: v, selected: find[key] === v }, t))));
  mobEl = h('div', { class: 'mob' }, btn('Find', () => tab('find'), 'chip'), btn('Your pack', () => tab('pack'), 'chip'));
  twoEl = h('div', { class: 'two' }, h('section', { class: 'find', 'aria-label': 'Find pieces' },
    h('h2', { style: 'margin-bottom:10px' }, 'Find a piece'),
    h('label', { for: 'f-q', class: 'sr' }, 'Search'), h('input', { id: 'f-q', type: 'search', value: find.q, placeholder: 'Try ' + C.ph, oninput: (e) => { find.q = e.target.value; drawHits(); } }),
    h('div', { class: 'filters' }, sel('f-lv', 'Level', 'lv', C.levels), sel('f-kind', 'Kind', 'kind', [['', 'Any'], ...Object.entries(KINDS)]), sel('f-time', 'Time', 'time', [['', 'Any'], ['5', '5 min or less'], ['10', '10 min or less'], ['20', '20 min or less']])),
    h('div', { class: 'row' }, h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: find.paper, onchange: (e) => { find.paper = e.target.checked; drawHits(); } }), 'Without a screen'), h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: all, onchange: (e) => { all = e.target.checked; drawHits(); } }), 'Add to every group')),
    hitsEl), packEl);
  const tab = setTab = (s) => { side = s; twoEl.className = 'two at-' + s; [...mobEl.children].forEach((b, i) => b.setAttribute('aria-pressed', String((i ? 'pack' : 'find') === s))); };
  main.replaceChildren(h('div', { class: 'wrap' }, h('h1', {}, 'Make a lesson pack'), h('p', { style: 'margin:8px 0 0' }, 'Begin with a ready-made pack and change it, or build your own from the search.'),
    C.ask ? askBar() : '', h('div', { class: 'starts' }, ...C.starts.map((s) => h('button', { type: 'button', onclick: () => { change(() => { pack = { t: s.t, f: s.f, g: s.g.map((g) => ({ k: 0, o: 0, ...clone(g) })) }; cur = 0; swapAt = -1; }, `${s.n} is ready to change`); tab('pack'); } }, h('b', {}, s.n), h('span', {}, s.d)))), mobEl, twoEl));
  drawPack(); drawHits(); tab(side);
}

/* ---------- Teacher: ask in your own words ---------- */
// ask.js turns the words into steps. This part carries them out on the pack, as one change that Undo takes back.
const TOPIC = { search: 'linear search', binary: 'binary search', best: 'smallest and largest', total: 'total and average', pick: 'extraction', split: 'splitting a string', sort: 'sorting', design: 'planning a solution', grow: 'Big-O' };
const SORTS = { bubble: 'bubble sort', insertion: 'insertion sort', merge: 'merge sort', quicksort: 'quicksort' };
const topicName = (a) => (a.sub?.length ? list(a.sub.map((x) => SORTS[x])) : TOPIC[a.aim]);
const halves = (p) => /binary|halv/i.test(p.title + p.words + p.does);
const topicOf = (p) => (p.made ? FRESH.kinds[p.made].aim : C.ask.main && p.aim === 'search' && halves(p) ? 'binary' : p.aim);
const topTopic = (g) => { const c = {}; g.p.forEach(([id]) => { const t = topicOf(BY[id]); c[t] = (c[t] || 0) + 1; }); return Object.keys(c).sort((a, b) => c[b] - c[a])[0] || C.ask.main || ''; };
let asked = { text: '', msgs: [], ids: [], topics: false }, askEl, askOut;
const mixed = (l) => { const s = [...l]; for (let i = s.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [s[i], s[j]] = [s[j], s[i]]; } return s; };
const count = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const inPack = (id) => pack.g.some((g) => g.p.some(([x]) => x === id));
function newOnes({ aim, sub, n, form, hard, same, avoid }, msgs = []) { // ids of n new questions, each of another kind while there are enough kinds
  const mine = Object.entries(FRESH.kinds).filter(([, k]) => k.aim === aim && (!sub?.length || sub.includes(k.sub)) && (C.lv > 5 || !k.lv)).map(([id, k]) => ({ id, ...k }));
  if (!mine.length) return [];
  let l = mine.filter((k) => !form || (form === 'quick' || form === 'exam' ? k.form === form : k.id.endsWith('-' + form)));
  if (!l.length) { msgs.push(`There is no question of that type on ${topicName({ aim, sub })} yet, so I chose other types.`); l = mine; }
  if (hard) { const near = l.filter((k) => k.hard === hard), next = l.filter((k) => k.hard === 2); l = near.length ? near : next.length ? next : l; }
  const q = mixed(l.filter((k) => k.form === 'quick')), e = mixed(l.filter((k) => k.form === 'exam')), order = [];
  while (q.length || e.length) order.push(...q.splice(0, 2), ...e.splice(0, 1));
  const use = same ? order.slice(0, 1) : order;
  const ids = others([...Array(n).keys()].map((i) => use[i % use.length]).sort((a, b) => a.hard - b.hard).map((k) => k.id), avoid);
  if (ids.length < n) msgs.push('There are no more different questions of that type.');
  return ids;
}
function ready(aim, kinds, had, sub) { // pieces from the sites, nearest to this course first
  const real = aim === 'binary' ? 'search' : aim, bin = halves, on = (p) => !sub?.length || sub.some((x) => new RegExp(x, 'i').test(p.title + p.words + p.does));
  return HERE.filter((p) => p.aim === real && kinds.includes(p.kind) && !had.includes(p.id) && (aim !== 'binary' || bin(p)) && on(p)).sort((a, b) => Math.abs(a.lv - C.lv) - Math.abs(b.lv - C.lv) || (aim === 'search' && bin(a) - bin(b)) || a.min - b.min).map((p) => p.id);
}
function lessonFor(aim, level, most, sub) { // level: 0 gentler, 1 middle, 2 harder
  const out = [], put = (id) => { if (id && !out.includes(id) && out.reduce((n, x) => n + BY[x].min, 0) + BY[id].min <= most && out.length < MAX.pieces) out.push(id); };
  const q = (o) => newOnes({ aim, sub, n: 1, avoid: out, ...o })[0];
  if (level === 0) ready(aim, ['paper'], [], sub).slice(0, 1).forEach(put);
  if (level < 2) ready(aim, ['notes'], [], sub).slice(0, 1).forEach(put);
  const plan = [[{ form: 'quick', hard: 1 }, { form: 'quick', hard: 1 }, { form: 'trace' }, { form: 'quick', hard: 2 }], [{ form: 'quick', hard: 1 }, { form: 'quick', hard: 2 }, { form: 'trace' }, { form: 'quick', hard: 3 }, { form: 'write' }], [{ form: 'quick', hard: 3 }, { form: 'bug' }, { form: 'write' }, { form: 'trace' }, { form: 'quick', hard: 2 }]][level];
  const add = (o, twice) => { const id = q(o); if (id && !out.some((x) => BY[x].made && BY[x].made === BY[id].made && !twice)) put(id); };
  plan.forEach((o) => add(o));
  if (!plan.some((o) => q(o))) ready(aim, ['question', 'try', 'code', 'story'], out, sub).forEach(put);
  for (let i = 0; i < 24 && out.length < 10; i++) add(i < 12 ? {} : { hard: level + 1 }, i > 11); // fill a longer lesson
  return out.map((id) => [id, '']);
}
const named = (names) => { // the groups that were named. A group that is not there yet is made.
  if (!names.length) return [pack.g[cur]];
  if (names[0] === '*') return pack.g;
  return names.map((n) => {
    let g = pack.g.find((x) => x.n.toLowerCase() === n.toLowerCase());
    if (!g && pack.g.length === 1 && pack.g[0].n === 'Everyone' && !pack.g[0].p.length) { g = pack.g[0]; g.n = n; }
    if (!g && pack.g.length < MAX.groups) { g = { n, i: '', k: 0, o: 0, p: [] }; pack.g.push(g); }
    return g;
  }).filter(Boolean);
};
const list = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);
const who = (gs) => (gs.length === pack.g.length && gs.length > 1 ? 'every group' : gs[0]?.n === 'Everyone' ? 'your pack' : list(gs.map((g) => g.n)));
// Other versions of made questions. Some kinds have only a few, so compare the words: the button must always change something, and a set must not repeat itself.
const wordsOf = (p) => p.in.q + (p.in.code || '') + (p.in.opts || '');
function others(kinds, avoid = pack.g.flatMap((g) => g.p.map(([x]) => x))) {
  const seen = new Set(avoid.filter((x) => BY[x] && BY[x].made).map((x) => wordsOf(BY[x])));
  return kinds.map((k) => { for (let i = 0; i < 150; i++) { const id = FRESH.id(k), w = wordsOf(FRESH.make(id)); if (!seen.has(w)) { seen.add(w); return id; } } return ''; }).filter((id) => id && has(id));
}
const swapFor = (id) => others([BY[id].made])[0] || others([BY[id].made], [id])[0];
function doStep(a, res) {
  const say1 = (t) => { if (t) res.msgs.push(t); };
  if (a.need) { res.topics = true; return say1('Which topic should it be about?'); }
  if (['make', 'lesson', 'find'].includes(a.do) && !C.ask.topics.includes(a.aim)) return say1(`This page is about ${C.ask.ready}. For ${TOPIC[a.aim]}, use the G3 page.`);
  if (a.do === 'look') { find = { q: a.text.replace(/^(give me|show me|find|search for|i need|i want|add|make) /, ''), kind: '', lv: '', time: '', paper: false }; const n = results().length; if (!n) find.q = ''; res.side = 'find'; res.redraw = true; return say1(n ? `I was not sure what to do, so I searched for “${find.q}”. The list below has ${count(n, 'piece')}.` : 'I did not understand that. Try one of the examples below.'); }
  if (a.do === 'clear') { pack = blank(); cur = 0; return say1('The pack is empty now.'); }
  if (a.do === 'title') { pack.t = a.text.slice(0, MAX.title); return say1(`The title is now “${pack.t}”.`); }
  if (a.do === 'links' || a.do === 'student' || a.do === 'paper') { if (!pack.g.some((g) => g.p.length)) return say1('The pack is empty, so there is nothing to share yet.'); if (a.do === 'paper') answers = a.answers; res.then = a.do; return a.do === 'links' ? say1('The links are ready, under Share.') : null; }
  if (a.do === 'lesson') {
    const names = a.g.length && a.g[0] !== '*' ? a.g : a.many > 1 ? ['Kopi', 'Teh', 'Milo', 'Bandung'].slice(0, a.many) : ['Everyone'], had = pack.g.some((g) => g.p.length);
    const lv = names.length === 1 ? [1] : [0, 1, 2, 1], g = names.slice(0, MAX.groups).map((n, i) => ({ n, i: '', k: 0, o: 0, p: lessonFor(a.aim, lv[i], a.min, a.sub) }));
    if (!g.some((x) => x.p.length)) return say1(`Nothing on ${topicName(a)} fits into ${a.min} minutes. Try a longer time.`);
    const t = topicName(a); pack = { t: t[0].toUpperCase() + t.slice(1), f: '', g }; cur = 0;
    g.forEach((x) => x.p.forEach(([id]) => BY[id].made && res.ids.push(id)));
    return say1(`Here is a lesson on ${t}${g.length > 1 ? ` for ${list(g.map((x) => x.n))}, from gentler to harder` : ''}: ${list(g.map((x) => (g.length > 1 ? `${x.n} ` : '') + about(mins(x))))}.${had ? ' It took the place of your last pack. Undo brings that back.' : ''}${g.some((x) => mins(x) < a.min - 8) ? ' That is shorter than you asked for, because there is not enough on this topic yet.' : ''}`);
  }
  const gs = named(a.g);
  if (!gs.length) return say1(`A pack can have up to ${MAX.groups} groups.`);
  if (a.guess && gs[0].p.length) { const t = topTopic(gs[0]); if (t !== a.aim) a.sub = []; a.aim = t; } else if (a.guess && ['make', 'lesson', 'find'].includes(a.do)) say1(`No topic was named, so this is about ${TOPIC[a.aim]}.`); // no topic was named, so go by what the group already has
  if (a.g.length && a.g[0] !== '*') cur = pack.g.indexOf(gs[0]);
  if (a.do === 'group') { let g = gs[0]; if (!a.g.length) { const n = a.name || ['Kopi', 'Teh', 'Milo', 'Bandung'].find((x) => !pack.g.some((y) => y.n === x)); g = named([n])[0]; } if (!g) return say1(`A pack can have up to ${MAX.groups} groups.`); cur = pack.g.indexOf(g); return say1(`The group ${g.n} is ready.`); }
  if (a.do === 'ungroup') { if (pack.g.length < 2) return say1('There is only one group.'); pack.g = pack.g.filter((g) => !gs.includes(g)); if (!pack.g.length) pack = blank(); cur = 0; return say1(`Removed the group ${list(gs.map((g) => g.n))}.`); }
  if (a.do === 'say') { (a.g.length ? gs : pack.g).forEach((g) => { g.i = a.text.slice(0, MAX.say); }); return say1(`The instruction for ${who(a.g.length ? gs : pack.g)} is now: “${a.text}”`); }
  if (a.do === 'help') { const back0 = cur; let n = 0; gs.forEach((g) => { if (!g.p.length && ![1, 2].includes(a.k)) return; cur = pack.g.indexOf(g); HELP[a.k][1](); n++; }); cur = a.g.length ? cur : back0; return say1(n ? `Changed ${who(gs)} for a student who ${HELP[a.k][0]}.` : `${who(gs)[0].toUpperCase() + who(gs).slice(1)} has no pieces to change yet.`); }
  const nth = (g) => (a.at === -1 ? g.p.length - 1 : a.at - 1);
  if (a.do === 'remove') { let n = 0; gs.forEach((g) => { if (a.at === 'all') { n += g.p.length; g.p = []; } else if (g.p[nth(g)]) { g.p.splice(nth(g), 1); n++; } }); return say1(n ? `Removed ${count(n, 'piece')} from ${who(gs)}.` : 'There is no piece with that number.'); }
  const push = (ids) => { let left = 0; gs.forEach((g) => ids.forEach((id) => { if (g.p.length < MAX.pieces) g.p.push([id, '']); else left++; })); const got = ids.filter(inPack); if (left) say1(got.length ? `A group can hold ${MAX.pieces} pieces, so some were left out.` : `${who(gs)[0].toUpperCase() + who(gs).slice(1)} already has ${MAX.pieces} pieces. Remove some first.`); return got; };
  if (a.do === 'again') {
    const g = gs[0], at = a.at === -1 && !g.p.some(([x]) => BY[x].made) ? nth(g) : a.at === -1 ? g.p.findLastIndex(([x]) => BY[x].made) : nth(g), old = g.p[at] && BY[g.p[at][0]];
    if (!old) return say1('There is no question with that number.');
    if (old.made && a.swap) { const id = swapFor(old.id); g.p[at] = [id, g.p[at][1]]; res.ids.push(id); return say1(`Question ${at + 1} is now a different version.`); }
    const ids = old.made ? others(Array(Math.min(a.n, MAX.pieces)).fill(old.made)) : newOnes({ aim: topicOf(old), n: Math.min(a.n, MAX.pieces) }), got = push(ids); res.ids.push(...got);
    return say1(old.made && !ids.length ? 'Your pack already has every version of this question.' : ids.length && !got.length ? '' : got.length ? (old.made ? `Added ${count(got.length, 'more version')} of question ${at + 1} to ${who(gs)}.${ids.length < Math.min(a.n, MAX.pieces) ? ' There are no more versions of this question.' : ''}` : `That piece has fixed words, so I added ${count(got.length, 'new question')} on ${TOPIC[topicOf(old)]} to ${who(gs)}.`) : `I can't make new questions on ${TOPIC[topicOf(old)]} yet.`);
  }
  if (a.do === 'find') {
    const had = gs.flatMap((g) => g.p.map(([x]) => x)), want = a.kind === 'play' ? ['try', 'paper'] : [a.kind], id = ready(a.aim, want, had, a.sub)[0];
    if (!id) return say1(`There is no ${a.kind === 'play' ? 'activity' : { paper: 'activity on paper', notes: 'set of notes', story: 'story', code: 'coding task' }[a.kind]} about ${topicName(a)} ${had.length ? 'that is not in the pack already' : 'yet'}.`);
    if (!push([id]).length) return null; return say1(`Added “${BY[id].title}” to ${who(gs)}.`);
  }
  if (a.do === 'make') {
    const n = Math.min(a.n, MAX.pieces); let ids = newOnes({ ...a, n }, res.msgs);
    if (ids.length) { const got = push(ids); res.ids.push(...got); return say1(got.length ? `Added ${count(got.length, 'new question')} on ${topicName(a)} to ${who(gs)}.` : ''); }
    ids = ready(a.aim, ['question'], gs.flatMap((g) => g.p.map(([x]) => x)), a.sub).slice(0, n);
    return say1(ids.length ? `I can't make new questions on ${topicName(a)} yet, so I added ${count(push(ids).length, 'ready question')} from the sites to ${who(gs)}.` : `I can't make new questions on ${topicName(a)} yet. Try the search below for activities on it.`);
  }
}
function runAsk(text) {
  text = text.trim().slice(0, 300); if (!text) return;
  const g = pack.g[cur], steps = ASK.understand(text, { groups: pack.g.map((x) => x.n), aim: topTopic(g), h2: C.lv > 5 });
  if (steps[0]?.do === 'undo') { undoLast(); asked = { text, msgs: ['Undone.'], ids: [], topics: false }; return drawAsk(); }
  const res = { msgs: [], ids: [], topics: false }, was = JSON.stringify([pack, cur]);
  keep(); steps.forEach((a) => { if (a.do !== 'undo') doStep(a, res); });
  if (JSON.stringify([pack, cur]) === was) undo.pop();
  swapAt = -1; save(); asked = { text, msgs: res.msgs, ids: res.ids, topics: res.topics };
  if (res.redraw) { side = res.side; draw(); } else { drawPack(); drawHits(); if (res.ids.length || res.msgs.length) setTab('pack'); drawAsk(); }
  say(res.msgs.join(' '));
  if (res.then === 'links') makeLinks();
  else if (res.then) { view = res.then === 'paper' ? 'print' : 'study'; if (view === 'study') study = { pack: clone(pack), missing: 0, from: 'teacher', g: cur, at: 0, done: {} }; draw(); scrollTo(0, 0); }
}
const answerTo = (p) => (p.in.type === 'quick' ? [para(`**${p.in.opts[0]}**`), h('p', {}, p.in.why)] : [h('ul', {}, ...p.in.s.map((s) => h('li', {}, s)))]);
function drawAsk() {
  const ids = asked.ids.filter(inPack), cards = ids.slice(0, 6).map((id) => { const p = BY[id], g = pack.g.find((x) => x.p.some(([y]) => y === id));
    return h('div', { class: 'qcard' }, h('h3', {}, p.title), h('p', { class: 'meta' }, `${pack.g.length > 1 ? g.n + ' · ' : ''}${p.min} min · ${['', 'Gentler', 'Middle', 'Harder'][FRESH.kinds[p.made].hard]}`), para(p.in.q), p.in.code ? h('pre', { tabindex: '0' }, h('code', {}, p.in.code)) : '', p.in.type === 'quick' ? h('ol', { type: 'A' }, ...order(p.id, 4).map((k) => h('li', {}, p.in.opts[k]))) : '',
      h('details', { class: 'look' }, h('summary', {}, 'Answer'), h('div', {}, ...answerTo(p))),
      h('p', { class: 'row' }, btn('Another version', () => { const nid = swapFor(id); asked.ids = asked.ids.map((x) => (x === id ? nid : x)); change(() => pack.g.forEach((x) => { x.p = x.p.map((y) => (y[0] === id ? [nid, y[1]] : y)); }), 'Another version'); drawAsk(); }, 'chip', { 'aria-label': 'Another version: ' + p.title }), btn('Remove', () => { change(() => pack.g.forEach((x) => { x.p = x.p.filter(([y]) => y !== id); }), 'Removed'); drawAsk(); }, 'link', { 'aria-label': 'Remove: ' + p.title }))); });
  askOut.replaceChildren(...(asked.msgs.length ? [h('div', { class: 'fb ' + (asked.topics ? 'hmm' : 'good') }, ...asked.msgs.map((t) => h('p', { style: 'margin:2px 0' }, t)), asked.topics ? h('div', { class: 'row' }, ...['search', 'best', 'total', 'pick', 'split'].map((a) => btn(TOPIC[a][0].toUpperCase() + TOPIC[a].slice(1), () => { const t = `${asked.text.replace(/[.?!\s]+$/, '')} on ${{ best: 'smallest and largest', pick: 'extraction', split: 'splitting strings', total: 'average', search: 'linear search' }[a]}`; askEl.value = t; runAsk(t); }))) : '')] : []), cards.length ? h('div', { class: 'qcards' }, ...cards) : '', ids.length > 6 ? h('p', { class: 'small' }, `${ids.length - 6} more are in your pack.`) : '');
}
// The microphone. The browser turns the sound into words. This page gets only the words.
const Ear = window.SpeechRecognition || window.webkitSpeechRecognition;
let ear = null; // Do not call Ear.available(): it makes some builds of Chromium crash the page (seen 30 December 2026).
const TYPE = 'You can type the request, or use your keyboard’s own voice typing: the microphone key on a phone, or Windows key + H on Windows.';
function listen(b, note, lang = 'en-SG') {
  if (ear) return ear.stop();
  const r = new Ear(); let heard = null, wrong = '', again = false; ear = r;
  r.lang = lang; r.interimResults = true; r.maxAlternatives = 3;
  const idle = () => { b.classList.remove('on'); b.lastChild.textContent = 'Speak'; b.setAttribute('aria-pressed', 'false'); };
  r.onresult = (e) => { const all = [...e.results]; askEl.value = all.map((x) => x[0].transcript).join('').trim(); if (all.at(-1).isFinal) heard = all.length === 1 ? [...all[0]].map((x) => x.transcript) : [askEl.value]; };
  r.onerror = (e) => {
    if (e.error === 'language-not-supported' && lang === 'en-SG') { again = true; return; }
    wrong = { 'not-allowed': 'The browser did not allow the microphone. Allow it from the icon beside the address, then try again.', 'service-not-allowed': `This browser can't turn speech into words here. ${TYPE}`, 'language-not-supported': `This browser can't turn speech into words here. ${TYPE}`, network: `This browser could not reach its speech service. ${TYPE}`, 'no-speech': 'I did not hear anything. Press Speak, and talk after the button turns red.', 'audio-capture': 'No microphone was found.', aborted: '' }[e.error] ?? `The microphone stopped. ${TYPE}`;
  };
  r.onend = () => { ear = null; idle(); if (again) return listen(b, note, 'en-US'); note.textContent = wrong; note.hidden = !wrong; if (heard) { const st = { groups: pack.g.map((x) => x.n), aim: '', h2: C.lv > 5 }, best = heard.find((t) => !ASK.understand(t, st).some((a) => a.do === 'look')) || heard[0]; askEl.value = best; runAsk(best); } };
  b.classList.add('on'); b.lastChild.textContent = 'Listening. Press to stop'; b.setAttribute('aria-pressed', 'true'); note.hidden = true;
  try { r.start(); } catch { ear = null; idle(); note.textContent = `The microphone did not start. ${TYPE}`; note.hidden = false; }
}
function askBar() {
  askOut = h('div', { class: 'askout' });
  const note = h('p', { class: 'note', role: 'alert', hidden: true }), go = () => runAsk(askEl.value);
  askEl = h('input', { id: 'f-ask', maxlength: 300, value: asked.text, autocomplete: 'off', placeholder: C.ask.tries[0], onkeydown: (e) => { if (e.key === 'Enter' && !e.isComposing) go(); } });
  const dot = h('span', { class: 'dot', 'aria-hidden': 'true' }), mic = h('button', { type: 'button', class: 'chip mic', 'aria-pressed': 'false', onclick: () => listen(mic, note) }, dot, h('span', {}, 'Speak'));
  const box = h('section', { class: 'ask', 'aria-label': 'Ask for what you need' }, h('label', { for: 'f-ask' }, 'Ask for what you need'), h('div', { class: 'askrow' }, askEl, Ear ? mic : '', btn('Do it', go, 'go')), note,
    h('details', { class: 'look' }, h('summary', {}, 'What can I ask for?'), h('div', {}, h('div', { class: 'row' }, ...C.ask.tries.map((t) => btn(t, () => { askEl.value = t; runAsk(t); }))), h('p', { class: 'small' }, `New questions are ready for ${C.ask.ready}. This page follows set rules, so it understands requests like these, not every sentence.`))),
    h('p', { class: 'small' }, Ear ? `${'When you press Speak, your browser turns the sound into words. It may send the sound to its maker, such as Google or Apple.'} This page gets only the words, and sends them nowhere. Do not say a student’s name.` : `This browser can't listen from a web page. ${TYPE}`), askOut);
  drawAsk(); return box;
}

/* ---------- Student ---------- */
function drawStudy() {
  const S = study, g = S.pack.g[S.g], total = g.p.length, done = () => Object.values(S.done).filter(Boolean).length;
  const bar = h('i'), count = h('p', { class: 'small', role: 'status' });
  const paint = () => { bar.style.width = (total ? 100 * done() / total : 0) + '%'; count.textContent = done() === total && total ? 'You have done every piece.' : `${done()} of ${total} done`; };
  const step = ([id, note], i) => { const p = BY[id]; return h('section', { class: 'step' }, h('h2', {}, `${i + 1}. ${p.title.replace(/^Code it: (.)/, (_, c) => c.toUpperCase())}`), h('p', { class: 'meta' }, `${KINDS[p.kind]}, ${about(p.min)}`), note ? h('p', { class: 'say' }, note) : '', show(p, true), h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!S.done[id], onchange: (e) => { S.done[id] = e.target.checked; paint(); } }), 'I have done this')); };
  const last = S.pack.f ? h('section', { class: 'step' }, h('h2', {}, 'Before you go'), h('p', { class: 'say' }, S.pack.f), h('label', { for: 'a-final' }, 'Your answer ', h('small', {}, 'It stays on this page and is not sent.')), h('textarea', { id: 'a-final', rows: 3, value: S.final || '', oninput: (e) => { S.final = e.target.value; } })) : '';
  const n = total + (last ? 1 : 0);
  const body = g.o && n > 1 ? h('div', {}, S.at < total ? step(g.p[S.at], S.at) : last, h('p', { class: 'row' }, S.at ? btn('Back', () => { S.at--; draw(); }) : '', S.at < n - 1 ? btn('Next piece', () => { S.at++; draw(); }, 'go') : '', h('span', { class: 'small' }, `${S.at + 1} of ${n}`))) : h('div', {}, ...g.p.map(step), last);
  main.replaceChildren(
    h('div', { class: 'back' }, S.from === 'teacher' ? [h('b', {}, 'You are seeing what a student sees.'), btn('Back to your pack', () => { view = 'make'; side = 'pack'; draw(); }), ...(S.pack.g.length > 1 ? S.pack.g.map((x, i) => btn(x.n, () => { S.g = i; S.at = 0; S.done = {}; draw(); }, 'chip', { 'aria-pressed': String(i === S.g) })) : [])] : [h('span', {}, 'Written by the person who shared this pack.'), btn('Make your own pack', () => { view = 'make'; draw(); })]),
    h('div', { class: 'wrap study' }, h('div', { class: 'hero' }, h('div', {}, h('h1', {}, S.pack.t || 'Your pack'), h('p', { style: 'margin:10px 0 0' }, `${total} piece${total === 1 ? '' : 's'}, ${about(mins(g))}`)), h('img', { src: C.img, alt: C.alt })),
      S.missing ? h('p', { class: 'note' }, 'One or more pieces in this pack could not be found and are left out.') : '',
      g.i ? h('p', { class: 'say' }, g.i) : '',
      g.k ? h('section', { class: 'step' }, h('h2', { style: 'margin-bottom:10px' }, 'Key words'), ...C.terms.map(([a, b]) => h('p', {}, h('b', {}, a + '. '), b))) : '',
      h('div', { class: 'bar' }, bar), count, body));
  paint();
}

/* ---------- Paper ---------- */
function paperHTML() {
  const li = (l) => `<ol>${l.map((s) => `<li>${rich(s)}</li>`).join('')}</ol>`, lines = (n) => '<div class="lines"></div>'.repeat(n);
  const one = ([id, note], i) => {
    const p = BY[id], d = p.in; let o = `<h2>${i + 1}. ${d?.type === 'quick' && !d.q ? 'Choose one' : esc(p.title)}</h2>` + (note ? `<p><b>${esc(note)}</b></p>` : '');
    if (!d) o += `<p>${esc(p.does)}</p><p>Open: ${esc(p.url)}</p>`;
    else if (d.type === 'notes') o += d.b.map((b) => (typeof b === 'string' ? `<p>${rich(b)}</p>` : b.code ? `<pre>${esc(b.code)}</pre>` : b.key ? `<p><b>Remember:</b> ${rich(b.key)}</p>` : b.table ? `<table>${b.table.map((r, i) => `<tr>${r.map((x) => (i ? `<td>${esc(x)}</td>` : `<th>${esc(x)}</th>`)).join('')}</tr>`).join('')}</table>` : b.ul ? `<ul>${b.ul.map((x) => `<li>${rich(x)}</li>`).join('')}</ul>` : `<p><b>Example.</b> ${rich(b.ex.q)}</p>${li(b.ex.steps)}<p><b>Answer:</b> ${rich(b.ex.a)}</p>`)).join('');
    else if (d.type === 'scan') o += '<p>Six swimmers finish in 31.2, 29.8, 30.5, 29.1, 33.0 and 30.9 seconds. The program starts with best = 31.2 and looks at one time after another. Write the value of best after each time.</p>' + lines(3);
    else if (d.type === 'quick') o += `<p>${rich(d.q || p.title)}</p>${d.code ? `<pre>${esc(d.code)}</pre>` : ''}<ol type="A">${order(p.id, 4).map((k) => `<li>${esc(d.opts[k])}</li>`).join('')}</ol>`;
    else if (d.type === 'exam') o += `<p>${rich(d.q)} [${d.s.length}]</p>` + (d.code ? `<pre>${esc(d.code)}</pre>` : '') + lines(d.s.length * 2);
    else o += (d.code ? `<pre>${esc(d.code)}</pre>` : '') + li(d.steps) + `<p><b>Talk about it:</b> ${rich(d.ask)}</p>`;
    return o;
  };
  const ans = ([id], i) => { const p = BY[id], d = p.in; const a = !d ? '' : d.type === 'scan' ? '29.8, 29.8, 29.1, 29.1, 29.1' : d.type === 'quick' ? `${AB[order(p.id, 4).indexOf(0)]}. ${d.opts[0]}` : d.type === 'exam' ? d.s.join(' ') : d.type === 'paper' ? d.a : ''; return a ? `<p><b>${i + 1}.</b> ${rich(a)}</p>` : ''; };
  return pack.g.filter((g) => g.p.length).map((g) => `<div class="grp"><h1>${esc(pack.t || 'Lesson pack')}</h1><p>${pack.g.length > 1 ? esc(g.n) + '. ' : ''}Name: ______________________</p>${g.i ? `<p><b>${esc(g.i)}</b></p>` : ''}${g.k ? `<h2>Key words</h2>${C.terms.map(([a, b]) => `<p><b>${esc(a)}.</b> ${esc(b)}</p>`).join('')}` : ''}${g.p.map(one).join('')}${pack.f ? `<h2>Before you go</h2><p>${esc(pack.f)}</p>${lines(3)}` : ''}${answers ? `<h2 class="ans">Answers for the teacher</h2>${g.p.map(ans).join('')}` : ''}<p><small>From computing.sg. Free to share and adapt for non-commercial use, with credit, under CC BY-NC-SA 4.0.</small></p></div>`).join('');
}
function drawPrint() {
  const sheet = h('div', { class: 'sheet' }); sheet.innerHTML = paperHTML();
  const msg = h('p', { class: 'small', role: 'status' }, 'Each group begins on a new page.');
  main.replaceChildren(h('div', { class: 'back' }, h('b', {}, 'Paper version'), btn('Back to your pack', () => { view = 'make'; side = 'pack'; draw(); })),
    h('div', { class: 'wrap study' }, h('div', { class: 'row' }, btn('Print', () => window.print(), 'go'), h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: answers, onchange: (e) => { answers = e.target.checked; draw(); } }), 'Add the answers, for the teacher')), msg, sheet));
}

/* ---------- Start ---------- */
const draw = () => ({ make: drawMake, study: drawStudy, print: drawPrint })[view]();
async function start(was) {
  try { const d = JSON.parse(localStorage.getItem(C.draft)); if (d) pack = check(slim(d)).pack; } catch { /* no draft */ }
  if (was?.pack) ({ pack, cur, view, side, find, study } = was);
  if (was?.pack || !(await openHash(location.hash))) {
    draw();
    if (!was?.pack && /^#[st]1-/.test(location.hash)) main.prepend(h('p', { class: 'note', role: 'alert', style: 'margin:14px' }, 'This pack link is not complete, so it could not be opened. Ask for the link again.'));
  }
}
if (!window.DecompressionStream) $('live').insertAdjacentElement('beforebegin', h('p', { class: 'note', role: 'alert', style: 'margin:14px' }, 'This browser is too old to open or make pack links. Please update it, or use another one.'));
addEventListener('hashchange', () => openHash(location.hash));
start();
}
