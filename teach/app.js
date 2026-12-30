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
    const p = x[3].slice(0, MAX.pieces).filter((y) => Array.isArray(y)).map((y) => [String(y[0]), str(y[1], MAX.note)]).filter(([id]) => Object.hasOwn(BY, id) || (missing++, false));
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
const STOP = new Set('a an and the of in on to for i my with is it how do does teach want lesson about using use class students student'.split(' '));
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
    box.append(...(headed ? [] : [para(p.title)]), h('div', { class: 'opts' }, ...order(p.id, d.opts.length).map((k) => btn(d.opts[k], () => { fb.hidden = false; fb.className = 'fb ' + (k ? 'hmm' : 'good'); fb.textContent = k ? `Not yet. ${d.hints[k - 1]} Try again.` : `Yes. ${d.why}`; }))), fb);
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
  else if (d.type === 'quick') o.push(...order(p.id, d.opts.length).map((k, i) => `${AB[i]}. ${d.opts[k]}`));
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

let hitsEl, packEl, twoEl, mobEl;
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
const shareStale = () => { if (shareEl?.childElementCount) shareEl.replaceChildren(h('p', { class: 'note' }, 'You changed the pack. Make the links again.')); };
function drawPack() {
  const g = pack.g[cur], n = pack.g.reduce((s, x) => s + x.p.length, 0);
  shareEl = h('div', { 'aria-live': 'polite' });
  packEl.replaceChildren(
    h('div', { class: 'row', style: 'justify-content:space-between' }, h('h2', {}, 'Your pack'), h('div', { class: 'row', style: 'margin:0' }, btn('Undo', () => { const u = undo.pop(); if (u) { [pack, cur] = JSON.parse(u); save(); drawPack(); drawHits(); say('Undone'); } }, 'link', { disabled: !undo.length }), btn('Clear', () => change(() => { pack = blank(); cur = 0; }, 'Cleared. Undo brings it back.'), 'link'))),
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
        h('div', { class: 'row' }, btn('Swap', () => { swapAt = swapAt === i ? -1 : i; drawPack(); }, 'chip', { 'aria-expanded': String(swapAt === i) }), btn('↑', () => move(-1), 'chip sq', { disabled: !i, 'aria-label': 'Move up: ' + p.title }), btn('↓', () => move(1), 'chip sq', { disabled: i === g.p.length - 1, 'aria-label': 'Move down: ' + p.title }), btn('Remove', () => change(() => { g.p.splice(i, 1); swapAt = -1; }, 'Removed'), 'link', { 'aria-label': 'Remove: ' + p.title })),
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
  const tab = (s) => { side = s; twoEl.className = 'two at-' + s; [...mobEl.children].forEach((b, i) => b.setAttribute('aria-pressed', String((i ? 'pack' : 'find') === s))); };
  main.replaceChildren(h('div', { class: 'wrap' }, h('h1', {}, 'Make a lesson pack'), h('p', { style: 'margin:8px 0 0' }, 'Begin with a ready-made pack and change it, or build your own from the search.'),
    h('div', { class: 'starts' }, ...C.starts.map((s) => h('button', { type: 'button', onclick: () => { change(() => { pack = { t: s.t, f: s.f, g: s.g.map((g) => ({ k: 0, o: 0, ...clone(g) })) }; cur = 0; swapAt = -1; }, `${s.n} is ready to change`); tab('pack'); } }, h('b', {}, s.n), h('span', {}, s.d)))), mobEl, twoEl));
  drawPack(); drawHits(); tab(side);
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
    const p = BY[id], d = p.in; let o = `<h2>${i + 1}. ${d?.type === 'quick' ? 'Choose one' : esc(p.title)}</h2>` + (note ? `<p><b>${esc(note)}</b></p>` : '');
    if (!d) o += `<p>${esc(p.does)}</p><p>Open: ${esc(p.url)}</p>`;
    else if (d.type === 'notes') o += d.b.map((b) => (typeof b === 'string' ? `<p>${rich(b)}</p>` : b.code ? `<pre>${esc(b.code)}</pre>` : b.key ? `<p><b>Remember:</b> ${rich(b.key)}</p>` : b.table ? `<table>${b.table.map((r, i) => `<tr>${r.map((x) => (i ? `<td>${esc(x)}</td>` : `<th>${esc(x)}</th>`)).join('')}</tr>`).join('')}</table>` : b.ul ? `<ul>${b.ul.map((x) => `<li>${rich(x)}</li>`).join('')}</ul>` : `<p><b>Example.</b> ${rich(b.ex.q)}</p>${li(b.ex.steps)}<p><b>Answer:</b> ${rich(b.ex.a)}</p>`)).join('');
    else if (d.type === 'scan') o += '<p>Six swimmers finish in 31.2, 29.8, 30.5, 29.1, 33.0 and 30.9 seconds. The program starts with best = 31.2 and looks at one time after another. Write the value of best after each time.</p>' + lines(3);
    else if (d.type === 'quick') o += `<p>${rich(p.title)}</p><ol type="A">${order(p.id, 4).map((k) => `<li>${esc(d.opts[k])}</li>`).join('')}</ol>`;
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
