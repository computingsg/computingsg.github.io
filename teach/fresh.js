// Questions made from a number. The id n-<kind>-<number> always gives the same question, so a pack link needs only the id.
// Never change how a kind makes its questions once it is live: shared links would show other numbers. Add a new kind instead.
// Every answer is worked out here in JavaScript. check-fresh.py runs each printed Python program and compares.
// In a quick check the right choice comes first, and each wrong choice has its own reply. hard: 1 gentler, 2 middle, 3 harder.
const FRESH = (() => {
  const rng = (seed) => { let a = (seed * 2654435761) >>> 0; const f = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const R = { int: (a, b) => a + Math.floor(f() * (b - a + 1)), of: (l) => l[Math.floor(f() * l.length)], mix: (l) => { const s = [...l]; for (let i = s.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [s[i], s[j]] = [s[j], s[i]]; } return s; } };
    R.some = (l, n) => R.mix(l).slice(0, n); return R; };
  const py = (x) => (Array.isArray(x) ? `[${x.map(py).join(', ')}]` : typeof x === 'string' ? `"${x}"` : String(x));
  const bare = (l) => l.join(', ');
  // Lists to search: v is the variable, one and many name an item, at says where the list comes from.
  const LISTS = [
    { v: 'names', one: 'name', many: 'names', at: 'the players at a badminton club', pool: ['Aisha', 'Ben', 'Devi', 'Farid', 'Grace', 'Hui Min', 'Irfan', 'Jia Wei', 'Mei', 'Nadia', 'Omar', 'Priya', 'Ravi', 'Siti'] },
    { v: 'stations', one: 'station', many: 'stations', at: 'the stations that a student passed today', pool: ['Bedok', 'Bishan', 'Bugis', 'Clementi', 'Eunos', 'Jurong East', 'Kallang', 'Newton', 'Orchard', 'Pasir Ris', 'Redhill', 'Tampines', 'Woodlands', 'Yishun'] },
    { v: 'buses', one: 'bus number', many: 'bus numbers', at: 'the buses on a bus stop screen', pool: [14, 16, 31, 36, 48, 65, 67, 72, 88, 97, 106, 147, 156, 170, 196] },
    { v: 'queue', one: 'queue number', many: 'queue numbers', at: 'the people waiting at a clinic', pool: [203, 207, 211, 214, 218, 220, 225, 229, 231, 236, 240, 244, 247, 252] },
    { v: 'dishes', one: 'dish', many: 'dishes', at: 'the orders at a hawker stall', pool: ['chicken rice', 'laksa', 'mee goreng', 'nasi lemak', 'popiah', 'prata', 'rojak', 'satay', 'thosai', 'wanton mee'] },
  ];
  // Numbers to compare or add.
  const NUMS = [
    { v: 'waits', x: 'w', one: 'waiting time', many: 'waiting times', at: 'waiting times for a bus, in minutes', lo: 2, hi: 24 },
    { v: 'heights', x: 'h', one: 'height', many: 'heights', at: 'heights of seedlings in a class garden, in centimetres', lo: 5, hi: 38 },
    { v: 'points', x: 'p', one: 'score', many: 'scores', at: 'points scored by a netball team in each match', lo: 11, hi: 48 },
    { v: 'calls', x: 'c', one: 'length', many: 'lengths', at: 'lengths of phone calls, in minutes', lo: 3, hi: 55 },
    { v: 'laps', x: 'n', one: 'number of laps', many: 'numbers of laps', at: 'laps that each swimmer completed in a charity swim', lo: 8, hi: 60 },
  ];
  const nums = (R, c, n) => { const s = new Set(); while (s.size < n) s.add(R.int(c.lo, c.hi)); return [...s]; };
  const clash = (l) => new Set(l.map(String)).size !== l.length;
  const again = (f) => (R) => { for (let i = 0; i < 400; i++) { const q = f(R); if (q) return q; } throw new Error('no question'); };
  const quick = (q, code, opts, why, hints) => (clash(opts) ? null : { type: 'quick', q, code, opts: opts.map(String), why, hints });
  const exam = (q, code, s) => ({ type: 'exam', q, code, s });
  const findCode = (c, list, t, stop = true) => `${c.v} = ${py(list)}\ntarget = ${py(t)}\nposition = -1\nfor i in range(len(${c.v})):\n    if ${c.v}[i] == target:\n        position = i\n${stop ? '        break\n' : ''}print(position)`;
  const bestCode = (c, list, up, start) => `${c.v} = ${py(list)}\nbest = ${start ?? c.v + '[0]'}\nfor ${c.x} in ${c.v}:\n    if ${c.x} ${up ? '>' : '<'} best:\n        best = ${c.x}\nprint(best)`;
  const splitCode = (text, last) => `text = "${text}"\nparts = []\nword = ""\nfor ch in text:\n    if ch == ",":\n        parts.append(word)\n        word = ""\n    else:\n        word = word + ch\n${last ? 'parts.append(word)\n' : ''}print(parts)`;
  const WORDS = [['red', 'blue', 'green', 'pink'], ['kaya', 'butter', 'egg', 'toast'], ['sun', 'rain', 'wind', 'haze'], ['bus', 'train', 'bike', 'walk'], ['piano', 'drums', 'violin', 'flute'], ['lion', 'otter', 'heron', 'gecko']];
  const KINDS_OF = {
    /* ----- Linear search ----- */
    'search-count': { aim: 'search', hard: 1, form: 'quick', name: 'Linear search: count the comparisons', make: again((R) => {
      const c = R.of(LISTS), n = R.int(6, 9), l = R.some(c.pool, n), k = R.int(2, n - 2);
      return quick(`A linear search looks for **${l[k]}** in this list of ${c.many}. It starts at the front. How many comparisons does it make?`, `${c.v} = ${py(l)}`, [k + 1, k, n, n - k], `${l[k]} is item ${k + 1} from the front, and the search stops there.`, [`${k} is the index of ${l[k]}. Index 0 is checked too, so there is one more.`, 'That is the worst case. This search stops when it finds the target.', 'That counts from the end of the list. The search starts at the front.']); }) },
    'search-worst': { aim: 'search', hard: 1, form: 'quick', name: 'Linear search: the worst case', make: again((R) => {
      const c = R.of(LISTS), n = 2 * R.int(12, 60), b = Math.floor(Math.log2(n)) + 1;
      return quick(`A list has ${n} ${c.many}. What is the greatest number of comparisons that a linear search makes?`, undefined, [n, n / 2, b, 1], 'In the worst case, every item is checked.', ['That is about the average. The question asks for the greatest number.', 'That is for a binary search, which needs a sorted list.', 'That is the best case, when the target is the first item.']); }) },
    'search-missing': { aim: 'search', hard: 1, form: 'quick', name: 'Linear search: not in the list', make: again((R) => {
      const c = R.of(LISTS), n = R.int(5, 9), all = R.some(c.pool, n + 1), t = all.pop();
      return quick(`A linear search looks for **${t}** in this list of ${c.many}. How many comparisons does it make before it can say that the target is not there?`, `${c.v} = ${py(all)}`, [n, 0, n - 1, n + 1], 'It has to compare the target with every item.', ['The program cannot know that before it looks.', 'The last item has to be checked too.', `There are only ${n} items to compare.`]); }) },
    'search-output': { aim: 'search', hard: 2, form: 'quick', name: 'Linear search: what is printed?', make: again((R) => {
      const c = R.of(LISTS), n = R.int(5, 7), l = R.some(c.pool, n), k = R.int(1, n - 1);
      return quick('What does this program print?', findCode(c, l, l[k]), [k, k + 1, -1, l[k]], `${l[k]} is at index ${k}, because the first index is 0.`, ['Indexes start at 0, not at 1.', 'That is printed only when the target is not in the list.', 'The program stores the index i, not the item.']); }) },
    'search-last': { aim: 'search', hard: 3, form: 'quick', name: 'Linear search: a missing break', make: again((R) => {
      const c = R.of(LISTS), n = R.int(6, 8), l = R.some(c.pool, n), a = R.int(0, n - 4), b = R.int(a + 2, n - 2); l[b] = l[a];
      return quick('This program has no `break`. What does it print?', findCode(c, l, l[a], false), [b, a, n - 1, -1], `The loop goes on after index ${a}, finds the target again at index ${b}, and replaces the position.`, ['That would be right if the loop stopped at the first match.', 'The loop does reach the last index, but position changes only when an item matches.', 'The target is in the list, so position changes.']); }) },
    'search-trace': { aim: 'search', hard: 2, form: 'exam', name: 'Linear search: trace the program', make: again((R) => {
      const c = R.of(LISTS), n = R.int(5, 7), l = R.some(c.pool, n), k = R.int(2, 3);
      return exam('Trace this program. For each step, write the value of `i` and the item that is compared, until the loop stops. Then write the output.', findCode(c, l, l[k]), [l.slice(0, k).map((x, i) => `i = ${i}: ${x}`).join('. ') + '. No match yet.', `i = ${k}: ${l[k]}. It matches, so the loop stops.`, `The output is ${k}.`]); }) },
    'search-bug': { aim: 'search', hard: 3, form: 'exam', name: 'Linear search: find the error', make: again((R) => {
      const c = R.of(LISTS), l = R.some(c.pool, 5), kind = R.int(0, 2), good = findCode(c, l, l[R.int(1, 3)]);
      const code = kind === 0 ? good.replace('range(len(', 'range(1, len(') : kind === 1 ? good.replace(`range(len(${c.v}))`, `range(len(${c.v}) - 1)`) : good.replace('position = -1', 'position = 0');
      return exam('This program should print the index of the target, or −1 if the target is not in the list. For some targets, it gives a wrong answer. Say when this happens, and correct the program.', code, [
        ['It goes wrong when the target is the first item.', 'The loop starts at index 1, so index 0 is never checked.', `Change the loop to: for i in range(len(${c.v})):`],
        ['It goes wrong when the target is the last item.', 'The loop stops one index too early, so the last item is never checked.', `Change the loop to: for i in range(len(${c.v})):`],
        ['It goes wrong when the target is not in the list.', 'It prints 0, which looks as if the first item matched.', 'Set position to −1 before the loop.']][kind]); }) },
    'search-write': { aim: 'search', hard: 3, form: 'exam', name: 'Linear search: write the program', make: (R) => {
      const c = R.of(LISTS);
      return exam(`The list \`${c.v}\` holds ${c.at}. Write a program that asks the user for a ${c.one}, and prints its index or the message “Not found”. Use a linear search. Do not use \`in\` to test the list, or \`index()\`.`, undefined, [`Asks for the ${c.one}${typeof c.pool[0] === 'number' ? ' and changes it to an integer' : ' and stores it'}.`, 'Loops through every index of the list.', 'Compares each item with the target.', 'Stores or prints the index when an item matches, and then stops.', 'Prints “Not found” only after the whole list has been checked.']); } },
    /* ----- Smallest and largest ----- */
    'best-output': { aim: 'best', hard: 1, form: 'quick', name: 'Smallest or largest: what is printed?', make: again((R) => {
      const c = R.of(NUMS), up = R.int(0, 1), l = nums(R, c, R.int(5, 7)), hi = Math.max(...l), lo = Math.min(...l), [a, b] = up ? [hi, lo] : [lo, hi];
      return quick(`The list holds ${c.at}. What does this program print?`, bestCode(c, l, up), [a, b, l[0], l.at(-1)], `best changes each time a ${up ? 'larger' : 'smaller'} value is found.`, [`Look at the sign. This program keeps the ${up ? 'larger' : 'smaller'} value.`, 'That is only the starting value of best.', 'best changes only when the condition is true, so it need not be the last item.']); }) },
    'best-changes': { aim: 'best', hard: 2, form: 'quick', name: 'Smallest or largest: count the changes', make: again((R) => {
      const c = R.of(NUMS), up = R.int(0, 1), l = nums(R, c, R.int(6, 8)); let best = l[0], n = 0; l.forEach((x) => { if (up ? x > best : x < best) { best = x; n++; } });
      return n < 1 ? null : quick('After the line that first sets `best`, how many times does its value change?', bestCode(c, l, up), [n, n + 1, l.length - 1, 0], `It changes only when an item is ${up ? 'larger' : 'smaller'} than the best so far.`, ['Do not count the line that first sets best.', 'That counts every item after the first one, whether best changes or not.', `That would be right only if the first item were the ${up ? 'largest' : 'smallest'}.`]); }) },
    'best-zero': { aim: 'best', hard: 3, form: 'quick', name: 'Smallest value: a bad start', make: again((R) => {
      const c = R.of(NUMS), l = nums(R, c, R.int(5, 6));
      return quick('A student wants the smallest value in the list. What does this program print?', bestCode(c, l, 0, 0), [0, Math.min(...l), l[0], Math.max(...l)], 'No item is less than 0, so best never changes. It should start as the first item.', ['That is what the student wanted. Check the starting value of best.', 'best starts at 0 here, not at the first item.', 'The program never stores a larger value.']); }) },
    'best-trace': { aim: 'best', hard: 2, form: 'exam', name: 'Smallest or largest: trace the program', make: (R) => {
      const c = R.of(NUMS), up = R.int(0, 1), l = nums(R, c, 5); let best = l[0]; const seen = l.map((x) => (best = up ? Math.max(best, x) : Math.min(best, x)));
      return exam(`The list holds ${c.at}. Write the value of \`best\` after each pass of the loop, and the output.`, bestCode(c, l, up), [`best starts as ${l[0]}, the first item.`, `After each pass: ${bare(seen)}.`, `The output is ${best}.`]); } },
    'best-write': { aim: 'best', hard: 3, form: 'exam', name: 'Smallest or largest: write the program', make: (R) => {
      const c = R.of(NUMS), up = R.int(0, 1);
      return exam(`The list \`${c.v}\` holds ${c.at}. Write a program that prints the ${up ? 'largest' : 'smallest'} value and its index. Do not use \`${up ? 'max' : 'min'}()\`, \`index()\` or \`sort()\`.`, undefined, ['Starts with the first item and index 0.', 'Loops through the indexes of the list.', `Compares each item with the ${up ? 'largest' : 'smallest'} so far, using ${up ? '>' : '<'}.`, 'Stores both the new value and its index when the condition is true.', 'Prints both after the loop.']); } },
    /* ----- Total, count and average ----- */
    'total-average': { aim: 'total', hard: 1, form: 'quick', name: 'Average: find the value', make: again((R) => {
      const c = R.of(NUMS), l = nums(R, c, R.int(4, 5)), t = l.reduce((a, b) => a + b);
      return t % l.length ? null : quick(`The list holds ${c.at}. What is the value of \`average\` at the end?`, `${c.v} = ${py(l)}\ntotal = 0\ncount = 0\nfor ${c.x} in ${c.v}:\n    total = total + ${c.x}\n    count = count + 1\naverage = total / count`, [t / l.length, t, l.length, l.at(-1)], `The total is ${t}, and there are ${l.length} items.`, ['That is the total, before the division.', 'That is the number of items.', 'That is only the last item.']); }) },
    'total-count': { aim: 'total', hard: 2, form: 'quick', name: 'Count the items that fit', make: again((R) => {
      const c = R.of(NUMS), l = nums(R, c, R.int(6, 8)), t = R.of(l), n = l.filter((x) => x > t).length;
      return n < 1 ? null : quick(`The list holds ${c.at}. What does this program print?`, `${c.v} = ${py(l)}\ncount = 0\nfor ${c.x} in ${c.v}:\n    if ${c.x} > ${t}:\n        count = count + 1\nprint(count)`, [n, n + 1, l.length - n, l.length], `These items are more than ${t}: ${bare(l.filter((x) => x > t))}.`, [`${t} itself is not more than ${t}, so it is not counted.`, 'Those are the items that do not fit the condition.', 'That counts every item. Only some of them fit the condition.']); }) },
    'total-inside': { aim: 'total', hard: 3, form: 'quick', name: 'Total: a line in the wrong place', make: again((R) => {
      const c = R.of(NUMS), l = nums(R, c, R.int(4, 6)), t = l.reduce((a, b) => a + b);
      return quick('What does this program print? Look carefully at where `total` is set to 0.', `${c.v} = ${py(l)}\nfor ${c.x} in ${c.v}:\n    total = 0\n    total = total + ${c.x}\nprint(total)`, [l.at(-1), t, 0, l[0]], 'total goes back to 0 on every pass, so only the last item is left.', ['That would be right if total were set to 0 before the loop.', 'After total is set to 0, the item is still added on the same pass.', 'The total from the first pass is wiped on the next one.']); }) },
    'total-trace': { aim: 'total', hard: 2, form: 'exam', name: 'Total: trace the program', make: (R) => {
      const c = R.of(NUMS), l = nums(R, c, 4); let t = 0; const seen = l.map((x) => (t += x));
      return exam(`The list holds ${c.at}. Write the value of \`total\` after each pass of the loop, and the output.`, `${c.v} = ${py(l)}\ntotal = 0\nfor ${c.x} in ${c.v}:\n    total = total + ${c.x}\nprint(total)`, ['total starts at 0.', `After each pass: ${bare(seen)}.`, `The output is ${t}.`]); } },
    'total-write': { aim: 'total', hard: 3, form: 'exam', name: 'Average: write the program', make: (R) => {
      const c = R.of(NUMS), t = R.int(c.lo + 4, c.hi - 4);
      return exam(`The list \`${c.v}\` holds ${c.at}. Write a program that prints the average, and how many values are more than ${t}. Do not use \`sum()\`.`, undefined, ['Sets a total and a counter to 0 before the loop.', 'Loops through the list and adds each item to the total.', `Adds 1 to the counter only when the item is more than ${t}.`, 'Divides the total by the number of items after the loop.', 'Prints both results.']); } },
    /* ----- Extraction ----- */
    'pick-output': { aim: 'pick', hard: 1, form: 'quick', name: 'Extraction: what is in the new list?', make: again((R) => {
      const c = R.of(NUMS), l = nums(R, c, 6), t = R.of(l), yes = l.filter((x) => x >= t), no = l.filter((x) => x < t);
      return yes.length !== 3 || py(yes).length > py(no).length ? null : quick(`The list holds ${c.at}. What does this program print?`, `${c.v} = ${py(l)}\nkept = []\nfor ${c.x} in ${c.v}:\n    if ${c.x} >= ${t}:\n        kept.append(${c.x})\nprint(kept)`, [yes, yes.filter((x) => x !== t), no, l.map((x, i) => [x, i]).filter(([x]) => x >= t).map(([, i]) => i)].map(py), `It keeps every item that is ${t} or more, in the same order.`, [`>= means “more than or equal to”, so ${t} is kept too.`, 'Those are the items that do not fit the condition.', 'Those are the indexes. The program appends the items.']); }) },
    'pick-sign': { aim: 'pick', hard: 1, form: 'quick', name: 'Extraction: choose the condition', make: (R) => {
      const c = R.of(NUMS), t = R.int(c.lo + 3, c.hi - 3), k = R.int(0, 3), S = [['>=', 'at least'], ['>', 'more than'], ['<=', 'at most'], ['<', 'less than']], [s, w] = S[k];
      const tell = { '>=': `This keeps ${t} and the values above it.`, '>': `This keeps the values above ${t}, but not ${t} itself.`, '<=': `This keeps ${t} and the values below it.`, '<': `This keeps the values below ${t}, but not ${t} itself.` };
      const rest = S.filter((x) => x[0] !== s).map((x) => x[0]);
      return quick(`A program builds a new list of the ${c.many} that are **${w} ${t}**. Which condition belongs in the gap?`, `kept = []\nfor ${c.x} in ${c.v}:\n    if ________:\n        kept.append(${c.x})`, [s, ...rest].map((x) => `${c.x} ${x} ${t}`), tell[s], rest.map((x) => tell[x])); } },
    'pick-trace': { aim: 'pick', hard: 2, form: 'exam', name: 'Extraction: trace the program', make: again((R) => {
      const c = R.of(NUMS), l = nums(R, c, 5), t = R.of(l), kept = []; const seen = l.map((x) => { if (x <= t) kept.push(x); return py(kept); });
      return kept.length < 2 || kept.length > 4 ? null : exam(`The list holds ${c.at}. Write what \`kept\` holds after each pass of the loop.`, `${c.v} = ${py(l)}\nkept = []\nfor ${c.x} in ${c.v}:\n    if ${c.x} <= ${t}:\n        kept.append(${c.x})\nprint(kept)`, ['kept starts as an empty list.', `After each pass: ${seen.join(', then ')}.`, `${t} is kept, because <= includes values that are equal.`]); }) },
    'pick-write': { aim: 'pick', hard: 3, form: 'exam', name: 'Extraction: write the program', make: (R) => {
      const c = R.of(NUMS), a = R.int(c.lo + 2, Math.floor((c.lo + c.hi) / 2)), b = a + R.int(4, 9);
      return exam(`The list \`${c.v}\` holds ${c.at}. Write a program that makes a new list of the values from ${a} to ${b}, including both, and prints how many there are.`, undefined, ['Makes an empty list before the loop.', 'Loops through every item.', `Tests for both limits, for example: ${c.x} >= ${a} and ${c.x} <= ${b}.`, 'Appends the items that fit.', 'Prints the length of the new list, or a counter, after the loop.']); } },
    /* ----- Splitting a string ----- */
    'split-output': { aim: 'split', hard: 1, form: 'quick', name: 'Split a string: what is printed?', make: (R) => {
      const w = R.some(R.of(WORDS), 3);
      return quick('What does this program print?', splitCode(w.join(','), true), [w, w.slice(0, 2), w.map((x, i) => x + (i < 2 ? ',' : '')), [w.join('')]].map(py), 'Each comma ends one word, and the last append stores the final word.', ['Look at the append after the loop. It stores the last word.', 'When ch is a comma, it is not added to the word.', 'word is stored and then emptied at each comma, so the words stay apart.']); } },
    'split-forgot': { aim: 'split', hard: 3, form: 'quick', name: 'Split a string: a missing line', make: (R) => {
      const w = R.some(R.of(WORDS), 4);
      return quick('What does this program print?', splitCode(w.join(','), false), [w.slice(0, 3), w, [w[3]], []].map(py), 'There is no comma after the last word, so it is never stored.', ['A word is stored only when the program meets a comma. Look at the end of the string.', 'The words before a comma are stored, not the one after it.', 'The program meets three commas, and stores a word at each one.']); } },
    'split-write': { aim: 'split', hard: 3, form: 'exam', name: 'Split a string: write the program', make: (R) => {
      const w = R.some(R.of(WORDS), 3), s = R.of([['/', 'slash'], [';', 'semicolon'], ['-', 'hyphen']]);
      return exam(`Write a program that splits the string \`${w.join(s[0])}\` into a list of words at each ${s[1]}. It must work for any number of words. Do not use \`split()\`.`, undefined, ['Starts with an empty list and an empty word.', 'Loops through the characters of the string.', `At each ${s[1]}, appends the word to the list and empties the word.`, 'Adds any other character to the word.', 'Appends the last word after the loop.']); } },
  };
  const make = (id) => {
    const m = /^n-([a-z]+-[a-z]+)-([1-9]\d{0,5})$/.exec(id); if (!m || !Object.hasOwn(KINDS_OF, m[1])) return null;
    const k = KINDS_OF[m[1]];
    return { id, made: m[1], site: 'made', lv: 5, aim: k.aim, kind: 'question', min: k.form === 'quick' ? 2 : 6, title: k.name, does: k.form === 'quick' ? 'A quick check with four choices, and a reply to each wrong one.' : 'A structured question with marking points.', words: '', in: k.make(rng(+m[2])) };
  };
  return { kinds: KINDS_OF, make, id: (kind) => `n-${kind}-${1 + Math.floor(Math.random() * 99999)}` };
})();
SITES.made = 'Lesson pack maker';
// Finds a piece by its id, and makes it first if it is a question made from a number.
const has = (id) => { if (Object.hasOwn(BY, id)) return true; const p = FRESH.make(String(id)); if (p) BY[id] = p; return !!p; };
if (typeof module !== 'undefined') module.exports = { FRESH };
