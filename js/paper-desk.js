/* The Paper Desk demo: one made-up invoice with prepared answers. The checks (paper-checks.js) and the Excel maker (paper-excel.js) are Paper Desk's own. Nothing is sent or stored. */
globalThis.KINDS = { invoice: { fields: [["number", "Invoice number", "text", 1], ["date", "Date", "date", 1], ["supplier", "Supplier", "text", 1], ["total", "Total (₦)", "money", 1]], lines: [["item", "Item", "text"], ["qty", "Qty", "number"], ["price", "Price (₦)", "money"], ["amount", "Amount (₦)", "money"]], sum: ["total", "amount"], times: ["qty", "price", "amount"], same: ["number", "supplier"] } };
(() => {
  const box = document.querySelector("[data-pd]"); if (!box) return;
  const side = box.querySelector("[data-side]"), say = box.querySelector("[data-say]"), go = box.querySelector("[data-go]"), K = KINDS.invoice, calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  // The answers as prepared: item 2 says 8 brushes, the paper says 6.
  const READ = { number: "0688", date: "21/12/2026", supplier: "Lakeside Hardware", l0_item: "Paint, 20L", l0_qty: "4", l0_price: "32,000", l0_amount: "128,000", l1_item: "Brush", l1_qty: "8", l1_price: "1,500", l1_amount: "9,000", l2_item: "Roller", l2_qty: "2", l2_price: "3,000", l2_amount: "6,000", total: "143,000" };
  const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text !== undefined) x.textContent = text; return x; };
  const name = (f) => { const m = /^l(\d)_(.+)/.exec(f); return m ? `${K.lines.find((l) => l[0] === m[2])[1]}, item ${+m[1] + 1}` : K.fields.find((x) => x[0] === f)[1]; };
  const now = () => new Date(Math.max(Date.now(), Date.UTC(2026, 11, 31))); // a wrong clock must not make the sample date look odd
  let step = "ready", v, odd = [];
  const see = (e) => e.scrollIntoView({ block: "center", behavior: calm() ? "auto" : "smooth" });
  const field = (f, label, i) => {
    const d = el("div", "pd-box is-new"), l = el("label", "", label), inp = el("input"), p = el("p", "pd-odd"); d.dataset.f = f; d.style.setProperty("--i", i);
    inp.id = `pd-${f}`; l.htmlFor = inp.id; p.id = `pd-note-${f}`; inp.value = v[f]; inp.autocomplete = "off"; inp.maxLength = 60; if (/_(qty|price|amount)$|^total$/.test(f)) inp.inputMode = "decimal"; if (/^l\d/.test(f)) inp.setAttribute("aria-label", name(f));
    inp.oninput = () => { v[f] = inp.value; check(); }; d.append(l, inp, p); return d;
  };
  const check = () => {
    odd = Checks.find({ kind: "invoice", unsure: [], read: READ }, v, [], now());
    for (const d of side.querySelectorAll(".pd-box")) { const o = odd.find((x) => x.field === d.dataset.f), inp = d.querySelector("input"), p = d.querySelector(".pd-odd"); d.classList.toggle("is-odd", !!o); if (p.textContent !== (o?.text || "")) p.textContent = o?.text || ""; o ? inp.setAttribute("aria-describedby", p.id) : inp.removeAttribute("aria-describedby"); inp.toggleAttribute("aria-invalid", !!o); if (o) inp.setAttribute("aria-invalid", "true"); }
    const planted = odd.length === 1 && odd[0].field === "l1_amount"; box.classList.toggle("is-row", odd.some((o) => o.field === "l1_amount")); go.classList.toggle("is-held", odd.length > 0);
    const t = planted ? "The numbers do not agree. Compare the marked row with the photo." : odd.length ? `${odd.length === 1 ? "One box needs" : `${odd.length} boxes need`} another look.` : "Everything adds up now. You can approve it."; if (say.textContent !== t) say.textContent = t;
  };
  const form = () => {
    v = { ...READ }; let i = 0; const top = el("div", "pd-top"), foot = field("total", "Total (₦)", 9);
    for (const [f, label] of K.fields) if (f !== "total") top.append(field(f, label, i++));
    const rows = [0, 1, 2].map((r) => { const g = el("div", "pd-row"); g.setAttribute("role", "group"); g.setAttribute("aria-label", `Item ${r + 1}`); for (const [c, label] of K.lines) g.append(field(`l${r}_${c}`, label, i)); i++; if (r === 1) { const s = el("div", "pd-strip"); s.setAttribute("aria-hidden", "true"); g.append(s); } return g; });
    side.replaceChildren(top, ...rows, foot); step = "check"; go.textContent = "Approve and save"; check(); if (innerWidth <= 900) see(side.querySelector(".is-odd").parentElement);
  };
  const read = () => { step = "reading"; go.setAttribute("aria-disabled", "true"); say.textContent = "Reading the paper…"; box.classList.add("is-reading"); setTimeout(() => { box.classList.remove("is-reading"); go.removeAttribute("aria-disabled"); form(); }, calm() ? 50 : 1500); };
  const changes = () => Object.keys(READ).filter((f) => v[f].trim() !== READ[f]).map((f) => `${name(f)}: “${READ[f]}” changed to “${v[f].trim()}”`);
  const excel = () => {
    const cell = (type, s) => (type === "money" || type === "number" ? Checks.num(s) ?? s : s.trim()), H = [...K.fields, ...K.lines].map((f) => f[1]);
    const rows = Checks.rows("invoice", v).map((r, i) => [...K.fields.map((f) => (i && f[0] === "total" ? "" : cell(f[2], v[f[0]]))), ...K.lines.map((l) => cell(l[2], v[`l${r}_${l[0]}`]))]);
    const a = el("a"); a.href = URL.createObjectURL(makeExcel([{ name: "Supplier invoices", widths: H.map((h) => Math.max(16, h.length + 4)), rows: [H, ...rows] }, { name: "History", widths: [24, 60], rows: [["What happened", "Details"], ["Sample invoice", "Made up for the demo on taiwophilip.com"], ["Prepared answers changed", changes().join("; ") || "Nothing"], ["Approved by", "You"]] }])); a.download = "Paper Desk sample.xlsx"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); say.textContent = "Excel file made. Look in your downloads.";
  };
  const save = () => {
    step = "saved"; box.classList.remove("is-row"); const wrap = el("div", "pd-done is-new"), t = el("table"), cap = el("caption", "", `Invoice ${v.number.trim()}, ${v.supplier.trim()}, ${v.date.trim()}`), head = el("tr"), hd = el("thead"), bd = el("tbody"), ft = el("tfoot"), last = el("tr");
    K.lines.forEach((l) => { const h = el("th", "", l[1]); h.scope = "col"; head.append(h); }); hd.append(head);
    Checks.rows("invoice", v).forEach((r) => { const tr = el("tr"); K.lines.forEach((l) => tr.append(el("td", "", v[`l${r}_${l[0]}`].trim()))); bd.append(tr); });
    const th = el("th", "", "Total (₦)"); th.colSpan = 3; th.scope = "row"; last.append(th, el("td", "", v.total.trim())); ft.append(last); t.append(cap, hd, bd, ft);
    const ul = el("ul"), again = el("button", "pd-again", "Start again"); [...changes(), "Approved by you"].forEach((x) => ul.append(el("li", "", x))); again.type = "button"; again.onclick = () => { start(); go.focus({ preventScroll: true }); if (innerWidth <= 900) see(box.querySelector(".pd-photo")); };
    wrap.append(el("h3", "", "The record"), t, el("h4", "", "Its history"), ul, again); side.replaceChildren(wrap); say.textContent = "Saved. Now take it away as an Excel file."; go.textContent = "Download the Excel file"; go.classList.remove("is-held"); if (innerWidth <= 900) see(wrap);
  };
  const start = () => { step = "ready"; box.classList.remove("is-row"); go.classList.remove("is-held"); side.replaceChildren(el("p", "pd-wait", "The details will appear here.")); say.textContent = "The photo is ready."; go.textContent = "Read the paper"; };
  go.onclick = () => { if (step === "ready") read(); else if (step === "check") { if (!odd.length) return save(); const f = odd[0].field === "l1_amount" && v.l1_qty.trim() === READ.l1_qty ? "l1_qty" : odd[0].field, inp = side.querySelector(`#pd-${f}`); see(inp); inp.focus({ preventScroll: true }); inp.select(); } else if (step === "saved") excel(); };
  start(); go.hidden = false;
})();
