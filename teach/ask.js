// Turns what a teacher says or types into steps for the pack maker. It is a set of rules that runs in this page: no AI service is called.
// understand(text, state) returns a list of steps, such as { do: 'make', n: 3, aim: 'search' }. app.js carries them out.
// state: { groups: ['Kopi', 'Teh'], aim: 'search' or '', h2: true on the H2 page }. sub names the sorts, such as ['merge']. A step with need: 'aim' is waiting for a topic.
const ASK = (() => {
  const NUM = { a: 1, an: 1, one: 1, another: 1, two: 2, couple: 2, pair: 2, three: 3, few: 3, some: 3, several: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40 };
  const num = (w) => (/^\d+$/.test(w) ? +w : NUM[w]);
  const AIM = [['binary', /\b(binary|halving)\b/], ['search', /\b(linear|linea|lineal|sequential|search|searches|searching|find (?:an?|one|the) (?:item|name|number))\b/], ['best', /\b(min|max|minimum|maximum|largest|smallest|biggest|highest|lowest|fastest|slowest)\b/], ['split', /\b(split|splitting|strings?|commas?)\b/], ['pick', /\b(extract|extraction|extracting|filter|filtering|conditions?)\b/], ['total', /\b(totals?|average|averages|averaging|sum|sums|accumulators?|counting|counters?|mean|adding up)\b/], ['sort', /\b(sort|sorts|sorting|bubble|merge|merging|insertion|quicksort|partitions?|partitioning|pivots?)\b/], ['design', /\b(design|designing|decomposition|decompose|modular)\b/]];
  const GROW = /\b(big[- ]?o|orders? of growth|complexity|efficiency|efficient|growth)\b/;
  const SUBS = [['bubble', /\bbubble\b/], ['insertion', /\binsertion\b/], ['merge', /\b(merge|merging)\b/], ['quicksort', /\b(quicksort|partitions?|partitioning|pivots?)\b/]];
  const NOUN = '(?:questions?|variations?|variants?|versions?|mcqs?|quiz(?:zes)?|problems?|exercises?)';
  const THING = /\b(card games?|cards?|games?|activity|activities|unplugged|notes?|worked examples?|stor(?:y|ies)|comics?|coding tasks?|coding|labs?|on paper|without (?:a |any )?(?:screens?|computers?|devices?))\b/;
  const VERB = '(?:give|make|create|generate|write|add|put|include|insert|build|plan|prepare|tell|ask|remind|remove|delete|show|see|print|preview|open|undo|clear|get|set|name|call|change|share|start|i need|i want|let)';
  // What a browser often hears instead of a group's name.
  const HEARD = { kopi: 'kopi|copy|coffee|kopee|copi', teh: 'teh|tay|tea|the group teh', milo: 'milo|mylo|my low|mailo' };
  const FREE = ['kopi', 'teh', 'milo', 'bandung', 'kosong'];
  const word = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const tidy = (s) => { const t = s.trim().replace(/[.\s]+$/, ''); return t ? t[0].toUpperCase() + t.slice(1) + (/[?!]$/.test(t) ? '' : '.') : ''; };

  function groupsIn(s, names) { // names of groups in the words, known ones first, and Kopi, Teh and so on even if they are not there yet
    if (/\b(every ?one|every group|all (?:the )?groups|each group|all of them|whole class)\b/.test(s)) return ['*'];
    const all = [...new Set([...names.filter((n) => n !== 'Everyone'), ...FREE.filter((f) => !names.some((n) => n.toLowerCase() === f)).map((f) => f[0].toUpperCase() + f.slice(1))])];
    return all.map((n) => { const m = new RegExp(`\\b(?:${HEARD[n.toLowerCase()] || word(n.toLowerCase())})\\b`).exec(s); return m && [m.index, n]; }).filter(Boolean).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  }
  // On the H2 page, Big-O is a topic, and "searching" means binary search unless the words say linear.
  const aimIn = (s, h2) => { if (h2 && GROW.test(s)) return 'grow'; const a = AIM.find(([, r]) => r.test(s))?.[0] || ''; return h2 && a === 'search' && !/\b(linear|linea|lineal|sequential)\b/.test(s) ? 'binary' : a; };
  const formIn = (s) => (/\b(multiple[- ]choice|mcqs?|quick checks?|quick questions?|quiz(?:zes)?|four choices)\b/.test(s) ? 'quick' : /\b(trace|tracing|trace tables?|dry run)\b/.test(s) ? 'trace' : /\b(find the (?:error|mistake|bug)s?|errors?|bugs?|debug(?:ging)?|mistakes?)\b/.test(s) ? 'bug' : /\b(write (?:a |the )?(?:programs?|code)|programming|coding) ?(?:questions?)?\b/.test(s) ? 'write' : /\b(structured|written|exam(?:ination)?|long(?:er)?|open[- ]ended)\b/.test(s) ? 'exam' : '');
  const hardIn = (s) => (/\b(easy|easier|simple|simpler|basic|gentle|gentler)\b/.test(s) ? 1 : /\b(hard|harder|difficult|challenging|challenge|tough|tougher|stretch)\b/.test(s) ? 3 : 0);
  const N = `\\d+|${Object.keys(NUM).join('|')}`, SHORT = '(?:(?:easy|easier|simple|simpler|hard|harder|difficult|tough|challenging|other|more)(?: ones?)?|ones?|on|about)\\b'; // "and 2 hard ones", "and 2 on average"
  const countIn = (s) => { // the largest, so that "a worksheet with 5 questions" is 5
    const all = [...s.matchAll(new RegExp(`\\b(${N})\\b(?! ?-?min)(?=(?: of)?(?: (?!for\\b|to\\b)[\\w-]+){0,7}? ${NOUN}\\b)`, 'g')), ...s.matchAll(/\b(\d+|two|three|four|five|six|seven|eight|nine|ten) more\b/g), ...s.matchAll(new RegExp(`(?:^|give me |make |add |create )(${N}) ${SHORT}`, 'g'))];
    return Math.max(0, ...all.map((m) => num(m[1])));
  };

  function clean(text) {
    return ` ${text.toLowerCase()} `.replace(/[“”"]/g, '').replace(/[’]/g, "'").replace(/\bmulti choice\b/g, 'multiple choice').replace(/\bm ?c ?qs?\b/g, 'mcq').replace(/\b(?:by ?nary|bindery|binaries)\b/g, 'binary').replace(/\bmerch\b/g, 'merge').replace(/\b(bubble|merge|insertion|quick) (?:short|sought|sword|salt|thought)\b/g, '$1 sort').replace(/\bquick sort\b/g, 'quicksort').replace(/\bbig (?:oh|owe|0|zero)\b/g, 'big o')
      .replace(new RegExp(`\\b(?:free|tree)\\b(?= (?:[\\w-]+ ){0,4}${NOUN})`, 'g'), 'three').replace(new RegExp(`\\b(give me|make|add|create|generate) (?:to|too)\\b(?= (?:[\\w-]+ ){0,4}${NOUN})`, 'g'), '$1 two').replace(new RegExp(`\\b(give me|make|add|create|generate) for\\b(?= (?:[\\w-]+ ){0,4}${NOUN})`, 'g'), '$1 four')
      .replace(/\b(please|can you|could you|would you|hey|ok|okay|um+|uh+|er+|lah|leh)\b,?/g, ' ').replace(/\s+/g, ' ').trim();
  }
  // One request may hold several: "three questions for Teh and a card game for Kopi, then make the links".
  function parts(s) {
    const lead = new RegExp(`^(?:${VERB}\\b|(?:\\d+|${Object.keys(NUM).join('|')})\\b.*(?:${NOUN}|${THING.source})|(?:${N}) ${SHORT})`);
    const out = [];
    for (const big of s.split(/\s*(?:[;!]|\.(?=\s|$)|\bthen\b|\bafter that\b)\s*/).filter(Boolean)) {
      let rest = big, from = 0;
      if (/^(?:and )?(tell|ask|remind) /.test(big)) { out.push(big.replace(/^and /, '')); continue; } // the words after "tell" are the teacher's own
      for (const m of [...big.matchAll(/,? \b(?:and|also|plus)\b |, /g)]) { const next = big.slice(m.index + m[0].length); if (lead.test(next)) { out.push(big.slice(from, m.index)); from = m.index + m[0].length; rest = next; if (/^(tell|ask|remind) /.test(next)) break; } }
      out.push(rest);
    }
    return out.map((x) => x.replace(/^(?:and|also|,)\s+/, '').replace(/[,?]+$/, '').trim()).filter(Boolean);
  }

  function one(s, state) {
    const g = groupsIn(s, state.groups), aim = aimIn(s, state.h2), sub = aim === 'sort' ? SUBS.filter(([, r]) => r.test(s)).map((x) => x[0]) : [], n = countIn(s), hard = hardIn(s), form = formIn(s), noun = new RegExp(`\\b${NOUN}\\b`).test(s), at = /\b(?:question|number|piece|item) (\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve)\b/.exec(s);
    const step = (d, more) => ({ do: d, g, ...more });
    let m;
    if (/^(undo|go back|take that back|cancel that|oops)\b/.test(s)) return step('undo');
    if (/\b(clear|empty) (?:the |my )?(pack|everything|all)\b|^(clear|start again|start over|reset)$/.test(s)) return step('clear');
    if ((m = /^(?:tell|ask|remind) (.+?) (?:group )?(to|that|not to|why|how|what|which|when) (.+)$/.exec(s)) && (groupsIn(m[1], state.groups).length || /^(them|the class|students|the students)$/.test(m[1]))) return { do: 'say', g: groupsIn(m[1], state.groups), text: tidy(m[2] === 'to' || m[2] === 'that' ? m[3] : m[2] === 'not to' ? 'do not ' + m[3] : `${m[2]} ${m[3]}?`.replace(/\?\?$/, '?')) };
    if ((m = /^(?:call (?:it|the pack|this|this pack)|(?:set |change )?(?:the )?title(?: is| to|:)?|name (?:it|the pack)) (.+)$/.exec(s))) return step('title', { text: tidy(m[1]).replace(/\.$/, '') });
    if (/\blinks?\b/.test(s) && !/\blinked\b/.test(s) || /^share\b/.test(s)) return step('links');
    if (/\b(remove|delete|take out)\b/.test(s)) { if (/\bgroup\b/.test(s) && g.length && g[0] !== '*') return step('ungroup'); return step('remove', { at: at ? num(at[1]) : /\bfirst\b/.test(s) ? 1 : /\b(all|everything)\b/.test(s) ? 'all' : -1 }); }
    if (/\b(as a student|what (?:a |the |my )?students? (?:will )?sees?|student view|preview)\b/.test(s)) return step('student');
    const paper = /\b(print|printable|paper version|worksheets?|hand ?outs?)\b/.test(s), answers = /\b(answers?|answer key|mark scheme)\b/.test(s);
    if (paper && !n && !aim) return step('paper', { answers });
    // A whole lesson
    const time = /\b(\d+|ten|fifteen|twenty|thirty|forty)[- ]?(?:min|mins|minutes?)\b/.exec(s), many = /\b(two|three|four|2|3|4) (?:[\w-]+ )?(?:groups|levels|versions for)\b/.exec(s);
    if (/\b(lesson|starter|lesson pack|homework|revision|pack)\b/.test(s) && !(noun && n) && (time || /\b(give|make|create|build|plan|prepare|need|want|generate|lesson)\b/.test(s))) return step('lesson', { aim, sub, min: time ? num(time[1]) : /\bstarter\b/.test(s) ? 10 : 20, many: many ? num(many[1]) : 0, need: aim ? '' : 'aim' });
    // Another version of a question that is already there
    const OTHER = /\b(?:another|a different|a new) version\b/;
    if ((/\b(?:new|different|other|change the) numbers\b/.test(s) && !n || OTHER.test(s)) && !aim || (at && /\b(variations?|versions?|like|again|similar)\b/.test(s)) || (!aim && /\b(another one|more like (?:that|this|it)|same (?:kind|type|question)|similar|more of (?:that|those|these)|\w+ more)\b/.test(s) && !THING.test(s))) return step('again', { n: countIn(s) && !at ? n : at ? (countIn(s.replace(at[0], 'questions')) || 1) : n || 1, at: at ? num(at[1]) : -1, swap: OTHER.test(s) || /\bnumbers\b/.test(s) && !n });
    // Make a version suit someone
    const help = [[/\b(new to (?:the idea|it|this)|struggl\w+|weak(?:er)?|needs? (?:more )?(?:help|support)|scaffold\w*|beginners?)\b/, 0], [/\b(key ?words?|long text|reads? slowly|reading|vocabulary)\b/, 1], [/\b(one (?:piece |question )?at a time|loses? focus|distracted|short attention)\b/, 2], [/\b(already secure|high(?:er)? ability|advanced|stronger|fast(?:er)? (?:students|learners|finishers))\b/, 3], [/\b(absent|missed|catch(?:ing)? up)\b/, 4], [/\b(no (?:device|computer|laptop|phone)s?|without (?:a )?(?:device|computer|laptop))\b/, 5]].find(([r]) => r.test(s));
    if (help && !noun) return step('help', { k: help[1] });
    if (hard && !n && !noun && !aim && /\b(make|change|for|version|it|this)\b/.test(s)) return step('help', { k: hard === 1 ? 0 : 3 });
    if (/\b(add|make|create|new) (?:a |an |another |new )*group\b/.test(s)) { const c = /\bgroup (?:called|named|for)? ?(.+)$/.exec(s); return step('group', { name: g[0] && g[0] !== '*' ? g[0] : c ? tidy(c[1]).replace(/\.$/, '').slice(0, 24) : '' }); }
    // A ready piece from the sites
    const thing = THING.exec(s);
    if (thing && !(noun && n)) { const t = thing[1]; return step('find', { aim, sub, kind: /card|unplugged|paper|without/.test(t) ? 'paper' : /note|example/.test(t) ? 'notes' : /stor|comic/.test(t) ? 'story' : /cod|lab/.test(t) ? 'code' : 'play', need: aim || state.aim ? '' : 'aim' }); }
    // New questions
    if (noun || n || (form && aim)) return step('make', { n: /\bquiz\b/.test(s) && n < 2 ? Math.min(8, Math.floor((time ? num(time[1]) : 10) / 2)) : n || (/\bquestion\b/.test(s) ? 1 : 3), aim, sub, form, hard, same: /\b(same (?:kind|type|question)|only (?:change )?the numbers)\b/.test(s), need: aim || state.aim ? '' : 'aim', paper, answers });
    if (aim && s.split(' ').length <= 4 && new RegExp(`^${VERB}\\b`).test(s)) return step('make', { n: 3, aim, sub, form, hard, need: '' });
    return step('look', { text: s, aim });
  }
  function understand(text, state) {
    const st = { groups: state.groups, aim: state.aim || '', h2: state.h2 }; const out = [];
    for (const p of parts(clean(text)).slice(0, 6)) { const a = one(p, st); if (a.aim) { st.aim = a.aim; st.sub = a.sub; st.told = true; } else if ('aim' in a && a.do !== 'look') { a.aim = st.aim; a.sub = st.sub; a.guess = !st.told; if (a.aim) a.need = ''; } if (!a.g.length && out.length && ['make', 'find'].includes(a.do) && ['make', 'find', 'lesson'].includes(out.at(-1).do)) a.g = out.at(-1).g; if (a.do === 'group') st.groups = [...st.groups, a.name]; out.push(a); if (a.paper) out.push({ do: 'paper', g: [], answers: a.answers }); }
    out.forEach((a, i) => { if (a.do === 'make' && (a.need || a.guess && state.h2)) { const b = out.slice(i + 1).find((x) => x.do === 'make' && x.aim && !x.guess); if (b) { a.aim = b.aim; a.sub = b.sub; a.need = ''; a.guess = false; } } });
    return out;
  }
  return { understand };
})();
if (typeof module !== 'undefined') module.exports = { ASK };
