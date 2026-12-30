// The checks. They look only at what is typed in the boxes, so they work the same whoever or whatever read the paper.
globalThis.Checks = (() => {
  const num = s => { const t = String(s ?? '').replace(/[₦,\s]/g, ''); return /^\d+(\.\d+)?$/.test(t) ? +t : null; };
  const naira = n => '₦' + n.toLocaleString('en-NG');
  const day = s => { const m = /^\s*(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})\s*$/.exec(s || ''); if (!m) return null; const d = new Date(+m[3], m[2] - 1, +m[1]); return d.getDate() === +m[1] && d.getMonth() === m[2] - 1 ? d : null; };
  const digits = s => String(s || '').replace(/[\s().\-]/g, '').replace(/^\+?234/, '0');
  const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const rows = (kind, v) => { const n = new Set(Object.keys(v).map(k => /^l(\d+)_/.exec(k)?.[1]).filter(Boolean)); return [...n].map(Number).sort((a, b) => a - b); };
  // earlier = papers that came in before this one and are still in use: [{kind, v}]
  function find(paper, v, earlier = [], now = new Date()) {
    const K = KINDS[paper.kind], out = [], add = (rule, f, text) => out.push({ key: `${rule}|${f}|${v[f] ?? ''}`, rule, field: f, text });
    for (const [f, label, type, need] of K.fields) {
      const s = (v[f] || '').trim();
      if (!s) { if (need) add('missing', f, 'Nothing is written here.'); continue; }
      if (type === 'phone') { const d = digits(s); if (!/^\d+$/.test(d)) add('phone', f, 'This has something that is not a number.'); else if (d.length !== 11) add('phone', f, `This has ${d.length} digits. A Nigerian mobile number has 11.`); }
      if (type === 'date') { const d = day(s); if (!d) add('date', f, 'This is not a real date. Write it like 14/12/2026.'); else if (d > now) add('date', f, 'This date has not happened yet.');
        else if (f === 'dob') { const a = (now - d) / 31557600000; if (a < 1 || a > 25) add('age', f, `This makes the child ${Math.floor(a)} years old.`); } }
      if ((type === 'number' || type === 'money') && num(s) === null) add('number', f, 'This should be a number.');
    }
    if (K.lines) {
      const R = rows(paper.kind, v), [box, col] = K.sum || [], money = c => K.lines.find(l => l[0] === c)?.[2] === 'money', say = (c, n) => money(c) ? naira(n) : n.toLocaleString('en-NG'); let sum = 0, whole = !!K.sum;
      for (const r of R) {
        for (const [c, , type] of K.lines) { const f = `l${r}_${c}`, s = (v[f] || '').trim(); if (!s) add('missing', f, 'Nothing is written here.'); else if ((type === 'number' || type === 'money') && num(s) === null) add('number', f, 'This should be a number.'); else if (type === 'date' && !day(s)) add('date', f, 'This is not a real date. Write it like 14/12/2026.'); }
        if (K.times) { const [q, p, a] = K.times.map(c => num(v[`l${r}_${c}`])); if (q !== null && p !== null && a !== null && Math.abs(q * p - a) > .009) add('line', `l${r}_${K.times[2]}`, `${q} at ${say(K.times[1], p)} is ${say(K.times[2], q * p)}.`); }
        if (K.sum) { const n = num(v[`l${r}_${col}`]); n === null ? whole = false : sum += n; }
      }
      const t = K.sum ? num(v[box]) : null; if (whole && t !== null && Math.abs(sum - t) > .009) { add('sum', box, `The items add up to ${say(col, sum)}${K.unit || ''}.`); out.at(-1).key += '|' + sum; }
    }
    if (K.same.length && K.same.every(f => norm(v[f])) && earlier.some(e => e.kind === paper.kind && K.same.every(f => norm(e.v[f]) === norm(v[f])))) {
      out.unshift({ key: 'same|' + K.same.map(f => norm(v[f])).join('|'), rule: 'same', field: null, text: 'This looks like a paper you already have.' });
    }
    for (const f of paper.unsure || []) if (v[f] === paper.read[f] && !out.some(o => o.field === f)) add('unsure', f, 'Hard to read. Compare it with the paper.');
    return out;
  }
  return { find, num, day, rows, naira, digits };
})();
