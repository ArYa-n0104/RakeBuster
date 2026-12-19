// Pallet & crate calculator, rebuilt from R2_Pallet_Calc.xlsx (cached values; formulas inferred).
// All sizes in inches unless named *_mm. Volumes: cubic inches -> CFT by /1728. Ply: sq in -> SFT by /144.
const WOODS = { oak: { name: "Oak", moe: 13000 }, rubber: { name: "Rubber wood", moe: 10000 }, pine: { name: "Pine wood", moe: 9000 } };
const DEFAULTS = { mode: "standard", maxGap: 800, plyBoth: true, heat: "plain", htRate: 100, woodRate: 350, ply6Rate: 30, ply8Rate: 38, wastage: 0.10, allow: 2, nutRate: 5, boltRate: 3, washerRate: 2, nuts: 30, bolts: 30, washers: 60 };

function calc(inp) {
  const o = Object.assign({}, DEFAULTS, inp);
  const W = +o.width, D = +o.depth, H = +o.height, kg = +o.load;
  const toIn = mm => Math.ceil(mm / 25.4) + 8;          // panel mm -> pallet inches (ceil + 8")
  const PL = toIn(W), PW = toIn(D);                       // pallet length (along width), pallet width (along depth)
  const hasPlanks = W > 600;                              // sheet shows no planks for panels 600 mm wide or less
  const plankLen = PW - 4, plankW = 4;                    // deck plank across the pallet
  const runnerLen = PW, runnerW = 2.5, runnerH = 4.5;     // runner section 2.5" x 4.5"
  // Deflection check (sheet: load in N = kg x 9.81, span = panel width, centre point load, 2" deck)
  const E = (WOODS[o.wood] || WOODS.oak).moe;
  const F = kg * 9.81, S = W, b = PW * 25.4, t = 50.8;
  const I = b * t ** 3 / 12;
  const d1 = F * S ** 3 / (48 * E * I);                   // deflection carried by one member
  const byDefl = Math.max(2, Math.ceil(d1 / o.allow));
  // Spacing rule (fitted to the 25 workshop jobs): runner centres no more than maxGap mm apart along the pallet
  const PLmm = PL * 25.4, rwmm = 2.5 * 25.4;
  const bySpacing = Math.ceil((PLmm - rwmm) / o.maxGap) + 1;
  const auto = o.mode === "lightest" ? byDefl : Math.max(byDefl, bySpacing);
  const forced = +o.fixedRunners || { R2: 2, R3: 3, R5: 5 }[o.type];
  const runners = forced || auto;
  const dN = d1 / runners;
  const gap = (PLmm - runners * rwmm) / (runners - 1);   // clear gap between runners, mm (sheet note: keep over 600 for trolleys)
  // Costing (sheet layout)
  const G = (H + 177.8) / 25.4;                           // packing height
  const row = (name, group, w, d, h, q, ply) => {
    const vol = w * d * h * q;
    return { name, group, w, d, h, q, vol, cft: ply ? 0 : vol / 1728, sft: ply ? (w * h * q) / 144 : 0, ply: ply || 0 };
  };
  const rows = [
    row("Plank", "Pallet", PL - 5, 4, 2, runners - 1),
    row("Base", "Pallet", PL, PW, 2, 1),
    row("Side support", "Pallet", 2, PW, 2, 2),
    row("Runner", "Pallet", runnerW, runnerH, runnerLen, runners),
  ];
  const full = o.packing !== "pallet";
  const pq = o.plyBoth ? 2 : 1;                           // sheet counted 1 ply panel per pair; a closed crate needs 2
  if (full) {
    rows.push(
      row("Side vertical", "Front / back", 2, 2, G, 4),
      row("Side horizontal", "Front / back", PL - 7, 2, 2, 6),
      row("Side ply 6 mm", "Front / back", PL - 11, 6, G - 6, pq, 6),
      row("Side vertical", "Left / right", 2, 2, G, 4),
      row("Side horizontal", "Left / right", PW - 4, 2, 2, 6),
      row("Side ply 6 mm", "Left / right", PW - 6, 6, G - 6, pq, 6),
      row("Frame front / back", "Top", PL - 4, 2, 2, 2),
      row("Frame left / right", "Top", PW, 2, 2, 2),
    );
    const top = row("Top ply 6 mm", "Top", PL - 4, PW - 4, 6, 1, 6); top.sft = (PL - 4) * (PW - 4) / 144; rows.push(top);
    const tm = row("Topmost ply 8 mm", "Top", PL, PW, 8, 1, 8); tm.sft = PL * PW / 144; rows.push(tm);
  }
  const sum = f => rows.reduce((a, r) => a + f(r), 0);
  const cft = sum(r => r.cft), ply6 = sum(r => r.ply === 6 ? r.sft : 0), ply8 = sum(r => r.ply === 8 ? r.sft : 0);
  const k = 1 + o.wastage;
  const tot = { cft: cft * k, ply6: ply6 * k, ply8: ply8 * k };
  const hw = !full ? 0 : o.nuts * o.nutRate + o.bolts * o.boltRate + o.washers * o.washerRate;
  const cost = { wood: tot.cft * o.woodRate, ply6: tot.ply6 * o.ply6Rate, ply8: tot.ply8 * o.ply8Rate, hw };
  cost.ht = o.heat === "ht" ? tot.cft * o.htRate : 0;   // heat treatment on solid wood only; plywood is exempt
  cost.total = cost.wood + cost.ply6 + cost.ply8 + cost.hw + cost.ht;
  return { o, PL, PW, hasPlanks, plankLen, plankW, runnerLen, runnerW, runnerH, E, F, I, d1, byDefl, bySpacing, auto, runners, dN, gap, G,
    packL: PL, packW: PW, rows, raw: { cft, ply6, ply8 }, tot, cost, full };
}
// Workshop cut list: solid wood as section x length, boards and ply as sheet sizes
function cutList(r) {
  return r.rows.filter(x => x.q > 0).map(x => {
    if (x.ply) return { part: x.name, group: x.group, kind: "Ply " + x.ply + " mm", size: `${rd(x.w)} x ${rd(plyH(x))}`, qty: x.q };
    const d = [x.w, x.d, x.h].sort((a, b) => a - b);
    if (d[1] > 6) return { part: x.name, group: x.group, kind: `Board ${rd(d[0])} in thick`, size: `${rd(d[2])} x ${rd(d[1])}`, qty: x.q };
    return { part: x.name, group: x.group, kind: `Section ${rd(d[0])} x ${rd(d[1])}`, size: `${rd(d[2])} long`, qty: x.q };
  });
}
// a ply row stores its thickness in d (side panels) or h (top panels); the other two are the sheet size
function plyH(x) { return x.h === x.ply ? x.d : x.h; }
function rd(n) { return Math.round(n * 10) / 10; }
// Runner count the workshop used in the 25 recorded jobs: 2 up to 600 mm wide, 3 up to 1300 mm, 5 above
function habitRunners(width) { return width <= 600 ? 2 : width <= 1300 ? 3 : 5; }
if (typeof module !== "undefined") module.exports = { calc, cutList, plyH, habitRunners, WOODS, DEFAULTS };
