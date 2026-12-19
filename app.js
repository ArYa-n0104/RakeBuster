// Page code for the pallet and crate calculator. The model lives in calc.js.
{
const $ = id => document.getElementById(id);
const inr = n => "₹" + Math.round(n).toLocaleString("en-IN");
const rs = n => "Rs. " + Math.round(n).toLocaleString("en-IN");
const f1 = n => (Math.round(n * 10) / 10).toLocaleString("en-IN");
const f2 = n => n.toFixed(2);
const inch = n => (Math.round(n * 10) / 10) + "";
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const BRAND = "RakeBuster";
const cuse = n => (window.claude && window.claude.use) ? window.claude.use(n) : Promise.resolve(null);

// ---------- screen navigation: each top-level section is its own full screen; only one shows at a time ----------
const SCREENS = ["top", "calculator", "bulk", "saved", "results", "green", "who", "how", "contact", "rates"];
let ratesUnlocked = false;
function applyScreen() {
  let id = (location.hash || "#top").slice(1);
  if (!SCREENS.includes(id) || (id === "rates" && !ratesUnlocked)) id = "top";
  for (const s of SCREENS) { const el = $(s); if (el) el.classList.toggle("active", s === id); }
  document.querySelectorAll("nav a[href^='#']").forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#" + id));
  window.scrollTo(0, 0);
}
document.addEventListener("click", e => {
  const a = e.target.closest("a[href^='#']"); if (!a) return;
  const id = a.getAttribute("href").slice(1); if (!SCREENS.includes(id)) return;
  e.preventDefault();
  if (location.hash === "#" + id) applyScreen(); else location.hash = id;
});
addEventListener("hashchange", applyScreen);

// ---------- 3D view ----------
// A scene is a list of boxes {x,y,z,dx,dy,dz,c:[top,side1,side2],face} in inches. Painter's order by depth.
function scene(L, W, Hc, runners, full) {
  const runH = 4.5, deck = 2, base = runH + deck, top = base + Hc, rw = 2.5;
  const wood = ["#f6d28d", "#d9a85a", "#c79650"], dark = ["#e2b467", "#b9853f", "#a37434"], ply = ["#f3dcae", "#e4c48a", "#d6b277"], bat = ["#d29a4c", "#c08a40", "#ad7935"];
  const layers = [[], [], [], []];
  const n = Math.max(2, runners);
  for (let i = 0; i < n; i++) layers[0].push({ x: i * (L - rw) / (n - 1), y: 0, z: 0, dx: rw, dy: W, dz: runH, c: dark });
  layers[1].push({ x: 0, y: 0, z: runH, dx: L, dy: W, dz: deck, c: wood });
  if (full) {
    layers[2].push({ x: 0, y: 0, z: base, dx: L, dy: W, dz: Hc, c: ply });
    const t = 2, o = 0.7, mid = base + Hc / 2 - t / 2;
    // battens on each side face: three rails and two posts; tagged with the face they sit on
    for (const z of [base, mid, top - t]) {
      layers[3].push({ x: 0, y: -o, z, dx: L, dy: o, dz: t, c: bat, face: "y0" }, { x: 0, y: W, z, dx: L, dy: o, dz: t, c: bat, face: "y1" });
      layers[3].push({ x: -o, y: 0, z, dx: o, dy: W, dz: t, c: bat, face: "x0" }, { x: L, y: 0, z, dx: o, dy: W, dz: t, c: bat, face: "x1" });
    }
    for (const x of [0, L - t]) layers[3].push({ x, y: -o, z: base, dx: t, dy: o, dz: Hc, c: bat, face: "y0" }, { x, y: W, z: base, dx: t, dy: o, dz: Hc, c: bat, face: "y1" });
    for (const y of [0, W - t]) layers[3].push({ x: -o, y, z: base, dx: o, dy: t, dz: Hc, c: bat, face: "x0" }, { x: L, y, z: base, dx: o, dy: t, dz: Hc, c: bat, face: "x1" });
    for (const x of [0, L - t]) layers[3].push({ x, y: 0, z: top, dx: t, dy: W, dz: o, c: bat, face: "top" });
    for (const y of [0, W - t]) layers[3].push({ x: 0, y, z: top, dx: L, dy: t, dz: o, c: bat, face: "top" });
  }
  return { layers, L, W, top: full ? top + 0.7 : base, base };
}
function draw3d(svg, sc, deg, opts) {
  const th = deg * Math.PI / 180, ph = 30 * Math.PI / 180;
  const ct = Math.cos(th), st = Math.sin(th), cp = Math.cos(ph), sp = Math.sin(ph);
  const cx = sc.L / 2, cy = sc.W / 2;
  const rot = (x, y, z) => { const a = x - cx, b = y - cy; return [a * ct - b * st, a * st + b * ct, z]; };
  const raw = (x, y, z) => { const [X, Y, Z] = rot(x, y, z); return [X, Y * sp - Z * cp, Y * cp + Z * sp]; };
  // fit: use a radius-based scale so the size stays steady while turning
  const R = Math.hypot(sc.L, sc.W) / 2;
  const sx = 500 / (2 * R), sy = 360 / (2 * R * sp + sc.top * cp);
  const s = Math.min(sx, sy), ox = 280, oy = 40 + (R * sp + sc.top * cp) * s;
  const P = (x, y, z) => { const r = raw(x, y, z); return [ox + r[0] * s, oy + r[1] * s, r[2]]; };
  const view = [0, cp, sp]; // direction toward viewer in rotated frame
  const visN = n => { const r = rot(n[0] + cx, n[1] + cy, n[2]); return r[0] * view[0] + r[1] * view[1] + n[2] * view[2] > 1e-6; };
  const faceVis = { x0: visN([-1, 0, 0]), x1: visN([1, 0, 0]), y0: visN([0, -1, 0]), y1: visN([0, 1, 0]), top: true };
  const boxFaces = b => {
    const { x, y, z, dx, dy, dz, c } = b, X = x + dx, Y = y + dy, Z = z + dz;
    return [
      { n: [0, 0, 1], p: [[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]], c: c[0] },
      { n: [-1, 0, 0], p: [[x, y, z], [x, Y, z], [x, Y, Z], [x, y, Z]], c: c[2] },
      { n: [1, 0, 0], p: [[X, y, z], [X, Y, z], [X, Y, Z], [X, y, Z]], c: c[2] },
      { n: [0, -1, 0], p: [[x, y, z], [X, y, z], [X, y, Z], [x, y, Z]], c: c[1] },
      { n: [0, 1, 0], p: [[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]], c: c[1] },
    ].filter(f => visN(f.n));
  };
  const poly = f => { const q = f.p.map(v => P(...v)); return { d: q.reduce((a, v) => a + v[2], 0) / q.length, s: `<polygon points="${q.map(v => v[0].toFixed(1) + "," + v[1].toFixed(1)).join(" ")}" fill="${f.c}" stroke="#2b1d14" stroke-width=".6" stroke-opacity=".35"/>` }; };
  let g = "";
  const sh = [P(-3, -3, 0), P(sc.L + 3, -3, 0), P(sc.L + 3, sc.W + 3, 0), P(-3, sc.W + 3, 0)];
  g += `<polygon points="${sh.map(v => v[0].toFixed(1) + "," + v[1].toFixed(1)).join(" ")}" fill="#000" opacity=".16" transform="translate(5,7)"/>`;
  for (const layer of sc.layers) {
    const fs = [];
    for (const b of layer) { if (b.face && !faceVis[b.face]) continue; for (const f of boxFaces(b)) fs.push(poly(f)); }
    fs.sort((a, b) => a.d - b.d);
    g += fs.map(f => f.s).join("");
  }
  // dimension labels on the nearest bottom edges
  const lab = (a, b, text) => {
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], dx = m[0] - ox, dy = m[1] - (oy - sc.top * cp * s / 2);
    const k = 26 / Math.max(1, Math.hypot(dx, dy));
    return `<text x="${(m[0] + dx * k).toFixed(1)}" y="${(m[1] + dy * k).toFixed(1)}" fill="${opts.ink}" font-family="Saira Condensed,sans-serif" font-weight="700" font-size="20" text-anchor="middle" dominant-baseline="middle">${esc(text)}</text>`;
  };
  const near = (e1, e2) => (P(...e1[0])[2] + P(...e1[1])[2] > P(...e2[0])[2] + P(...e2[1])[2]) ? e1 : e2;
  const ex = near([[0, 0, 0], [sc.L, 0, 0]], [[0, sc.W, 0], [sc.L, sc.W, 0]]);
  const ey = near([[0, 0, 0], [0, sc.W, 0]], [[sc.L, 0, 0], [sc.L, sc.W, 0]]);
  g += lab(P(...ex[0]), P(...ex[1]), opts.lt) + lab(P(...ey[0]), P(...ey[1]), opts.wt);
  if (opts.ht) {
    const c = [[0, 0], [sc.L, 0], [0, sc.W], [sc.L, sc.W]].map(([x, y]) => ({ x, y, d: P(x, y, 0)[2], sx: P(x, y, 0)[0] })).sort((a, b) => b.d - a.d)[0];
    const a = P(c.x, c.y, sc.base), b = P(c.x, c.y, sc.top);
    const side = a[0] >= ox ? 1 : -1;
    g += `<text x="${(a[0] + side * 40).toFixed(1)}" y="${((a[1] + b[1]) / 2).toFixed(1)}" fill="${opts.ink}" font-family="Saira Condensed,sans-serif" font-weight="700" font-size="20" text-anchor="middle" dominant-baseline="middle">${esc(opts.ht)}</text>`;
  }
  svg.innerHTML = g;
}

// ---------- calculator ----------
const ids = ["width","depth","height","load","packing","wood","heat","type","woodRate","wastage","ply6Rate","ply8Rate","htRate","allow","mode"];
const DEF = { width: 1200, depth: 800, height: 600, load: 2500, packing: "full", wood: "oak", heat: "plain", type: "auto", woodRate: 350, wastage: 10, ply6Rate: 30, ply8Rate: 38, htRate: 100, allow: "2", mode: "standard", plyBoth: true };
let last = null, angle = 35, usualTouched = false, ratesTouched = false;
// shared settings the owner keeps in the rates panel (db doc config/rates)
const CFG = { nutRate: 5, boltRate: 3, washerRate: 2, whatsapp: "", phone: "", email: "", address: "" };
const FIELD_LABEL = { width: "Panel width", depth: "Panel depth", height: "Panel height", load: "Load" };
// ---------- dimension units: width/depth/height are shown in mm or inches; calc.js always works in mm ----------
const DIM_FIELDS = ["width", "depth", "height"];
const DIM_RANGE = { width: [100, 5000], depth: [100, 5000], height: [50, 5000] };
let unit = "mm";
const round2 = n => Math.round(n * 100) / 100;
const toMm = n => unit === "in" ? n * 25.4 : n;
function updateUnitUI() {
  document.querySelectorAll("[data-f]").forEach(s => s.textContent = unit);
  for (const id of DIM_FIELDS) {
    const el = $(id), [mn, mx] = DIM_RANGE[id];
    if (unit === "mm") { el.min = mn; el.max = mx; el.step = "1"; }
    else { el.min = round2(mn / 25.4); el.max = round2(mx / 25.4); el.step = "0.1"; }
  }
}
$("dimUnit").addEventListener("change", e => {
  const next = e.target.value;
  for (const id of DIM_FIELDS) {
    const el = $(id), x = parseFloat(el.value);
    if (!isFinite(x)) continue;
    const mm = unit === "mm" ? x : x * 25.4;
    el.value = next === "mm" ? Math.round(mm) : round2(mm / 25.4);
  }
  unit = next; updateUnitUI(); render();
});
function read() {
  const v = {}; for (const i of ids) v[i] = $(i).value;
  const bad = [];
  const num = (k, d) => { const x = parseFloat(v[k]); const ok = isFinite(x) && x > 0; if (!ok) { bad.push(k); return d; } return DIM_FIELDS.includes(k) ? toMm(x) : x; };
  const nn = k => Math.max(0, parseFloat(v[k]) || 0);
  const out = { width: num("width", 1200), depth: num("depth", 800), height: num("height", 600), load: num("load", 2500),
    packing: v.packing, wood: v.wood, heat: v.heat, type: v.type, woodRate: nn("woodRate"), wastage: nn("wastage") / 100,
    ply6Rate: nn("ply6Rate"), ply8Rate: nn("ply8Rate"), htRate: nn("htRate"), allow: parseFloat(v.allow) || 2, mode: v.mode, plyBoth: $("plyBoth").checked,
    nutRate: CFG.nutRate, boltRate: CFG.boltRate, washerRate: CFG.washerRate };
  for (const k of ["width", "depth", "height", "load"]) $(k).setAttribute("aria-invalid", bad.includes(k) ? "true" : "false");
  const note = $("inputNote");
  if (bad.length) { note.hidden = false; note.textContent = `${bad.map(k => FIELD_LABEL[k]).join(" and ")} must be a number greater than 0. Using the last valid value for now.`; }
  else note.hidden = true;
  return out;
}
function setInputs(o) {
  const d = Object.assign({}, DEF, o);
  if (d.wastage < 1 && o && "wastage" in o) d.wastage = Math.round(d.wastage * 100);
  for (const i of ids) {
    let val = d[i];
    if (DIM_FIELDS.includes(i) && unit === "in") val = round2(val / 25.4);
    $(i).value = val;
  }
  $("plyBoth").checked = d.plyBoth !== false;
  usualTouched = false;
  render();
}
function draw() {
  const r = last; if (!r) return;
  const ink = getComputedStyle(document.body).color;
  draw3d($("calcSvg"), scene(r.PL, r.PW, r.G, r.runners, r.full && $("showCrate").checked), angle,
    { ink, lt: `${r.PL}"`, wt: `${r.PW}"`, ht: r.full && $("showCrate").checked ? `${inch(r.G)}"` : "" });
}
function render() {
  const inp = read(), r = calc(inp); last = r;
  const k = r.o;
  $("kpis").innerHTML = [
    [`${r.PL} × ${r.PW}"`, "pallet size"], [r.runners, "runners"],
    [f2(r.tot.cft), "wood CFT with wastage"], [inr(r.cost.total), "total cost", "total"],
  ].map(([b, s, c]) => `<div class="kpi ${c || ""}"><b>${esc(b)}</b><span>${s}</span></div>`).join("");
  draw();
  const mm = x => Math.round(x * 25.4).toLocaleString("en-IN");
  $("sizes").innerHTML = [
    ["Pallet", `${r.PL} × ${r.PW} in (${mm(r.PL)} × ${mm(r.PW)} mm)`],
    ["Deck planks", r.hasPlanks ? `${r.plankLen} × ${r.plankW} in` : "Not needed for panels 600 mm wide or less"],
    ["Runners", `${r.runners} of ${r.runnerW} × ${r.runnerH} × ${r.runnerLen} in`],
    ...(r.full ? [["Crate", `${r.PL} × ${r.PW} × ${inch(r.G)} in high`]] : []),
    ["Wood", `${f2(r.tot.cft)} CFT of ${WOODS[k.wood].name.toLowerCase()}${k.heat === "ht" ? ", heat treated" : ""}`],
    ...(r.full ? [["Plywood", `${f1(r.tot.ply6)} SFT of 6 mm, ${f1(r.tot.ply8)} SFT of 8 mm`]] : []),
  ].map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join("");
  $("defl").textContent = `${WOODS[k.wood].name}, load ${Math.round(r.F).toLocaleString("en-IN")} N over a ${Math.round(k.width)} mm span: one member would bend ${r.d1.toFixed(2)} mm. Shared by ${r.runners} runners, that is ${r.dN.toFixed(2)} mm against a limit of ${k.allow} mm.`;
  const ratio = r.dN / k.allow, ok = ratio <= 1, gapMm = Math.round(r.gap);
  $("gapNote").textContent = gapMm >= 600 ? `Clear gap between runners: ${gapMm} mm, enough for trolley forks.` : `Clear gap between runners: ${gapMm} mm. Under 600 mm can make it hard to move with a trolley.`;
  $("meter").style.width = Math.min(100, ratio * 100) + "%";
  $("meter").style.background = ok ? "var(--ok)" : "var(--bad)";
  $("verdict").style.color = ok ? "var(--ok)" : "var(--bad)";
  $("verdict").textContent = ok
    ? (k.type === "auto" ? `Safe with ${r.runners} runners, the fewest that pass ${k.mode === "lightest" ? "the deflection check" : "both checks"}.` : `Safe with ${r.runners} runners. Our rule would use ${r.auto}.`)
    : `Not safe with ${r.runners} runners. The deflection check needs at least ${r.byDefl}.`;
  let grp = "", body = "";
  for (const x of r.rows) {
    if (x.group !== grp) { grp = x.group; body += `<tr class="grp"><td colspan="5">${esc(grp)}</td></tr>`; }
    const size = x.ply ? `${inch(x.w)} × ${inch(plyH(x))}` : `${inch(x.w)} × ${inch(x.d)} × ${inch(x.h)}`;
    body += `<tr><td>${esc(x.name)}</td><td>${size}</td><td>${x.q}</td><td>${x.cft ? f2(x.cft) : ""}</td><td>${x.sft ? f2(x.sft) : ""}</td></tr>`;
  }
  $("bom").tBodies[0].innerHTML = body;
  $("bom").tFoot.innerHTML = `<tr><td>Total before wastage</td><td></td><td></td><td>${f2(r.raw.cft)}</td><td>${f2(r.raw.ply6 + r.raw.ply8)}</td></tr>`;
  const w = Math.round(k.wastage * 100);
  $("cost").tBodies[0].innerHTML = costRows(r).map(c => `<tr><td>${c[0]}</td><td>${c[1]}</td><td>${c[2]}</td><td>${c[3]}</td><td>${inr(c[4])}</td></tr>`).join("");
  $("cost").tFoot.innerHTML = `<tr><td>Total (${w}% wastage)</td><td></td><td></td><td></td><td>${inr(r.cost.total)}</td></tr>`;
  renderSavings(inp, r);
  updateWa();
}
function costRows(r) {
  const k = r.o, cr = [["Wood", `${f2(r.raw.cft)} CFT`, `${f2(r.tot.cft)} CFT`, k.woodRate, r.cost.wood]];
  if (r.full) cr.push(["6 mm plywood", `${f2(r.raw.ply6)} SFT`, `${f2(r.tot.ply6)} SFT`, k.ply6Rate, r.cost.ply6], ["8 mm plywood", `${f2(r.raw.ply8)} SFT`, `${f2(r.tot.ply8)} SFT`, k.ply8Rate, r.cost.ply8]);
  if (k.heat === "ht") cr.push(["Heat treatment", "solid wood", `${f2(r.tot.cft)} CFT`, k.htRate, r.cost.ht]);
  if (r.full) cr.push(["Nuts, bolts, washers", "120 pieces", "", "", r.cost.hw]);
  return cr;
}

// ---------- savings ----------
function renderSavings(inp, r) {
  if (!usualTouched) $("usualRunners").value = habitRunners(inp.width);
  const un = Math.max(2, Math.round(+$("usualRunners").value || habitRunners(inp.width)));
  const per = Math.max(1, Math.round(+$("perMonth").value || 1));
  const usual = calc(Object.assign({}, inp, { fixedRunners: un, type: "auto" }));
  const lightest = calc(Object.assign({}, inp, { mode: "lightest", type: "auto" }));
  const safe = d => d.dN <= inp.allow;
  const cards = [
    ["Your usual crate", usual, `${un} runners`],
    ["Recommended", r, `${r.runners} runners, deflection and spacing`],
    ["Lightest safe", lightest, `${lightest.runners} runners, deflection only`],
  ];
  const best = Math.min(...cards.filter(c => safe(c[1])).map(c => c[1].cost.total));
  $("designs").innerHTML = cards.map(([t, d, note]) => `<div class="design ${safe(d) && d.cost.total === best ? "best" : ""}"><span>${t}</span><b>${inr(d.cost.total)}</b><p>${esc(note)}. ${f2(d.tot.cft)} CFT wood.</p><p style="color:${safe(d) ? "var(--ok)" : "var(--bad)"}">${safe(d) ? "Passes the deflection check" : "Fails the deflection check"}</p></div>`).join("");
  const maxCost = Math.max(...cards.map(c => c[1].cost.total), 1);
  $("costBars").innerHTML = cards.map(([t, d]) => {
    const pct = Math.max(6, d.cost.total / maxCost * 100), col = safe(d) ? (d.cost.total === best ? "var(--ok)" : "var(--blue)") : "var(--bad)";
    return `<div class="bar"><span>${esc(t)}</span><div class="t"><i style="width:${pct}%;background:${col}">${inr(d.cost.total)}</i></div></div>`;
  }).join("");
  const target = safe(lightest) ? lightest : r;
  const diff = usual.cost.total - target.cost.total, cft = usual.tot.cft - target.tot.cft;
  renderGreen(usual, target, per, safe(usual));
  if (!safe(usual)) $("saveLine").innerHTML = `<span class="verdict" style="color:var(--bad)">Your usual crate is too weak for this load.</span> It needs at least ${usual.byDefl} runners to stay within ${inp.allow} mm.`;
  else if (diff > 0.5) $("saveLine").innerHTML = `<span class="save-big">${inr(diff)} saved per crate</span><br>${f2(cft)} CFT less wood, about ${inr(diff * per)} and ${f1(cft * per)} CFT a month at ${per} crates.`;
  else $("saveLine").textContent = "Your usual crate is already the lightest safe design for this panel.";
}

function renderGreen(usual, target, per, usualSafe) {
  const cft = Math.max(0, usual.tot.cft - target.tot.cft), m3 = cft * 0.0283168;
  const pct = usual.tot.cft > 0 ? cft / usual.tot.cft * 100 : 0;
  if (!usualSafe) {
    $("gfig").innerHTML = `<div><b>${usual.byDefl}</b><span>runners needed. Your usual crate is too weak for this panel, so the safe design uses more wood, not less.</span></div>`;
    return;
  }
  $("gfig").innerHTML = [
    [f2(cft), "CFT of timber saved per crate"], [Math.round(pct) + "%", "less timber than your usual crate"],
    [f1(cft * per), `CFT saved a month at ${per} crates`], [f2(m3 * per * 12), "cubic metres saved a year"],
  ].map(([b, t]) => `<div><b>${esc(b)}</b><span>${esc(t)}</span></div>`).join("");
}

// ---------- inputs and view controls ----------
$("f").addEventListener("input", e => { if (["woodRate","ply6Rate","ply8Rate","htRate","wastage"].includes(e.target.id)) ratesTouched = true; render(); });
$("f").addEventListener("change", render);
$("f").addEventListener("submit", e => e.preventDefault());
$("reset").addEventListener("click", () => setInputs({}));
$("usualRunners").addEventListener("input", () => { usualTouched = true; renderSavings(read(), last); });
$("perMonth").addEventListener("input", () => renderSavings(read(), last));
$("rot").addEventListener("input", e => { angle = +e.target.value; draw(); });
$("showCrate").addEventListener("change", draw);
{
  const svg = $("calcSvg"); let sx = null, sa = 0;
  svg.addEventListener("pointerdown", e => { sx = e.clientX; sa = angle; svg.setPointerCapture(e.pointerId); });
  svg.addEventListener("pointermove", e => { if (sx === null) return; angle = ((sa + (e.clientX - sx) * 0.6) % 360 + 360) % 360; $("rot").value = Math.round(angle / 5) * 5; draw(); });
  const end = () => { sx = null; };
  svg.addEventListener("pointerup", end); svg.addEventListener("pointercancel", end);
}

// ---------- 25 validation jobs (from the Validation_V1 sheet) ----------
const jobs = [[13815,1500,1200,2000,5,5],[13817,1000,1000,1600,3,2],[13823,900,1000,1200,3,2],[13842,600,975,500,2,2],[13851,1200,1000,1200,3,3],[13853,500,775,500,2,2],[13858,500,800,700,2,2],[13873,500,800,900,2,2],[13749,800,550,750,3,2],[13901,800,550,750,3,2],[13807,1250,1000,650,3,3],[13879,800,800,800,3,3],[13895,600,800,700,2,2],[13880,1200,900,1200,3,4],[13883,1200,900,1200,3,4],[13891,600,1000,1000,2,2],[13772,1300,500,1200,3,14],[13783,1200,600,700,3,4],[13795,1100,1000,1200,3,3],[13825,1200,1100,1000,3,3],[13857,600,1000,700,2,2],[13860,1000,800,800,3,3],[13862,600,1200,600,2,2],[13875,800,600,900,3,2],[13898,1000,1000,1100,3,2]];
const same = jobs.filter(j => j[4] === j[5]).length, fewer = jobs.filter(j => j[5] < j[4]).length, more = jobs.length - same - fewer;
$("bars").innerHTML = [["Same runner count", same, "var(--blue)"], ["One runner fewer", fewer, "#1d7a3e"], ["More runners", more, "#8a6a4f"]]
  .map(([t, n, c]) => `<div class="bar"><span>${t}</span><div class="t"><i style="width:${Math.max(8, n / jobs.length * 100)}%;background:${c}">${n}</i></div></div>`).join("");
$("jobs").tBodies[0].innerHTML = jobs.map(j => {
  const d = j[5] - j[4], tag = d < 0 ? ` (${d})` : d > 0 ? ` (+${d})` : "";
  const col = d < 0 ? "var(--ok)" : d > 0 ? "var(--mute)" : "inherit";
  return `<tr><td>${j[0]}</td><td>${j[1]} × ${j[2]}</td><td>${j[3].toLocaleString("en-IN")}</td><td>${j[4]}</td><td class="d" style="color:${col}">${j[5]}${tag}</td></tr>`;
}).join("");

// ---------- saved jobs: private per person in db, else this browser ----------
const LS = "lakdi-saved-jobs";
let store = null, saved = [];
const lsGet = () => { try { return JSON.parse(localStorage.getItem(LS) || "[]"); } catch (e) { return []; } };
const lsPut = a => { try { localStorage.setItem(LS, JSON.stringify(a)); return true; } catch (e) { return false; } };
const localStore = {
  where: "These jobs are kept in this browser only.",
  list: () => { saved = lsGet().sort((a, b) => a.order - b.order); renderSaved(); },
  put: async j => { const a = lsGet().filter(x => x.id !== j.id); a.push(j); if (!lsPut(a)) throw new Error("full"); localStore.list(); },
  del: async id => { lsPut(lsGet().filter(x => x.id !== id)); localStore.list(); },
};
function renderSaved() {
  $("savedWhere").textContent = `Compare saved jobs side by side, open one in the calculator, or order it again. ${store ? store.where : ""}`;
  if (!saved.length) { $("savedList").innerHTML = `<div class="empty">No saved jobs yet. Name a job in the calculator and press Save this job.</div>`; return; }
  const rows = saved.map((j, i) => {
    const r = calc(j.inputs || {});
    const ok = r.dN <= r.o.allow;
    return `<tr><td>${esc(j.name || "Untitled job")}</td><td>${esc(`${r.o.width} × ${r.o.depth} × ${r.o.height}`)}</td><td>${esc(Math.round(r.o.load).toLocaleString("en-IN"))}</td><td>${r.PL} × ${r.PW}"</td><td>${r.runners}${ok ? "" : " (fails)"}</td><td>${f2(r.tot.cft)}</td><td>${inr(r.cost.total)}</td>
      <td class="act"><span><button type="button" class="mini" data-a="open" data-i="${i}">Open</button><button type="button" class="mini" data-a="order" data-i="${i}">Order again</button><button type="button" class="mini" data-a="up" data-i="${i}" aria-label="Move up"${i ? "" : " disabled"}>Up</button><button type="button" class="mini" data-a="down" data-i="${i}" aria-label="Move down"${i < saved.length - 1 ? "" : " disabled"}>Down</button><button type="button" class="mini" data-a="del" data-i="${i}">Delete</button></span></td></tr>`;
  }).join("");
  const tot = saved.reduce((a, j) => a + calc(j.inputs || {}).cost.total, 0);
  $("savedList").innerHTML = `<div class="scroll"><table class="stack jobsave"><thead><tr><th>Job</th><th>Panel (mm)</th><th>Load (kg)</th><th>Pallet</th><th>Runners</th><th>Wood CFT</th><th>Cost</th><th></th></tr></thead><tbody>${rows}</tbody><tfoot><tr><td>${saved.length} ${saved.length === 1 ? "job" : "jobs"}, one crate each</td><td></td><td></td><td></td><td></td><td></td><td>${inr(tot)}</td><td></td></tr></tfoot></table></div>`;
}
$("savedList").addEventListener("click", async e => {
  const b = e.target.closest("button[data-a]"); if (!b || !store) return;
  const i = +b.dataset.i, j = saved[i]; if (!j) return;
  const a = b.dataset.a;
  try {
    if (a === "open" || a === "order") {
      setInputs(j.inputs || {}); $("jobName").value = j.name || "";
      if (a === "order") { $("eMsg").value = `Repeat order: ${j.name || "saved job"}`; location.hash = "contact"; $("eQty").focus(); }
      else location.hash = "calculator";
    } else if (a === "del") {
      await store.del(j.id);
    } else {
      const k = a === "up" ? i - 1 : i + 1, o = saved[k]; if (!o) return;
      const oa = j.order, ob = o.order === oa ? oa + (a === "up" ? -1 : 1) : o.order;
      b.disabled = true;
      await store.put(Object.assign({}, j, { order: ob }));
      await store.put(Object.assign({}, o, { order: oa }));
    }
  } catch (err) { $("savedWhere").textContent = "That change could not be saved. Please try again."; }
});
$("saveJob").addEventListener("click", async () => {
  if (!store) { $("toolNote").textContent = "Saving is still starting. Please try again in a moment."; return; }
  const inp = read(), name = $("jobName").value.trim() || `Panel ${inp.width} × ${inp.depth} mm`;
  const d = new Date(), stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  const order = saved.length ? Math.max(...saved.map(j => j.order || 0)) + 1 : 1;
  const job = { id: "j" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, inputs: inp, order, savedAt: stamp };
  $("saveJob").disabled = true;
  try { await store.put(job); $("toolNote").textContent = `Saved "${name}". It is in Saved jobs below.`; }
  catch (err) { $("toolNote").textContent = err && err.code === "quota_exceeded" ? "Saved jobs are full. Delete some to save more." : "This job could not be saved. Please try again."; }
  $("saveJob").disabled = false;
});
store = localStore; localStore.list();
cuse("db").then(async db => {
  if (!db) return;
  const user = await cuse("user");
  const uid = user ? await user.id() : null;
  if (!uid) return;
  const col = db.collection("data/users/" + uid);
  const dbStore = {
    where: "These jobs are kept in this browser only.",
    put: async j => { const { id, ...rest } = j; await col.doc(id).set(JSON.parse(JSON.stringify(rest))); },
    del: async id => { await col.doc(id).delete(); },
  };
  let first = true;
  const timer = setTimeout(() => { if (first) $("savedWhere").textContent = "Your saved jobs can't be reached yet. Jobs you save now stay in this browser."; }, 10000);
  col.onSnapshot(snap => {
    if (first && snap.metadata.fromCache && snap.empty) return;
    first = false; clearTimeout(timer);
    store = dbStore;
    saved = snap.docs.map(d => Object.assign({ id: d.id }, d.data())).sort((a, b) => (a.order || 0) - (b.order || 0));
    renderSaved();
  }, () => { clearTimeout(timer); store = localStore; localStore.list(); });
}).catch(() => {});

// ---------- quote PDF ----------
cuse("downloads").then(dl => {
  if (!dl) return;
  const btn = $("pdfBtn"); btn.hidden = false;
  btn.addEventListener("click", async () => {
    const J = window.jspdf && window.jspdf.jsPDF;
    if (!J) { $("toolNote").textContent = "The PDF maker is still loading. Please try again in a moment."; return; }
    let data;
    try { data = buildPdf(J, last); } catch (err) { $("toolNote").textContent = "The quote could not be made. Please try again."; return; }
    const d = new Date(), fn = `Quote ${BRAND} ${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.pdf`;
    try { await dl.save({ filename: fn, data }); $("toolNote").textContent = "Quote saved."; }
    catch (err) { $("toolNote").textContent = err && err.code === "declined" ? "The download was cancelled." : "The quote could not be saved here. Try opening the page in a browser."; }
  });
}).catch(() => {});

function buildPdf(J, r) {
  const k = r.o, doc = new J({ unit: "mm", format: "a4" }), Wp = 210, m = 16;
  const d = new Date(), pad = n => String(n).padStart(2, "0");
  const qno = `Q-${String(d.getFullYear()).slice(2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
  const dateStr = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
  const qty = Math.max(1, Math.round(+$("eQty").value || 1));
  const job = $("jobName").value.trim();
  const cust = [["Name", $("eName").value], ["Company", $("eCompany").value], ["Phone", $("ePhone").value], ["Email", $("eEmail").value]].filter(x => x[1].trim());
  const head = (title) => {
    doc.setFillColor(43, 29, 20); doc.rect(0, 0, Wp, 30, "F");
    doc.setTextColor(246, 234, 216); doc.setFont("helvetica", "bold"); doc.setFontSize(20); doc.text(BRAND, m, 14);
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.text("Contact details to be added.", m, 21);
    doc.setFont("helvetica", "bold"); doc.setFontSize(14); doc.text(title, Wp - m, 14, { align: "right" });
    doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.text(`${qno}   ${dateStr}`, Wp - m, 21, { align: "right" });
    doc.setTextColor(29, 20, 14);
  };
  let y;
  const table = (cols, rows, opts = {}) => {
    const widths = cols.map(c => c.w), x0 = m;
    const line = (cells, bold, fill) => {
      if (y > 275) { doc.addPage(); head(opts.title || "Quotation"); y = 40; }
      if (fill) { doc.setFillColor(...fill); doc.rect(x0, y - 4.5, Wp - 2 * m, 7, "F"); }
      doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(9.5);
      let x = x0;
      cells.forEach((c, i) => { const al = cols[i].r ? "right" : "left"; doc.text(String(c), al === "right" ? x + widths[i] - 2 : x + 2, y, { align: al }); x += widths[i]; });
      y += 7;
    };
    line(cols.map(c => c.t), true, [243, 233, 214]);
    rows.forEach(rw => rw.group ? line([rw.group], true, [250, 245, 236]) : line(rw, !!rw.bold));
    y += 3;
  };
  const h2 = t => { doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.text(t, m, y); y += 7; };
  const p = (t, size = 9.5) => { doc.setFont("helvetica", "normal"); doc.setFontSize(size); const ls = doc.splitTextToSize(t, Wp - 2 * m); doc.text(ls, m, y); y += ls.length * size * 0.45 + 2; };

  head("Quotation");
  y = 42;
  if (cust.length) { h2("For"); cust.forEach(([a, b]) => p(`${a}: ${b.trim()}`)); y += 2; }
  h2(job ? `Job: ${job}` : "Job");
  table([{ t: "Item", w: 60 }, { t: "Detail", w: 118 }], [
    ["Panel", `${k.width} x ${k.depth} x ${k.height} mm, ${Math.round(k.load).toLocaleString("en-IN")} kg`],
    ["Packing", r.full ? "Full packing: pallet and closed crate" : "Pallet only"],
    ["Pallet", `${r.PL} x ${r.PW} in (${Math.round(r.PL * 25.4)} x ${Math.round(r.PW * 25.4)} mm)`],
    ["Runners", `${r.runners} of ${r.runnerW} x ${r.runnerH} x ${r.runnerLen} in`],
    ...(r.full ? [["Crate height", `${(Math.round(r.G * 10) / 10)} in`]] : []),
    ["Timber", `${WOODS[k.wood].name}${k.heat === "ht" ? ", heat treated to ISPM 15" : ", plain"}`],
    ["Deflection check", `${r.dN.toFixed(2)} mm per runner against a ${k.allow} mm limit: ${r.dN <= k.allow ? "passes" : "fails"}`],
  ]);
  h2("Price");
  const cr = costRows(r).map(c => [c[0], c[2] || c[1], c[3] === "" ? "" : c[3], rs(c[4])]);
  const totRow = ["Price per crate", "", "", rs(r.cost.total)]; totRow.bold = 1; cr.push(totRow);
  table([{ t: "Item", w: 62 }, { t: "Quantity", w: 46 }, { t: "Rate (Rs.)", w: 30, r: 1 }, { t: "Amount", w: 40, r: 1 }], cr);
  doc.setFont("helvetica", "bold"); doc.setFontSize(13);
  doc.text(`${qty} crate${qty > 1 ? "s" : ""}: ${rs(r.cost.total * qty)}`, Wp - m, y + 2, { align: "right" }); y += 12;
  p(`Includes ${Math.round(k.wastage * 100)}% wastage. Prices are in Indian rupees before GST and transport. Valid for 15 days from the date above.`);
  if (k.heat === "ht") p("Heat treatment applies to the solid wood. Plywood is processed wood and does not need it under ISPM 15.");

  doc.addPage(); head("Workshop cut list"); y = 42;
  h2(`Cut list for ${qty} crate${qty > 1 ? "s" : ""}${job ? ": " + job : ""}`);
  const cl = cutList(r); let g = ""; const rows = [];
  cl.forEach(c => { if (c.group !== g) { g = c.group; rows.push({ group: g }); } rows.push([c.part, c.kind, `${c.size} in`, c.qty, c.qty * qty]); });
  table([{ t: "Part", w: 44 }, { t: "Stock", w: 48 }, { t: "Cut size", w: 46 }, { t: "Per crate", w: 20, r: 1 }, { t: "Total", w: 20, r: 1 }], rows, { title: "Workshop cut list" });
  p(`Order about ${f2(r.tot.cft * qty)} CFT of timber${r.full ? `, ${f1(r.tot.ply6 * qty)} SFT of 6 mm ply and ${f1(r.tot.ply8 * qty)} SFT of 8 mm ply` : ""}, wastage included.`);
  if (r.full) p(`Hardware: ${30 * qty} nuts, ${30 * qty} bolts and ${60 * qty} washers.`);
  return doc.output("arraybuffer");
}

// ---------- enquiry and WhatsApp ----------
function enquiryText() {
  const r = last, k = r.o, v = id => $(id).value.trim();
  return [
    `${BRAND} crate enquiry`,
    `Name: ${v("eName")}`, `Company: ${v("eCompany")}`, `Phone: ${v("ePhone")}`, `Email: ${v("eEmail")}`,
    `Panel: ${k.width} x ${k.depth} x ${k.height} mm, ${k.load} kg`,
    `Packing: ${r.full ? "full packing" : "pallet only"}, ${WOODS[k.wood].name.toLowerCase()}, ${k.heat === "ht" ? "heat treated for export" : "plain wood"}`,
    `Calculated: pallet ${r.PL} x ${r.PW} in, ${r.runners} runners, estimate Rs. ${Math.round(r.cost.total).toLocaleString("en-IN")} per crate`,
    `Quantity: ${v("eQty")}`, `Notes: ${v("eMsg")}`,
  ].join("\n");
}
function waDigits() { return String(CFG.whatsapp || "").replace(/\D/g, ""); }
function updateWa() {
  if (!last) return;
  const n = waDigits(), t = encodeURIComponent(enquiryText());
  $("waBtn").href = (n.length >= 10 ? `https://wa.me/${n}` : "https://wa.me/") + `?text=${t}`;
  $("waNote").textContent = n.length >= 10 ? "Opens WhatsApp with your enquiry and the calculated quote filled in, ready to send." : "Opens WhatsApp with your enquiry filled in. Our business number isn't added yet, so WhatsApp will ask who to send it to.";
}
$("enq").addEventListener("input", updateWa);
$("enq").addEventListener("submit", e => {
  e.preventDefault();
  const text = enquiryText(), box = $("enqText");
  box.value = text; box.hidden = false;
  const done = ok => { $("enqNote").textContent = ok ? "Copied. Paste it into an email or WhatsApp message to us." : "Select the text below and copy it."; if (!ok) box.select(); };
  try { navigator.clipboard.writeText(text).then(() => done(true), () => done(false)); } catch (err) { done(false); }
});
function renderContact() {
  const items = [["Phone", CFG.phone], ["WhatsApp", waDigits() ? "+" + waDigits() : ""], ["Email", CFG.email], ["Address", CFG.address]].filter(x => String(x[1] || "").trim());
  if (!items.length) return;
  $("contactBox").innerHTML = `<dl class="sizes">${items.map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join("")}</dl>`;
}

// ---------- rates panel (owner only) and shared rates ----------
const RATE_FIELDS = [["rWood","woodRate"],["rPly6","ply6Rate"],["rPly8","ply8Rate"],["rHt","htRate"],["rWaste","wastage"],["rNut","nutRate"],["rBolt","boltRate"],["rWasher","washerRate"]];
const TEXT_FIELDS = [["rWa","whatsapp"],["rPhone","phone"],["rEmail","email"],["rAddr","address"]];
function applyConfig(c) {
  for (const k of ["woodRate","ply6Rate","ply8Rate","htRate","wastage"]) if (isFinite(+c[k]) && c[k] !== "" && c[k] != null) DEF[k] = +c[k];
  for (const k of ["nutRate","boltRate","washerRate"]) if (isFinite(+c[k]) && c[k] !== "" && c[k] != null) CFG[k] = +c[k];
  for (const [, k] of TEXT_FIELDS) if (typeof c[k] === "string") CFG[k] = c[k];
  if (!ratesTouched) for (const k of ["woodRate","ply6Rate","ply8Rate","htRate","wastage"]) $(k).value = DEF[k];
  renderContact(); render();
}
function fillRatesForm() {
  const cur = { woodRate: DEF.woodRate, ply6Rate: DEF.ply6Rate, ply8Rate: DEF.ply8Rate, htRate: DEF.htRate, wastage: DEF.wastage, nutRate: CFG.nutRate, boltRate: CFG.boltRate, washerRate: CFG.washerRate };
  for (const [id, k] of RATE_FIELDS) $(id).value = cur[k];
  for (const [id, k] of TEXT_FIELDS) $(id).value = CFG[k] || "";
}
cuse("db").then(async db => {
  if (!db) return;
  const ref = db.doc("config/rates");
  let filled = false;
  ref.onSnapshot(snap => { if (snap.exists) applyConfig(snap.data() || {}); if (!filled && !snap.metadata.fromCache) { filled = true; fillRatesForm(); } }, () => {});
  const user = await cuse("user");
  const owner = user ? await user.isOwner() : false;
  if (!owner) return;
  ratesUnlocked = true; $("ratesLink").hidden = false; applyScreen();
  fillRatesForm();
  $("ratesForm").addEventListener("submit", async e => {
    e.preventDefault();
    const out = { updatedAt: new Date().toString() };
    for (const [id, k] of RATE_FIELDS) { const x = parseFloat($(id).value); if (!isFinite(x) || x < 0) { $("rNote").textContent = "Each rate needs a number of 0 or more."; $(id).focus(); return; } out[k] = x; }
    for (const [id, k] of TEXT_FIELDS) out[k] = $(id).value.trim().slice(0, 200);
    if (out.whatsapp && out.whatsapp.replace(/\D/g, "").length < 10) { $("rNote").textContent = "Enter the WhatsApp number with its country code, for example 91 and then the 10 digits."; $("rWa").focus(); return; }
    $("rSave").disabled = true; $("rNote").textContent = "Saving...";
    try { await ref.set(out); ratesTouched = false; $("rNote").textContent = "Saved in this browser. Download the rates file to make these the default for every visitor."; }
    catch (err) { $("rNote").textContent = "The rates could not be saved. Please try again."; }
    $("rSave").disabled = false;
  });
}).catch(() => {});

// ---------- many panels at once ----------
let bulkRows = [], dlCap = null;
const csvCell = v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);
function parseCsv(text) {
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === "," || c === ";" || c === "\t") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(x => String(x).trim() !== ""));
}
function tableToPanels(grid) {
  const num = v => { const x = parseFloat(String(v).replace(/,/g, "")); return isFinite(x) ? x : NaN; };
  let map = { name: 0, width: 1, depth: 2, height: 3, load: 4, qty: 5 }, start = 0;
  const head = (grid[0] || []).map(h => String(h).toLowerCase());
  if (head.length && head.every(h => isNaN(num(h)) || h === "")) {
    const find = re => head.findIndex(h => re.test(h));
    const m = { name: find(/name|job|panel(?!.*(width|depth|height))/), width: find(/width|length/), depth: find(/depth/), height: find(/height/), load: find(/load|weight|kg/), qty: find(/qty|quantity|nos|crates/) };
    if (m.width >= 0 && m.depth >= 0) map = m;
    start = 1;
  }
  return grid.slice(start).map((r, i) => {
    const g = k => map[k] >= 0 ? r[map[k]] : "";
    const p = { name: String(g("name") || `Row ${i + start + 1}`).trim().slice(0, 80), width: num(g("width")), depth: num(g("depth")), height: num(g("height")), load: num(g("load")), qty: Math.max(1, Math.round(num(g("qty")) || 1)) };
    p.ok = [p.width, p.depth, p.height, p.load].every(x => x > 0);
    return p;
  }).slice(0, 500);
}
function renderBulk() {
  if (!bulkRows.length) { $("bulkOut").innerHTML = ""; return; }
  const base = read();
  let tot = 0, cft = 0, crates = 0, bad = 0;
  const body = bulkRows.map(p => {
    if (!p.ok) { bad++; return `<tr><td>${esc(p.name)}</td><td colspan="7" class="bad">Missing or wrong width, depth, height or load</td></tr>`; }
    const r = calc(Object.assign({}, base, { width: p.width, depth: p.depth, height: p.height, load: p.load }));
    p.r = r; tot += r.cost.total * p.qty; cft += r.tot.cft * p.qty; crates += p.qty;
    return `<tr><td>${esc(p.name)}</td><td>${esc(`${p.width} × ${p.depth} × ${p.height}`)}</td><td>${esc(p.load.toLocaleString("en-IN"))}</td><td>${r.PL} × ${r.PW}"</td><td>${r.runners}</td><td>${p.qty}</td><td>${inr(r.cost.total)}</td><td>${inr(r.cost.total * p.qty)}</td></tr>`;
  }).join("");
  $("bulkOut").innerHTML = `<div class="kpis" style="margin:16px 0"><div class="kpi"><b>${crates}</b><span>crates</span></div><div class="kpi"><b>${f1(cft)}</b><span>CFT of timber</span></div><div class="kpi total"><b>${inr(tot)}</b><span>total for the list</span></div></div>
  <div class="scroll"><table class="stack"><thead><tr><th>Panel</th><th>Size (mm)</th><th>Load (kg)</th><th>Pallet</th><th>Runners</th><th>Qty</th><th>Per crate</th><th>Line total</th></tr></thead><tbody>${body}</tbody></table></div>`;
  const pl = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  $("bulkNote").textContent = `${pl(bulkRows.length - bad, "panel")} priced${bad ? `, ${pl(bad, "row")} skipped` : ""}.`;
  $("bulkCsv").hidden = !dlCap; $("bulkSave").hidden = false;
}
$("bulkFile").addEventListener("change", async e => {
  const file = e.target.files && e.target.files[0]; if (!file) return;
  $("bulkNote").textContent = "Reading the file...";
  try {
    let grid;
    if (/\.csv$/i.test(file.name)) grid = parseCsv(await file.text());
    else {
      if (!window.XLSX) { $("bulkNote").textContent = "The Excel reader is still loading. Try again in a moment, or save the list as CSV."; return; }
      const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
      grid = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: "" });
    }
    bulkRows = tableToPanels(grid);
    if (!bulkRows.length) { $("bulkNote").textContent = "No panel rows were found in that file."; return; }
    renderBulk();
  } catch (err) { $("bulkNote").textContent = "That file could not be read. Check it is an .xlsx or .csv file with the columns listed above."; }
});
$("f").addEventListener("change", () => renderBulk());
$("bulkSave").addEventListener("click", async () => {
  if (!store) return;
  const base = read(); let order = saved.length ? Math.max(...saved.map(j => j.order || 0)) : 0, n = 0;
  $("bulkSave").disabled = true;
  try {
    for (const p of bulkRows.filter(p => p.ok)) {
      order++; n++;
      await store.put({ id: "j" + Date.now().toString(36) + n + Math.random().toString(36).slice(2, 5), name: p.name, inputs: Object.assign({}, base, { width: p.width, depth: p.depth, height: p.height, load: p.load }), order, savedAt: new Date().toString() });
    }
    $("bulkNote").textContent = `${n} ${n === 1 ? "panel" : "panels"} added to Saved jobs.`;
  } catch (err) { $("bulkNote").textContent = err && err.code === "quota_exceeded" ? "Saved jobs are full. Delete some to add more." : `Only ${Math.max(0, n - 1)} panels were added. Please try again.`; }
  $("bulkSave").disabled = false;
});
cuse("downloads").then(dl => {
  if (!dl) return;
  dlCap = dl; $("tplBtn").hidden = false; if (bulkRows.length) $("bulkCsv").hidden = false;
  const save = async (filename, data, ok) => {
    try { await dl.save({ filename, data }); $("bulkNote").textContent = ok; }
    catch (err) { $("bulkNote").textContent = err && err.code === "declined" ? "The download was cancelled." : "The file could not be saved here."; }
  };
  $("tplBtn").addEventListener("click", () => save("Panel list template.csv", "Name,Width (mm),Depth (mm),Height (mm),Load (kg),Quantity\nSample panel A,1200,800,600,2500,2\nSample panel B,800,600,900,900,1\n", "Template saved. Replace the two sample rows with your panels."));
  $("bulkCsv").addEventListener("click", () => {
    const head = ["Name","Width (mm)","Depth (mm)","Height (mm)","Load (kg)","Quantity","Pallet (in)","Runners","Wood CFT","Price per crate (Rs)","Line total (Rs)"];
    const lines = [head.join(",")].concat(bulkRows.filter(p => p.ok && p.r).map(p => [p.name, p.width, p.depth, p.height, p.load, p.qty, `${p.r.PL} x ${p.r.PW}`, p.r.runners, f2(p.r.tot.cft), Math.round(p.r.cost.total), Math.round(p.r.cost.total * p.qty)].map(csvCell).join(",")));
    save("Panel list prices.csv", lines.join("\n") + "\n", "Results saved.");
  });
}).catch(() => {});

// ---------- start ----------
const ex = calc({ width: 1200, depth: 800, height: 600, load: 2500 });
draw3d($("heroSvg"), scene(ex.PL, ex.PW, ex.G, ex.runners, true), 35, { ink: "#f6ead8", lt: "56 in", wt: "40 in", ht: "30.6 in" });
updateUnitUI();
render();
applyScreen();
matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", draw);
new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
}
