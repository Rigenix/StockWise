"use strict";
let size = 11, count = 0, table = [], sorted = null;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

const M = () => $("cm").value;
function hash(key, n) {
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) % n;
  return h;
}
const probeSlot = (h, i) => M() === "quad" ? (h + i * i) % size : (h + i) % size;
function initTable(n) { size = n; table = Array.from({length: n}, () => []); count = 0; }
function place(p) {
  const h = hash(p.sku, size);
  if (M() === "chain") {
    const chain = table[h], f = chain.find(x => x.sku === p.sku);
    if (f) { Object.assign(f, p); return "updated"; }
    chain.push(p); count++; return "added";
  }
  for (let i = 0; i < size; i++) {
    const c = table[probeSlot(h, i)];
    if (!c.length) { c.push(p); count++; return "added"; }
    if (c[0].sku === p.sku) { Object.assign(c[0], p); return "updated"; }
  }
  return "full";
}
function insert(p) { return place(p); }
function search(sku) {
  const h = hash(sku, size);
  if (M() === "chain") {
    let steps = 0, hit = null;
    for (const p of table[h]) { steps++; if (p.sku === sku) { hit = p; break; } }
    return {idx: h, steps, hit, path: [h]};
  }
  const path = [];
  for (let i = 0; i < size; i++) {
    const j = probeSlot(h, i), c = table[j]; path.push(j);
    if (!c.length) return {idx: j, steps: path.length, hit: null, path};
    if (c[0].sku === sku) return {idx: j, steps: path.length, hit: c[0], path};
  }
  return {idx: h, steps: path.length, hit: null, path};
}
function remove(sku) {
  const r = search(sku); if (!r.hit) return;
  if (M() === "chain") { table[r.idx].splice(table[r.idx].indexOf(r.hit), 1); count--; return; }
  table[r.idx] = []; count--;
  // close the gap: pull each product out and place it again until nothing moves
  for (let moved = true; moved;) {
    moved = false;
    for (let j = 0; j < size; j++) {
      if (!table[j].length) continue;
      const p = table[j][0]; table[j] = []; count--; place(p);
      if (!table[j].length) moved = true;
    }
  }
}
function all() { return table.flat(); }


// ---- sorting (each returns comparison count) ----
function sortItems(arr, key, dir, algo) {
  let cmp = 0;
  const less = (a, b) => { cmp++; const x = a[key], y = b[key]; return (typeof x === "string" ? x.localeCompare(y) : x - y) * dir < 0; };
  const a = arr.slice();
  if (algo === "bubble") {
    for (let i = 0; i < a.length - 1; i++) { let sw = false;
      for (let j = 0; j < a.length - 1 - i; j++) if (less(a[j + 1], a[j])) { [a[j], a[j + 1]] = [a[j + 1], a[j]]; sw = true; }
      if (!sw) break; }
    return {a, cmp};
  }
  if (algo === "insertion") {
    for (let i = 1; i < a.length; i++) { const v = a[i]; let j = i - 1;
      while (j >= 0 && less(v, a[j])) { a[j + 1] = a[j]; j--; }
      a[j + 1] = v; }
    return {a, cmp};
  }
  if (algo === "merge") {
    const ms = l => { if (l.length < 2) return l;
      const m = l.length >> 1, L = ms(l.slice(0, m)), R = ms(l.slice(m)), o = []; let i = 0, j = 0;
      while (i < L.length && j < R.length) o.push(less(R[j], L[i]) ? R[j++] : L[i++]);
      return o.concat(L.slice(i), R.slice(j)); };
    return {a: ms(a), cmp};
  }
  if (algo === "selection") {
    for (let i = 0; i < a.length - 1; i++) { let m = i;
      for (let j = i + 1; j < a.length; j++) if (less(a[j], a[m])) m = j;
      if (m !== i) [a[i], a[m]] = [a[m], a[i]]; }
    return {a, cmp};
  }
  const sift = (n, i) => { for (;;) { const l = 2 * i + 1, r = l + 1; let big = i;
    if (l < n && less(a[big], a[l])) big = l;
    if (r < n && less(a[big], a[r])) big = r;
    if (big === i) return; [a[i], a[big]] = [a[big], a[i]]; i = big; } };
  for (let i = (a.length >> 1) - 1; i >= 0; i--) sift(a.length, i);
  for (let e = a.length - 1; e > 0; e--) { [a[0], a[e]] = [a[e], a[0]]; sift(e, 0); }
  return {a, cmp};
}

// ---- rendering ----
function render(hitIdx = -1, hitSku = null, path = []) {
  $("buckets").innerHTML = table.map((chain, i) => {
    const chips = chain.length
      ? chain.map((p, k) => `<span class="chip${p.sku === hitSku ? " hit" : ""}${p.sku === flashSku ? " pop" : ""}${i === hitIdx && (!hitSku || k <= chain.findIndex(x => x.sku === hitSku)) ? " probe" : ""}" style="--i:${k}">${esc(p.sku)} · ${esc(p.name)}${M() !== "chain" && hash(p.sku, size) !== i ? `<small class="home">home [${hash(p.sku, size)}]</small>` : ""}</span>`).join('<span class="arrow">→</span>')
      : '<span class="empty">empty</span>';
    return `<div class="bucket${i === hitIdx ? " hit" : ""}${chain.length > 1 ? " coll" : ""}${path.length > 1 && path.includes(i) ? " walk" : ""}" style="--w:${path.indexOf(i)}"><span class="idx">[${i}]</span><span class="cnt c${chain.length ? 1 : 0}" title="items in this bucket">${chain.length}</span>${chips}</div>`;
  }).join("");
  const items = all(), list = sorted ? sorted.filter(p => items.includes(p)) : items;
  $("rows").innerHTML = list.filter(passes).map(p => `<tr${p.sku === flashSku ? ' class="flash"' : ""}><td data-label="SKU">${esc(p.sku)}</td><td data-label="Name">${esc(p.name)}</td><td data-label="Category"><span><i class="cd" style="background:${catColor(p.cat)}"></i>${esc(p.cat)}</span></td><td data-label="Price (RM)">${p.price.toFixed(2)}</td><td data-label="Qty" class="${p.qty < 10 ? "low" : ""}"><span class="qwrap">${p.qty}${p.qty < 10 ? " (low)" : ""}<span class="meter"><i style="width:${Math.min(100, p.qty)}%"></i></span></span></td><td class="act"><button class="alt sm" data-act="sell" data-sku="${esc(p.sku)}" aria-label="Sell one ${esc(p.name)}">Sell 1</button><button class="alt sm" data-act="add" data-n="1" data-sku="${esc(p.sku)}" aria-label="Add 1 to ${esc(p.name)}">+1</button><button class="alt sm" data-act="add" data-n="10" data-sku="${esc(p.sku)}" aria-label="Add 10 to ${esc(p.name)}">+10</button><button class="del" data-act="del" data-sku="${esc(p.sku)}" aria-label="Delete ${esc(p.name)}">Delete</button></td></tr>`).join("")
    || '<tr><td colspan="6" class="empty">No matching products.</td></tr>';
  drawBars(list);
  flashSku = null;
  $("showing").textContent = `Showing ${list.filter(passes).length} of ${list.length} products`;
  const value = items.reduce((s, p) => s + p.price * p.qty, 0);
  $("stats").innerHTML = [[items.length, "products"], [items.reduce((a, p) => a + p.qty, 0), "units in stock"], ["RM " + value.toFixed(2), "stock value"], [items.filter(p => p.qty < 10).length, "low stock"], ["RM " + revenue.toFixed(2), `sales (${sold} sold)`], [(count / size).toFixed(2), "load factor"]]
    .map(([v, l]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join("");
  countUp();
  insights(items);
}
function say(id, text, err) { const e = $(id); e.textContent = text; e.className = "msg" + (err ? " err" : ""); if (!err && id !== "codeMsg" && !text.endsWith("\u2026")) logEv(text); }

$("addForm").addEventListener("submit", e => {
  e.preventDefault();
  const p = {sku: $("sku").value.trim().toUpperCase(), name: $("name").value.trim(), cat: $("cat").value, price: parseFloat($("price").value), qty: parseInt($("qty").value, 10)};
  if (!p.sku || !p.name || isNaN(p.price) || isNaN(p.qty)) return say("addMsg", "Fill in every field with valid values.", true);
  const r = insert(p);
  if (r === "full") {
    say("addMsg", count >= size ? `Can't add ${p.sku}: all ${size} buckets are full. Grow the table or delete a product first.` : `Can't add ${p.sku}: no free bucket was found along its probe path (${count} of ${size} buckets used). Grow the table or delete a product, then try again.`, true);
    return;
  }
  sorted = null; flashSku = p.sku;
  const loc = search(p.sku), home = hash(p.sku, size);
  say("addMsg", `${p.sku} ${r}. It lives in bucket [${loc.idx}]${M() !== "chain" && loc.idx !== home ? ` (home bucket [${home}] was taken, so it took ${loc.steps} probes to find a free one)` : ""}.`);
  e.target.reset(); render();
});
$("findBtn").addEventListener("click", () => {
  const sku = $("q").value.trim().toUpperCase();
  if (!sku) return say("findMsg", "Enter a SKU to search for.", true);
  const r = search(sku); hashTrace(sku); playTrace();
  const linear = all().findIndex(p => p.sku === sku) + 1 || count;
  const home = hash(sku, size), chain = M() === "chain";
  if (r.hit) say("findMsg", `Found ${r.hit.name} (RM ${r.hit.price.toFixed(2)}, qty ${r.hit.qty}) in bucket [${r.idx}] after ${r.steps} ${chain ? "comparison(s)" : "probe(s)"}${!chain && r.idx !== home ? ` (home bucket was [${home}])` : ""}. A linear scan would need ${linear}.`);
  else say("findMsg", `No product with SKU ${sku}. ${chain ? `Bucket [${r.idx}] was checked with ${r.steps} comparison(s)` : `Probing stopped at the empty bucket [${r.idx}] after ${r.steps} probe(s)`}; a linear scan would need ${count}.`, true);
  render(r.idx, r.hit && sku, r.path);
});
$("q").addEventListener("keydown", e => { if (e.key === "Enter") $("findBtn").click(); });
function resizeTo(n) {
  const items = all(), old = {table, size, count};
  initTable(n);
  if (items.every(p => place(p) !== "full")) return true;
  table = old.table; size = old.size; count = old.count; return false;
}
function resizeBy(d) {
  const from = size, to = size + d;
  if (to < 3) return say("findMsg", "The table can't have fewer than 3 buckets.", true);
  if (!resizeTo(to)) return say("findMsg", `Can't ${d > 0 ? "grow" : "shrink"} to ${to} buckets: the ${count} products don't all fit with ${$("cm").selectedOptions[0].text.toLowerCase()}.`, true);
  sorted = null; hashTrace($("q").value.trim().toUpperCase());
  say("findMsg", `Table ${d > 0 ? "grown" : "shrunk"} from ${from} to ${size} buckets and every product was re-hashed.`); render();
}
$("growBtn").addEventListener("click", () => resizeBy(1));
$("shrinkBtn").addEventListener("click", () => resizeBy(-1));
// ---- sorting animation ----
let anim = null;
function rankMap(items, key) {
  const s = items.slice().sort((x, y) => { const u = x[key], v = y[key]; return typeof u === "string" ? u.localeCompare(v) : u - v; });
  const m = new Map(); s.forEach((p, i) => m.set(p, i + 1)); return m;
}
function bars(list, hi, ranks, id = "viz") {
  $(id).innerHTML = list.map((p, i) => `<div class="bar${hi[i] || ""}"><i style="height:calc((100% - 18px) * ${ranks.get(p) / list.length})"></i><b>${esc(p.sku)}</b></div>`).join("");
}
function drawBars(list) { if (!anim) bars(list, {}, rankMap(list, $("key").value)); }
function trace(arr, key, dir, algo) {
  const a = arr.slice(), f = [];
  const snap = (hi, t) => f.push({a: a.slice(), hi, t});
  const less = (x, y) => { const u = x[key], v = y[key]; return (typeof u === "string" ? u.localeCompare(v) : u - v) * dir < 0; };
  const swap = (i, j) => { [a[i], a[j]] = [a[j], a[i]]; snap([i, j], "swap"); };
  snap([], "start");
  if (algo === "bubble") {
    for (let i = 0; i < a.length - 1; i++) { let sw = false;
      for (let j = 0; j < a.length - 1 - i; j++) { snap([j, j + 1], "cmp"); if (less(a[j + 1], a[j])) { swap(j, j + 1); sw = true; } }
      if (!sw) break; }
  } else if (algo === "insertion") {
    for (let i = 1; i < a.length; i++) for (let j = i; j > 0; j--) { snap([j - 1, j], "cmp"); if (less(a[j], a[j - 1])) swap(j - 1, j); else break; }
  } else if (algo === "merge") {
    const ms = (lo, hi) => { if (lo >= hi) return; const m = (lo + hi) >> 1; ms(lo, m); ms(m + 1, hi);
      const L = a.slice(lo, m + 1), R = a.slice(m + 1, hi + 1); let i = 0, j = 0, k = lo;
      while (i < L.length && j < R.length) { snap([lo + i, m + 1 + j], "cmp"); a[k] = less(R[j], L[i]) ? R[j++] : L[i++]; snap([k], "swap"); k++; }
      while (i < L.length) { a[k] = L[i++]; snap([k], "swap"); k++; }
      while (j < R.length) { a[k] = R[j++]; snap([k], "swap"); k++; } };
    ms(0, a.length - 1);
  } else if (algo === "selection") {
    for (let i = 0; i < a.length - 1; i++) { let m = i;
      for (let j = i + 1; j < a.length; j++) { snap([m, j], "cmp"); if (less(a[j], a[m])) m = j; }
      if (m !== i) swap(i, m); }
  } else {
    const sift = (n, i) => { for (;;) { const l = 2 * i + 1, r = l + 1; let big = i;
      if (l < n) { snap([big, l], "cmp"); if (less(a[big], a[l])) big = l; }
      if (r < n) { snap([big, r], "cmp"); if (less(a[big], a[r])) big = r; }
      if (big === i) return; swap(i, big); i = big; } };
    for (let i = (a.length >> 1) - 1; i >= 0; i--) sift(a.length, i);
    for (let e = a.length - 1; e > 0; e--) { swap(0, e); sift(e, 0); }
  }
  snap([], "done"); return f;
}
const delay = () => Math.round(900 / Math.pow(+$("speed").value, 1.3));
function setBusy(b) { $("sortBtn").disabled = b; $("pauseBtn").disabled = !b; $("skipBtn").disabled = !b; $("pauseBtn").textContent = "Pause"; }
function step() {
  const a = anim; if (!a) return;
  if (a.i >= a.frames.length) return finish();
  const f = a.frames[a.i++], hi = {};
  f.hi.forEach(k => hi[k] = f.t === "swap" ? " swp" : " cmp");
  bars(f.a, hi, a.ranks);
  if (!a.paused) a.t = setTimeout(step, delay());
}
function finish() {
  const a = anim; if (!a) return;
  clearTimeout(a.t); anim = null; sorted = a.result; setBusy(false); say("sortMsg", a.msg); render();
}
$("sortBtn").addEventListener("click", () => {
  if (anim) return;
  const algo = $("algo").value, key = $("key").value, dir = +$("dir").value, items = all();
  if (items.length < 2) return say("sortMsg", "Add at least two products to sort.", true);
  const t0 = performance.now(), r = sortItems(items, key, dir, algo), ms = performance.now() - t0;
  const msg = `Sorted by ${$("key").selectedOptions[0].text} (${dir === 1 ? "ascending" : "descending"}) using ${$("algo").selectedOptions[0].text}: ${r.a.length} products, ${r.cmp} comparisons, ${ms.toFixed(3)} ms.`;
  if (items.length > 40 || matchMedia("(prefers-reduced-motion: reduce)").matches) { sorted = r.a; say("sortMsg", msg); return render(); }
  anim = {frames: trace(items, key, dir, algo), i: 0, ranks: rankMap(items, key), paused: false, t: null, msg, result: r.a};
  setBusy(true); say("sortMsg", `Sorting by ${$("key").selectedOptions[0].text}…`); step();
});
$("pauseBtn").addEventListener("click", () => {
  if (!anim) return;
  anim.paused = !anim.paused; $("pauseBtn").textContent = anim.paused ? "Resume" : "Pause";
  clearTimeout(anim.t); if (!anim.paused) step();
});
$("skipBtn").addEventListener("click", finish);
$("key").addEventListener("change", () => render());
$("rows").addEventListener("click", e => {
  const sku = e.target.dataset.sku, act = e.target.dataset.act; if (!sku) return;
  const p = search(sku).hit; if (act !== "del") flashSku = sku;
  if (act === "sell" && p) { if (p.qty > 0) { p.qty--; revenue += p.price; sold++; say("addMsg", `Sold 1 × ${p.name} for RM ${p.price.toFixed(2)}. ${p.qty} left.`); } else say("addMsg", `${p.name} is out of stock.`, true); }
  else if (act === "add" && p) { const n = +e.target.dataset.n || 1; p.qty += n; say("addMsg", `Added ${n} to ${p.name}: now ${p.qty}.`); }
  else { remove(sku); sorted = null; say("addMsg", `${sku} deleted.`); }
  render();
});

// ---- dashboard helpers ----
const LOG = []; let revenue = 0, sold = 0, fCat = "All", fText = "", flashSku = null, prevStats = [];
const passes = p => (fCat === "All" || p.cat === fCat) && p.name.toLowerCase().includes(fText);
function logEv(m) { LOG.unshift({t: new Date().toLocaleTimeString([], {hour: "2-digit", minute: "2-digit"}), m}); if (LOG.length > 30) LOG.pop(); renderLog(); }
function renderLog() { $("log").innerHTML = LOG.slice(0, 8).map(e => `<li><time>${e.t}</time>${esc(e.m)}</li>`).join("") || '<li class="empty">Nothing yet. Add, search, sell or sort to see activity here.</li>'; }
function hbars(id, rows) {
  const mx = Math.max(1, ...rows.map(r => r.v));
  $(id).innerHTML = rows.length ? rows.map(r => `<div class="hb"><span title="${esc(r.l)}">${esc(r.l)}</span><div class="track"><i style="width:${r.v / mx * 100}%;background:${r.c}"></i></div><b>RM ${r.v.toFixed(0)}</b></div>`).join("") : '<span class="empty">No data yet.</span>';
}
function drawChips() {
  $("chips").innerHTML = ["All", ...Object.keys(CAT)].map(c => `<button class="tab" data-c="${c}" aria-pressed="${c === fCat}">${c}</button>`).join("");
}
$("chips").addEventListener("click", e => { if (e.target.dataset.c) { fCat = e.target.dataset.c; drawChips(); render(); } });
$("ft").addEventListener("input", () => { fText = $("ft").value.trim().toLowerCase(); render(); });

// ---- insights, hash trace, source code ----
const CAT = {Electronics: 210, Grocery: 145, Stationery: 42, Household: 330};
const catColor = c => `hsl(${CAT[c] ?? 0} 70% 48%)`;
function insights(items) {
  hbars("catval", Object.keys(CAT).map(c => ({l: c, v: items.filter(p => p.cat === c).reduce((a, p) => a + p.price * p.qty, 0), c: catColor(c)})));
  hbars("top5", items.slice().sort((a, b) => b.price * b.qty - a.price * a.qty).slice(0, 5).map(p => ({l: p.name, v: p.price * p.qty, c: catColor(p.cat)})));
  renderLog();
  const low = items.filter(p => p.qty < 10);
  $("alert").innerHTML = low.length ? "Low stock: " + low.map(p => `<span>${esc(p.name)} (${p.qty})</span>`).join("") : "All products are well stocked.";
  const tot = {}; items.forEach(p => tot[p.cat] = (tot[p.cat] || 0) + p.qty);
  const sum = Object.values(tot).reduce((a, b) => a + b, 0); let acc = 0;
  const stops = Object.keys(CAT).filter(c => tot[c]).map(c => { const a = acc; acc += tot[c] / sum * 100; return `${catColor(c)} ${a}% ${acc}%`; });
  $("donut").style.background = sum ? `conic-gradient(${stops.join(",")})` : "var(--line)";
  $("dtot").textContent = sum;
  const dn = $("donut"); dn.classList.remove("in"); void dn.offsetWidth; dn.classList.add("in");
  $("legend").innerHTML = Object.keys(CAT).map(c => `<li><i style="background:${catColor(c)}"></i>${c}: <b>${tot[c] || 0}</b>${sum ? ` (${Math.round((tot[c] || 0) / sum * 100)}%)` : ""}</li>`).join("");
  const mx = Math.max(1, ...table.map(c => c.length));
  $("load").innerHTML = table.map((c, i) => `<div class="bar"><i title="${c.length} item(s)" style="height:max(3px, calc((100% - 18px) * ${c.length / mx}))"></i><b>${i}</b></div>`).join("");
  const empty = table.filter(c => !c.length).length;
  let run = 0, cluster = 0; table.forEach(c => { run = c.length ? run + 1 : 0; cluster = Math.max(cluster, run); });
  $("loadNote").textContent = M() === "chain" ? `Longest chain: ${Math.max(0, ...table.map(c => c.length))}. Empty buckets: ${empty} of ${size}. A flatter chart means a better spread.` : `Longest cluster of back-to-back full buckets: ${cluster}. Empty buckets: ${empty} of ${size}. Long clusters slow probing down.`;
}
function hashTrace(sku) {
  if (!sku) { $("trace").innerHTML = '<span class="empty">Type a SKU in the search box to watch the hash function work, one character at a time.</span>'; return; }
  let h = 0, out = "";
  for (const ch of sku) { const c = ch.charCodeAt(0), nh = (h * 31 + c) % size; out += `<span class="step">${esc(ch)} (${c}): (${h}×31+${c}) mod ${size} = <b>${nh}</b></span>`; h = nh; }
  $("trace").innerHTML = out + `<span class="step fin">bucket <b>[${h}]</b></span>` + probeNote(sku);
}
let prevMode = "chain";
const CM_NOTE = {
  chain: "Separate chaining: products that collide share a bucket and are linked in a list. A bucket can hold many products.",
  linear: "Linear probing: each bucket holds one product. If the home bucket is taken, try the next one: (h + i) mod size, for i = 0, 1, 2 ... If every bucket is full, the product cannot be added.",
  quad: "Quadratic probing: each bucket holds one product. If the home bucket is taken, jump by squares: (h + i\u00b2) mod size, for i = 0, 1, 2 ... This spreads collisions out, but it can fail to find a free bucket even when the table is not full, so keep it under half full."
};
function cmNote() { $("cmNote").textContent = CM_NOTE[M()]; }
function probeNote(sku) {
  if (M() === "chain") return "";
  return `<span class="step">probe path: ${search(sku).path.map(i => "[" + i + "]").join(" \u2192 ")}</span>`;
}
$("cm").addEventListener("change", () => {
  if (!resizeTo(size)) {
    const want = $("cm").selectedOptions[0].text.toLowerCase(); $("cm").value = prevMode;
    say("findMsg", `Can't switch to ${want}: the ${count} products don't all fit in ${size} buckets with that method. Grow the table first.`, true); return;
  }
  prevMode = M(); sorted = null; cmNote(); codeKey = M() === "chain" ? "hash" : "probe"; showCode(); hashTrace($("q").value.trim().toUpperCase());
  say("findMsg", `Collision handling is now ${$("cm").selectedOptions[0].text}. ${count} products re-inserted into ${size} buckets.`); render();
});
$("q").addEventListener("input", () => { $("trace").classList.remove("go"); hashTrace($("q").value.trim().toUpperCase()); });
const CODE = {
hash: {java: `import java.util.LinkedList;

class Product {
    String sku, name, category;
    double price;
    int qty;
}

class ProductTable {
    private LinkedList<Product>[] table;
    private int size = 11, count = 0;

    @SuppressWarnings("unchecked")
    ProductTable() {
        table = new LinkedList[size];
        for (int i = 0; i < size; i++) table[i] = new LinkedList<>();
    }

    // Polynomial hash: every character changes the result
    int hash(String key) {
        int h = 0;
        for (char ch : key.toCharArray())
            h = (h * 31 + ch) % size;
        return h;                            // bucket number
    }

    // Grow or shrink: every product must be re-hashed
    @SuppressWarnings("unchecked")
    void resize(int newSize) {
        LinkedList<Product>[] old = table;
        size = newSize;
        table = new LinkedList[size];
        for (int i = 0; i < size; i++) table[i] = new LinkedList<>();
        count = 0;
        for (LinkedList<Product> chain : old)
            for (Product p : chain) insert(p);
    }

    void insert(Product p) {
        LinkedList<Product> chain = table[hash(p.sku)];
        for (Product x : chain)
            if (x.sku.equals(p.sku)) {       // same SKU: update
                x.name = p.name; x.price = p.price; x.qty = p.qty;
                return;
            }
        chain.add(p);                        // collision: chain it
        count++;
    }

    Product search(String sku) {
        for (Product p : table[hash(sku)])
            if (p.sku.equals(sku)) return p;
        return null;
    }
}`},
probe: {java: `// Product class: see the "Hash table: chaining" tab
class ProbingTable {
    private Product[] slots = new Product[11];   // one product per bucket
    private int size = 11;

    int hash(String key) {
        int h = 0;
        for (char ch : key.toCharArray())
            h = (h * 31 + ch) % size;
        return h;
    }

    // i = 0, 1, 2, 3 ...  linear: home + i   quadratic: home + i * i
    int slot(int home, int i, boolean quadratic) {
        return quadratic ? (home + i * i) % size
                         : (home + i) % size;
    }

    // Grow or shrink: re-hash every product into the new array
    void resize(int newSize, boolean quadratic) {
        Product[] old = slots;
        size = newSize;
        slots = new Product[size];
        for (Product p : old)
            if (p != null) insert(p, quadratic);
    }

    boolean insert(Product p, boolean quadratic) {
        int home = hash(p.sku);
        for (int i = 0; i < size; i++) {
            int j = slot(home, i, quadratic);
            if (slots[j] == null) {              // free bucket found
                slots[j] = p;
                return true;
            }
            if (slots[j].sku.equals(p.sku)) {    // same SKU: update
                slots[j] = p;
                return true;
            }
        }
        return false;                            // no free bucket found
    }

    Product search(String sku, boolean quadratic) {
        int home = hash(sku);
        for (int i = 0; i < size; i++) {
            int j = slot(home, i, quadratic);
            if (slots[j] == null) return null;   // empty bucket: not stored
            if (slots[j].sku.equals(sku)) return slots[j];
        }
        return null;
    }
}`},
bubble: {java: `// Sorting by price; change the field to sort by name, qty or sku
static void bubbleSort(Product[] a) {
    for (int i = 0; i < a.length - 1; i++) {
        boolean swapped = false;
        for (int j = 0; j < a.length - 1 - i; j++)
            if (a[j + 1].price < a[j].price) {
                Product t = a[j]; a[j] = a[j + 1]; a[j + 1] = t;
                swapped = true;
            }
        if (!swapped) break;                 // already sorted
    }
}`},
selection: {java: `static void selectionSort(Product[] a) {
    for (int i = 0; i < a.length - 1; i++) {
        int min = i;                         // index of the smallest so far
        for (int j = i + 1; j < a.length; j++)
            if (a[j].price < a[min].price) min = j;
        Product t = a[i]; a[i] = a[min]; a[min] = t;   // put it in place
    }
}`},
insertion: {java: `static void insertionSort(Product[] a) {
    for (int i = 1; i < a.length; i++) {
        Product v = a[i];
        int j = i - 1;
        while (j >= 0 && v.price < a[j].price) {
            a[j + 1] = a[j];                 // shift right
            j--;
        }
        a[j + 1] = v;                        // drop into place
    }
}`},
merge: {java: `static void mergeSort(Product[] a, int lo, int hi) {
    if (lo >= hi) return;
    int mid = (lo + hi) / 2;
    mergeSort(a, lo, mid);                   // sort left half
    mergeSort(a, mid + 1, hi);               // sort right half
    Product[] tmp = new Product[hi - lo + 1];
    int i = lo, j = mid + 1, k = 0;
    while (i <= mid && j <= hi)
        tmp[k++] = a[j].price < a[i].price ? a[j++] : a[i++];
    while (i <= mid) tmp[k++] = a[i++];
    while (j <= hi)  tmp[k++] = a[j++];
    System.arraycopy(tmp, 0, a, lo, tmp.length);
}`},
heap: {java: `static void heapSort(Product[] a) {
    int n = a.length;
    for (int i = n / 2 - 1; i >= 0; i--)     // 1. build a max-heap
        heapify(a, n, i);
    for (int end = n - 1; end > 0; end--) {  // 2. move the largest to the end
        Product t = a[0]; a[0] = a[end]; a[end] = t;
        heapify(a, end, 0);                  // fix the smaller heap
    }
}

// Push a[i] down until it is larger than both children
static void heapify(Product[] a, int n, int i) {
    while (true) {
        int left = 2 * i + 1, right = left + 1, big = i;
        if (left < n && a[left].price > a[big].price) big = left;
        if (right < n && a[right].price > a[big].price) big = right;
        if (big == i) return;
        Product t = a[i]; a[i] = a[big]; a[big] = t;
        i = big;
    }
}`}};
let codeKey = "hash", codeLang = "java";
function showCode() {
  document.querySelectorAll("[data-k]").forEach(b => b.setAttribute("aria-pressed", b.dataset.k === codeKey));
  $("code").innerHTML = esc(CODE[codeKey][codeLang])
    .replace(/(\/\/[^\n]*)/g, '<span class="cm">$1</span>')
    .replace(/\b(import|class|public|private|static|new|final|return|for|if|else|while|void|int|double|boolean|char|String|break|null|true|false|this)\b(?![^<]*<\/span>)/g, '<span class="kw">$1</span>');
}
function copyCode() {
  const fb = () => { const r = document.createRange(); r.selectNodeContents($("code")); const g = getSelection(); g.removeAllRanges(); g.addRange(r); say("codeMsg", "Code selected. Press Ctrl+C (or tap Copy in the menu) to copy it."); };
  try { navigator.clipboard.writeText(CODE[codeKey][codeLang]).then(() => say("codeMsg", "Code copied to the clipboard."), fb); } catch (e) { fb(); }
}
document.querySelectorAll("[data-k]").forEach(b => b.addEventListener("click", () => { codeKey = b.dataset.k; showCode(); }));
$("copyBtn").addEventListener("click", copyCode);
$("viewCode").addEventListener("click", () => { codeKey = M() === "chain" ? "hash" : "probe"; showCode(); $("code").scrollIntoView({behavior: "smooth", block: "center"}); });
$("algo").addEventListener("change", () => { codeKey = $("algo").value; showCode(); });

// ---- animation helpers and algorithm race ----
function countUp() {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.querySelectorAll("#stats b").forEach((b, i) => {
    const t = b.textContent, to = parseFloat(t.replace(/[^\d.]/g, "")) || 0, dec = (t.split(".")[1] || "").length, pre = t.startsWith("RM") ? "RM " : "";
    const from = prevStats[i] ?? 0; prevStats[i] = to;
    if (reduce || from === to) return;
    const t0 = performance.now();
    const f = now => { const k = Math.min(1, (now - t0) / 600), e = 1 - Math.pow(1 - k, 3); b.textContent = pre + (from + (to - from) * e).toFixed(dec); if (k < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  });
}
function playTrace() {
  const t = $("trace"); [...t.children].forEach((c, i) => c.style.setProperty("--n", i));
  t.classList.remove("go"); void t.offsetWidth; t.classList.add("go");
}
let race = null;
const RACERS = {bubble: "Bubble sort", selection: "Selection sort", insertion: "Insertion sort", merge: "Merge sort", heap: "Heap sort"};
$("raceBtn").addEventListener("click", () => {
  if (race) return;
  const key = $("key").value, dir = +$("dir").value, items = all();
  if (items.length < 2) return say("raceMsg", "Add at least two products to race.", true);
  if (items.length > 40) return say("raceMsg", "The race works with up to 40 products.", true);
  const lanes = Object.keys(RACERS).map(a => ({a, frames: trace(items, key, dir, a), i: 0, cmp: 0, done: false}));
  $("lanes").innerHTML = lanes.map(l => `<div class="lane"><h3>${RACERS[l.a]}</h3><div class="viz small" id="lane-${l.a}" aria-hidden="true"></div><p class="note" id="lt-${l.a}">Ready</p></div>`).join("");
  race = {lanes, ranks: rankMap(items, key), place: 0, first: null};
  $("raceBtn").disabled = true; say("raceMsg", "Racing\u2026");
  const tick = () => {
    let left = 0;
    race.lanes.forEach(l => {
      if (l.done) return;
      let f, sw = null;
      do { f = l.frames[l.i++]; if (f.t === "cmp") l.cmp++; if (f.t === "swap") sw = f; } while (f.t !== "cmp" && l.i < l.frames.length);
      const hi = {}; f.hi.forEach(k => hi[k] = " cmp"); if (sw) sw.hi.forEach(k => hi[k] = " swp");
      bars(f.a, hi, race.ranks, "lane-" + l.a);
      $("lt-" + l.a).textContent = `${l.cmp} comparisons so far`;
      if (l.i >= l.frames.length) {
        l.done = true; race.place++; if (race.place === 1) race.first = RACERS[l.a];
        $("lt-" + l.a).innerHTML = `<b>${["1st", "2nd", "3rd", "4th", "5th"][race.place - 1]}</b>: ${l.cmp} comparisons`;
      } else left++;
    });
    if (left) setTimeout(tick, Math.max(15, delay() / 3));
    else { say("raceMsg", `Race finished. ${race.first} won with the fewest comparisons.`); race = null; $("raceBtn").disabled = false; }
  };
  tick();
});

function setTheme(t){document.documentElement.dataset.theme=t;document.querySelectorAll(".sw").forEach(b=>b.setAttribute("aria-pressed",b.dataset.t===t));try{localStorage.setItem("sw-theme",t)}catch(e){}}
document.querySelector(".themes").addEventListener("click",e=>{const t=e.target.dataset.t;if(t)setTheme(t)});
let saved=null;try{saved=localStorage.getItem("sw-theme")}catch(e){}
setTheme(saved||(matchMedia("(prefers-color-scheme: dark)").matches?"midnight":"fresh"));
initTable(23);
[["A101","Wireless Mouse","Electronics",45.9,25],["A102","USB-C Cable","Electronics",19.5,8],["G201","Basmati Rice 5kg","Grocery",32.0,40],["G202","Cooking Oil 1L","Grocery",8.9,6],["S301","A4 Paper Ream","Stationery",14.5,60],["S302","Gel Pen Pack","Stationery",6.9,95],["H401","Dish Soap","Household",5.5,30],["H402","Laundry Powder","Household",18.8,12],["A103","Phone Charger","Electronics",29.0,18],["G203","Instant Noodles","Grocery",1.8,150]]
  .forEach(([sku,name,cat,price,qty]) => insert({sku,name,cat,price,qty}));
drawChips(); cmNote(); render(); hashTrace(""); showCode();
