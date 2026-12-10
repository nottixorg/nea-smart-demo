/* NEA Smart · web app demo. Tutto gira nel browser: nessuna rete, nessun impianto collegato.
   Il simulatore espone le stesse grandezze dell'impianto vero: zone dal gateway KNX, fancoil e
   allarmi dalle pagine locali della Base, pompa di calore, ventilazione e contatore via Modbus. */
(() => {
'use strict';
const T = window.T;
const DAY = 1440, WEEK = 7 * DAY, KEY = 'nea-demo-v3', SEEN = 'nea-demo-intro-v2';
const GIORNI = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];
const G2 = ['Lu', 'Ma', 'Me', 'Gi', 'Ve', 'Sa', 'Do'];
const LIV = { normale: 'Normale', ridotta: 'Ridotta', programma: 'Programma', standby: 'Standby', vacanza: 'Vacanza' };
const FAN = { off: 'Off', min: 'Min', med: 'Med', max: 'Max' };
const CLOUD = [0.72, 0.5, 0.8, 0.38, 0.66, 0.86, 0.6]; // sole previsto per giorno (quota del picco)
const PV_PEAK = 4.5, SOLE_SOGLIA = 1.6, BATT = 10, EXPORT_PRICE = 0.10;
const VMC_MODI = ['Auto', 'Casa', 'Notte', 'Fuori', 'Boost'];

/* ---------- utilità ---------- */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const n1 = x => (Math.round(x * 10) / 10).toFixed(1).replace('.', ',').replace('-0,0', '0,0');
const n0 = x => String(Math.round(x)).replace('-0', '0');
const n2 = x => x.toFixed(2).replace('.', ',');
const pad = x => String(x).padStart(2, '0');
const hm = m => { m = ((Math.round(m) % DAY) + DAY) % DAY; return `${Math.floor(m / 60)}:${pad(m % 60)}`; };
const hm2 = m => { m = ((Math.round(m) % DAY) + DAY) % DAY; return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const wmod = t => ((t % WEEK) + WEEK) % WEEK;
const dayOf = t => Math.floor(wmod(t) / DAY);
const minOf = t => wmod(t) % DAY;
const rnd = (a = 1) => (Math.random() - 0.5) * a;
const dew = (t, rh) => { const a = 17.62, b = 243.12, g = Math.log(Math.max(1, rh) / 100) + a * t / (b + t); return b * g / (a - g); };
const gkg = (t, rh) => { const pw = rh / 100 * 6.112 * Math.exp(17.62 * t / (243.12 + t)); return 622 * pw / (1013.25 - pw); };
const R32 = [[-20, 4.0], [-10, 5.8], [0, 8.1], [10, 11.1], [20, 14.7], [30, 19.3], [40, 24.8], [50, 31.4], [60, 39.4]];
const psat = T => { for (let i = 1; i < R32.length; i++) if (T <= R32[i][0]) { const [a, pa] = R32[i - 1], [b, pb] = R32[i]; return pa + (pb - pa) * (T - a) / (b - a); } return 39.4; };

/* ---------- casa di esempio ---------- */
function slots(...a) { const r = []; for (let i = 0; i < a.length; i += 3) r.push({ s: a[i], e: a[i + 1], v: a[i + 2] }); return r; }
function week(fer, fest) { return [fer, fer, fer, fer, fer, fest, fest].map(d => d.map(x => ({ ...x }))); }
const H = h => Math.round(h * 60);
const PARAMS = [
  { k: 'b25', nome: 'Delta di ripartenza del compressore', unit: '°C', fab: 2.5, min: 1, max: 6, step: 0.5, reg: 1344 },
  { k: 'b24', nome: 'Delta massimo di ripartenza del compressore', unit: '°C', fab: 5.0, min: 2, max: 10, step: 0.5, reg: 1343 },
  { k: 'P03', nome: 'Modo di funzionamento del circolatore', unit: '', fab: 1, min: 0, max: 2, step: 1, reg: 1442 },
  { k: 'P09', nome: 'Salto termico dell\'acqua per la pompa modulante', unit: '°C', fab: 5.0, min: 2, max: 8, step: 0.5, reg: 1448 },
  { k: 'Coo', nome: 'Setpoint dell\'acqua in raffrescamento', unit: '°C', fab: 7.0, min: 7, max: 20, step: 0.5, reg: 1001 }
];

function defaults() {
  const st = {
    v: 3, t: 2 * DAY + H(8.5), acc: 0, speed: 1, season: 'heat', global: 'normale', price: 0.25,
    zones: [
      { id: 'soggiorno', name: 'Soggiorno', group: 'giorno', temp: 20.1, hum: 48, level: 'programma', comfort: 21, eco: 18, comfortC: 25.5, ecoC: 27, fan: 'min' },
      { id: 'cucina', name: 'Cucina', group: 'giorno', temp: 19.4, hum: 52, level: 'programma', comfort: 21, eco: 18, comfortC: 25.5, ecoC: 27, fan: 'min' },
      { id: 'ingresso', name: 'Ingresso', group: 'giorno', temp: 19.2, hum: 47, level: 'programma', comfort: 20, eco: 17.5, comfortC: 26, ecoC: 27.5 },
      { id: 'camera', name: 'Camera', group: 'notte', temp: 18.6, hum: 50, level: 'programma', comfort: 20, eco: 18, comfortC: 25.5, ecoC: 27, fan: 'off' },
      { id: 'cameretta', name: 'Cameretta', group: 'notte', temp: 19.0, hum: 49, level: 'ridotta', comfort: 20, eco: 19, comfortC: 25.5, ecoC: 27 },
      { id: 'studio', name: 'Studio', group: 'studio', temp: 19.7, hum: 46, level: 'normale', comfort: 20.5, eco: 18, comfortC: 25.5, ecoC: 27, fan: 'off' },
      { id: 'bagno', name: 'Bagno', group: 'bagni', temp: 21.6, hum: 58, level: 'programma', comfort: 22, eco: 19, comfortC: 26, ecoC: 27.5 },
      { id: 'bagno2', name: 'Bagno ospiti', group: 'bagni', temp: 19.3, hum: 55, level: 'ridotta', comfort: 22, eco: 18.5, comfortC: 26, ecoC: 27.5 }
    ],
    groups: [
      { id: 'giorno', name: 'Giorno', solar: true, solarT: 20, week: week(slots(H(6), H(9), 21, H(17), H(22.5), 21), slots(H(7.5), H(23), 21)) },
      { id: 'notte', name: 'Notte', solar: false, solarT: 19, week: week(slots(H(6), H(7.5), 20, H(20.5), H(23), 19.5), slots(H(7.5), H(9.5), 20, H(20.5), H(23), 19.5)) },
      { id: 'studio', name: 'Studio', solar: true, solarT: 20.5, week: week(slots(H(8.5), H(12.5), 20.5, H(14), H(18.5), 20.5), []) },
      { id: 'bagni', name: 'Bagni', solar: false, solarT: 21, week: week(slots(H(6), H(8.5), 22, H(19), H(22), 22), slots(H(7.5), H(10.5), 22, H(19), H(22), 22)) }
    ],
    pdc: { run: false, runMin: 0, idle: 99, starts: 0, runs: [], hours: 4318.4, tw: 30, defrost: 0, params: Object.fromEntries(PARAMS.map(p => [p.k, p.fab])) },
    vmc: { mode: 'Auto', boostUntil: 0, units: [{ id: 'g', name: 'Unità zona giorno', hours: 6120, filtro: 0.62 }, { id: 'n', name: 'Unità zona notte', hours: 6087, filtro: 0.48 }] },
    pres: { mode: 'casa', away: false, since: 0, maxKm: 0, standby: false, rule: 0, people: [{ name: 'Anna', km: 0, r: [0, 0, 0] }, { name: 'Luca', km: 0, r: [0, 0, 0] }] },
    persone: 3, presNow: { liv: null, regola: 0 },
    auto: { fancoil: true, vuota: true, doccia: true, avvisi: true },
    soc: 3.2, day: null, days: [], eh: [],
    alarm: { on: true },
    log: [], lastSched: {}
  };
  st.zones.forEach(z => { z.h0 = z.hum; });
  st.day = newDay();
  // giorni precedenti del mese, per il totale del mese (dati di esempio)
  for (let i = 8; i >= 1; i--) { const h = 21 + Math.sin(i) * 3, imp = 9 + Math.cos(i * 1.7) * 3; st.days.push({ house: h, pv: 8 + i % 3 * 2.5, imp, exp: 1.2 + i % 2, pdcE: 8.5 + Math.sin(i * 2) * 2, pdcT: 31 + Math.sin(i * 2) * 7, vmc: 0.9, cucina: 3.1, altro: 5.2 }); }
  presim(st);
  return st;
}
function newDay() { return { house: 0, pv: 0, imp: 0, exp: 0, pdcE: 0, pdcT: 0, vmc: 0, cucina: 0, altro: 0 }; }

/* ---------- motore della casa simulata ---------- */
let SEASON = 'heat';
function pvAt(t, season = SEASON) {
  const d = dayOf(t), h = minOf(t) / 60;
  const rise = season === 'heat' ? 7.5 : 6, set = season === 'heat' ? 16.75 : 20.5;
  if (h <= rise || h >= set) return 0;
  const peak = season === 'heat' ? PV_PEAK * CLOUD[d] : PV_PEAK * (0.55 + CLOUD[d] * 0.45);
  return peak * Math.pow(Math.sin(Math.PI * (h - rise) / (set - rise)), 1.5);
}
function sunWindow(d) {
  let a = null, b = null;
  for (let m = 0; m < DAY; m += 15) { if (pvAt(d * DAY + m + 7) >= SOLE_SOGLIA) { if (a === null) a = m; b = m + 15; } }
  return a === null ? null : { s: a, e: b };
}
function outAt(st, t) {
  const h = minOf(t) / 60, w = Math.sin(2 * Math.PI * (h - 9) / 24), d = dayOf(t);
  const c = CLOUD[(d + 6) % 7] * Math.max(0, 0.5 - h / 24) + CLOUD[d] * (1 - Math.abs(h / 24 - 0.5)) + CLOUD[(d + 1) % 7] * Math.max(0, h / 24 - 0.5);
  return st.season === 'heat' ? 4.6 + 4.2 * w + (c - 0.6) * 4 : 27.5 + 5 * w + (c - 0.6) * 3;
}
const outRH = st => st.season === 'heat' ? 78 : 58;
const ART = { soggiorno: 'il', cucina: 'la', ingresso: 'l\'', camera: 'la', cameretta: 'la', studio: 'lo', bagno: 'il', bagno2: 'il' };
const conArt = z => `${ART[z.id] || ''}${ART[z.id] && !ART[z.id].endsWith('\'') ? ' ' : ''}${z.name}`;
const diArt = z => { const a = ART[z.id]; const m = { il: 'del ', la: 'della ', lo: 'dello ', 'l\'': 'dell\'' }; return `${m[a] || 'di '}${z.name}`; };
function grp(st, id) { return st.groups.find(g => g.id === id); }
function zone(st, id) { return st.zones.find(z => z.id === id); }

function schedAt(st, g, t) {
  const d = dayOf(t), m = minOf(t), list = g.week[d];
  for (const s of list) if (m >= s.s && m < s.e) return { v: s.v, kind: 'fascia', end: d * DAY + s.e };
  if (g.solar && st.season === 'heat') {
    const w = sunWindow(d);
    if (w && m >= w.s && m < w.e) {
      let end = w.e; for (const s of list) if (s.s > m && s.s < end) end = s.s;
      return { v: g.solarT, kind: 'sole', end: d * DAY + end };
    }
  }
  let end = DAY; for (const s of list) if (s.s > m && s.s < end) end = s.s;
  if (g.solar && st.season === 'heat') { const w = sunWindow(d); if (w && w.s > m && w.s < end) end = w.s; }
  return { v: null, kind: 'base', end: d * DAY + end };
}
const awayMin = (st, t = st.t) => st.pres.away ? wmod(t - st.pres.since) : 0;
// regole del clima a casa vuota: decise da distanza, direzione e durata dell'assenza
function presRule(st, t = st.t) {
  const p = st.pres, heat = st.season === 'heat';
  if (!p.away) return { liv: null, regola: 0 };
  const mins = awayMin(st, t);
  if (mins < 30) return { liv: null, regola: 1, mins };
  if (!heat) return { liv: 'ridotta', regola: 5, mins };
  const soglia = p.maxKm > 100 ? 100 : 20;
  const back = p.people.find(x => x.km < soglia && x.r[0] < x.r[1] && x.r[1] < x.r[2] && x.r[2] - x.r[0] >= 1);
  if (back) return { liv: 'normale', regola: 2, mins, chi: back.name, km: back.km, soglia };
  if (p.people.every(x => x.km <= 5) && mins < 180) return { liv: 'normale', regola: 3, mins };
  const fredda = Math.min(...st.zones.map(z => z.temp));
  if (mins >= DAY && p.people.every(x => x.km > 100) && p.standby && fredda > 16) return { liv: 'standby', regola: 4, mins };
  return { liv: 'ridotta', regola: 5, mins };
}
const vuotaAttiva = st => st.auto.vuota && st.presNow && (st.presNow.liv === 'ridotta' || st.presNow.liv === 'standby');
function presStep(st, t, quiet) {
  const p = st.pres;
  const target = { vicino: [9, 3.5], lontano: [142, 118], rientro: [0, 0], casa: [0, 0] }[p.mode];
  p.people.forEach((x, i) => {
    const tg = target[i];
    const v = p.mode === 'rientro' ? 0.85 : p.mode === 'lontano' ? 1.6 : 0.5;
    x.km = x.km > tg ? Math.max(tg, x.km - v) : Math.min(tg, x.km + v);
    if (p.mode === 'vicino') x.km = Math.max(0.3, x.km + rnd(0.15));
    if (minOf(t) % 5 === 0) x.r = [Math.round(x.km * 10) / 10, x.r[0], x.r[1]];
  });
  p.maxKm = Math.max(p.maxKm, ...p.people.map(x => x.km));
  if (p.mode === 'rientro' && p.people.every(x => x.km <= 0.05)) {
    p.mode = 'casa'; p.away = false; p.maxKm = 0;
    if (!quiet) addLog(st, 'Rientro a casa: zone e ventilazione tornano come all\'uscita', 'knx', 'Gateway KNX per le zone, Modbus TCP per la ventilazione');
  }
  const r = presRule(st, t);
  if (r.regola !== p.rule && !quiet && st.auto.vuota && r.regola > 1) addLog(st, `Casa vuota, regola ${r.regola}: zone in ${r.liv === 'normale' ? 'Normale' : r.liv === 'standby' ? 'Standby' : 'Ridotta'}`, 'knx', 'Gateway KNX, livello di zona');
  p.rule = r.regola; st.presNow = r;
}

function spInfo(st, z, t = st.t) {
  const heat = st.season === 'heat';
  if (st.global === 'vacanza') return heat ? { v: 15, src: 'vacanza' } : { v: null, src: 'vacanza' };
  if (st.global === 'standby') return { v: null, src: 'standby-casa' };
  if (st.global === 'ridotta') return { v: heat ? z.eco : z.ecoC, src: 'ridotta-casa' };
  if (z.level === 'standby') return { v: null, src: 'standby' };
  if (vuotaAttiva(st) && (z.level === 'normale' || z.level === 'programma')) return st.presNow.liv === 'standby' ? { v: null, src: 'vuota-standby' } : { v: heat ? z.eco : z.ecoC, src: 'vuota' };
  if (z.level === 'normale') return { v: heat ? z.comfort : z.comfortC, src: 'normale' };
  if (z.level === 'ridotta') return { v: heat ? z.eco : z.ecoC, src: 'ridotta' };
  if (z.override && t < z.override.until) return { v: z.override.v, src: 'manuale', end: z.override.until };
  const s = schedAt(st, grp(st, z.group), t);
  const base = heat ? z.eco : z.ecoC;
  if (s.v === null) return { v: base, src: 'programma', kind: 'base', end: s.end };
  return { v: heat ? s.v : z.comfortC, src: 'programma', kind: s.kind, end: s.end };
}

function vmcCalc(st, t = st.t) {
  const v = st.vmc, m = minOf(t), parts = [];
  if (v.mode !== 'Auto') { const fixed = { Casa: 30, Notte: 20, Fuori: 0, Boost: 70 }[v.mode]; return { pct: t < v.boostUntil ? 70 : fixed, parts: [{ k: 'modo', v: fixed }], win: 'modo' }; }
  if (st.auto.vuota && st.pres.away && awayMin(st, t) >= 30) return { pct: 0, parts: [{ k: 'vuota', v: 0 }], win: 'vuota' };
  const notte = m >= H(22.5) || m < H(6.5), base = notte ? 20 : 30;
  const n = st.pres.away ? 0 : st.persone, pers = clamp(5 * (n - 1), 0, 15);
  const zs = st.zones.filter(z => !z.id.startsWith('bagno')), rh = Math.max(...zs.map(z => z.hum));
  const tin = st.zones.reduce((a, z) => a + z.temp, 0) / st.zones.length, hin = st.zones.reduce((a, z) => a + z.hum, 0) / st.zones.length, out = outAt(st, t);
  const secca = gkg(out, outRH(st)) < gkg(tin, hin) - 0.5, guard = st.season !== 'heat' && out > tin + 1;
  const umid = rh > 58 && secca && !guard ? clamp(30 + (rh - 58) * 4, 30, 60) : 0;
  const doccia = st.auto.doccia && t < v.boostUntil ? 70 : 0;
  parts.push({ k: 'base', v: base, notte }, { k: 'persone', v: pers, n }, { k: 'umid', v: umid, rh, secca, guard }, { k: 'doccia', v: doccia });
  const cand = [['base', base + pers], ['umid', umid], ['doccia', doccia]].sort((a, b) => b[1] - a[1]);
  return { pct: cand[0][1], parts, win: cand[0][0] };
}
const vmcPct = (st, t = st.t) => vmcCalc(st, t).pct;
function maxDew(st) { return Math.max(...st.zones.map(z => dew(z.temp, z.hum))); }
const CUCINA = [0, 0, 0, 0, 0, 0, 0.1, 0.35, 0.2, 0, 0, 0.1, 0.55, 0.4, 0.05, 0, 0, 0.05, 0.3, 0.75, 0.6, 0.15, 0, 0];
const ALTRO = [0.05, 0.03, 0.03, 0.03, 0.03, 0.05, 0.15, 0.25, 0.2, 0.15, 0.15, 0.15, 0.15, 0.15, 0.15, 0.15, 0.2, 0.3, 0.4, 0.4, 0.45, 0.4, 0.25, 0.1];
const casaLoad = h => ({ base: 0.22, cucina: CUCINA[h], altro: ALTRO[h] });

function step(st, quiet) {
  const t = st.t, out = outAt(st, t), heat = st.season === 'heat';
  SEASON = st.season;
  if (minOf(t) === 0 && st.day) { st.days.push(st.day); if (st.days.length > 31) st.days.shift(); st.day = newDay(); st.pdc.starts = 0; st.pdc.runs = []; }
  presStep(st, t, quiet);
  const vp = vmcPct(st, t);
  for (const z of st.zones) {
    if (z.override && t >= z.override.until) delete z.override;
    const sp = spInfo(st, z, t).v;
    if (sp === null) z.active = false;
    else if (heat) z.active = z.active ? z.temp < sp + 0.1 : z.temp < sp - 0.2;
    else z.active = z.active ? z.temp > sp - 0.1 : z.temp > sp + 0.2;
    const pull = 0.0003 * (out - z.temp) + (z.id.startsWith('bagno') ? 0.0004 : 0);
    const drive = z.active && st.pdc.run && !st.pdc.defrost ? (heat ? 0.022 : -0.019) : 0;
    z.temp += drive + pull + rnd(0.002);
    const humBase = (z.h0 || 50) + (heat ? 0 : 8) - (z.active && !heat ? 5 : 0) - vp * 0.03;
    z.hum += (humBase - z.hum) * (z.hum > humBase + 6 ? 0.02 : 0.002) + rnd(0.08);
    if (minOf(t) % 15 === 0) {
      z.hist = z.hist || [];
      z.hist.push([t, Math.round(z.temp * 100) / 100, sp, Math.round(z.hum * 10) / 10]);
      if (z.hist.length > 97) z.hist.shift();
    }
  }
  // ventilazione dopo la doccia
  if (st.auto.doccia && !quiet) {
    for (const z of st.zones.filter(x => x.id.startsWith('bagno'))) {
      const prev = z.hist && z.hist.length ? z.hist[z.hist.length - 1][3] : z.hum;
      if (z.hum - prev >= 5 && t >= st.vmc.boostUntil && st.vmc.mode === 'Auto') {
        st.vmc.boostUntil = wmod(t + 20);
        addLog(st, `Ventilazione al 70% per 20 minuti: umidità di ${z.name} da ${n0(prev)}% a ${n0(z.hum)}%`, 'modbus', 'Modbus TCP, velocità delle unità di ventilazione');
      }
    }
  }
  // pompa di calore
  const p = st.pdc, act = st.zones.filter(z => z.active).length;
  if (act > 0) { if (!p.run) { p.run = true; p.starts++; p.runMin = 0; } p.runMin++; p.idle = 0; }
  else if (p.run && p.runMin < 6) p.runMin++;
  else { if (p.run) { p.runs.push(p.runMin); if (p.runs.length > 60) p.runs.shift(); } p.run = false; p.idle++; }
  p.defrost = p.run && heat && out < 6 && p.runMin % 55 >= 51 ? 1 : 0;
  const md = maxDew(st);
  const twT = heat ? 28.5 + act * 0.6 + Math.max(0, 6 - out) * 0.35 : Math.max(17.5, md + 0.5);
  p.twT = twT;
  p.tw += p.run ? (twT - p.tw) * 0.12 : ((st.zones.reduce((a, z) => a + z.temp, 0) / st.zones.length) - p.tw) * 0.02;
  if (p.defrost) p.tw -= 0.25;
  p.circ = (p.run || p.idle < 20) ? 92 : 0;
  p.flow = p.circ ? 20.4 + rnd(0.3) : 0;
  const Qd = p.run ? (0.9 + act * 0.55) * (heat ? 1 : 0.85) : 0;
  p.dT = p.run ? Qd / (p.flow / 60 * 4.186) : 0.1;
  p.Q = p.defrost ? -1.4 : Qd;
  p.cop = heat ? clamp(2.1 + 0.1 * (out + 10) - 0.05 * (p.tw - 30), 1.6, 5.5) : clamp(4.6 - 0.08 * (out - 25) + 0.1 * (p.tw - 18), 2, 6.5);
  p.elec = p.run ? (p.defrost ? 1.25 : Qd / p.cop) + 0.05 : (p.circ ? 0.06 : 0.012);
  p.comp = p.run ? (p.defrost ? 85 : clamp(Qd / 6 * 100, 22, 100)) : 0;
  p.fan = p.run && !p.defrost ? clamp(35 + p.comp * 0.55, 0, 100) : 0;
  p.tin = heat ? p.tw - p.dT : p.tw + p.dT;
  if (p.run) {
    p.evap = heat ? out - 7 : p.tw - 6; p.cond = heat ? p.tw + 5 : out + 9;
    if (p.defrost) { const x = p.evap; p.evap = p.cond - 20; p.cond = x + 28; }
    p.hp = psat(p.cond); p.lp = psat(p.evap); p.asp = p.evap + 6; p.scar = p.cond + 26;
    p.hours += 1 / 60;
  } else {
    const eq = psat(out); p.hp = (p.hp || eq) + (eq - (p.hp || eq)) * 0.2; p.lp = (p.lp || eq) + (eq - (p.lp || eq)) * 0.2;
    p.evap = out; p.cond = out; p.asp = out + 1; p.scar = Math.max(out + 2, (p.scar || out) - 0.6);
  }
  // energia
  const h = Math.floor(minOf(t) / 60), cl = casaLoad(h);
  const vmcKw = st.vmc.units.length * (0.008 + 0.0012 * vp);
  const house = cl.base + cl.cucina + cl.altro + p.elec + vmcKw + rnd(0.04);
  const pv = pvAt(t) * (1 + rnd(0.04));
  const e = (pv - house) / 60;
  if (e > 0) { const c = Math.min(e, (BATT - st.soc) / 0.92, 3 / 60); st.soc += c * 0.92; st.day.exp += e - c; }
  else { const d = Math.min(-e, Math.max(0, st.soc - 1), 3 / 60); st.soc -= d; st.day.imp += -e - d; }
  st.day.house += house / 60; st.day.pv += pv / 60; st.day.pdcE += p.elec / 60; st.day.pdcT += Math.max(0, p.Q) / 60;
  st.day.vmc += vmcKw / 60; st.day.cucina += cl.cucina / 60; st.day.altro += (cl.base + cl.altro) / 60;
  st.now = { house, pv, net: pv - house };
  const A = st.a15 || (st.a15 = { n: 0, house: 0, pv: 0, elec: 0, Q: 0 });
  A.n++; A.house += house; A.pv += pv; A.elec += p.elec; A.Q += Math.max(0, p.Q);
  if (minOf(t) % 15 === 0) { st.eh.push([t, A.house / A.n, A.pv / A.n, st.soc, A.elec / A.n, p.tw, A.Q / A.n]); if (st.eh.length > 97) st.eh.shift(); st.a15 = null; }
  // calendario della web app
  for (const g of st.groups) {
    const s = schedAt(st, g, t), key = s.v === null ? 'base' : `${s.kind}:${s.v}`;
    if (st.lastSched[g.id] !== undefined && st.lastSched[g.id] !== key && !quiet) {
      const zs = st.zones.filter(z => z.group === g.id && z.level === 'programma' && st.global === 'normale' && !vuotaAttiva(st));
      if (zs.length) addLog(st, `Programma «${g.name}»: ${zs.map(z => `${z.name} ${n1(spInfo(st, z, t).v)} °C`).join(', ')}`, 'knx', 'Calendario della web app → gateway KNX, setpoint di zona');
    }
    st.lastSched[g.id] = key;
  }
  st.vmc.units.forEach(u => { if (vp > 0) { u.hours += 1 / 60; u.filtro = Math.max(0, u.filtro - 0.000004 * vp); } });
  st.t = wmod(t + 1);
}

function presim(st) {
  SEASON = st.season;
  const target = st.t;
  st.t = wmod(target - DAY);
  st.zones.forEach(z => { z.hist = []; z.temp -= 0.6; });
  st.eh = [];
  for (let i = 0; i < DAY; i++) step(st, true);
}

function plant(st) {
  const act = st.zones.filter(z => z.active).length, p = st.pdc;
  return { act, out: outAt(st, st.t), mandata: p.tw, ritorno: p.tin, valvola: act && p.run ? clamp(Math.round(18 + act * 10), 0, 100) : 0, pompa: act > 0 && p.run };
}
function pdcState(st) { const p = st.pdc; return p.defrost ? 'sbrinamento' : p.run ? 'marcia' : p.circ ? 'pausa' : 'ferma'; }
const PDC_LBL = { marcia: 'In marcia', pausa: 'In pausa', ferma: 'Ferma', sbrinamento: 'Sbrinamento' };

/* ---------- energia: confronto e previsione ---------- */
function energyDay(st, share, d = dayOf(st.t)) {
  const pv = [];
  for (let h = 0; h < 24; h++) { let s = 0; for (let q = 0; q < 4; q++) s += pvAt(d * DAY + h * 60 + q * 15 + 7) / 4; pv.push(s); }
  const casa = Array.from({ length: 24 }, (_, h) => 0.22 + CUCINA[h] + ALTRO[h] + 0.07);
  const classic = Array.from({ length: 24 }, (_, h) => (h >= 6 && h <= 8) ? 1.3 : (h >= 17 && h <= 22) ? 1.0 : 0.15);
  const solar = classic.slice();
  const f = 0.42 * share; let moved = 0;
  for (let h = 0; h < 24; h++) if ((h >= 6 && h <= 8) || (h >= 17 && h <= 22)) { const x = (classic[h] - 0.15) * f; solar[h] -= x; moved += x; }
  const sunH = pv.map(x => Math.max(0, x - 0.9)), sunTot = sunH.reduce((a, b) => a + b, 0) || 1;
  for (let h = 0; h < 24; h++) solar[h] += moved * 1.05 * sunH[h] / sunTot;
  const sim = heatArr => {
    let soc = 3, imp = 0, exp = 0;
    for (let h = 0; h < 24; h++) {
      const net = pv[h] - casa[h] - heatArr[h];
      if (net > 0) { const c = Math.min(net, (BATT - soc) / 0.92, 3); soc += c * 0.92; exp += net - c; }
      else { const dsc = Math.min(-net, soc, 3); soc -= dsc; imp += -net - dsc; }
    }
    const pvT = pv.reduce((a, b) => a + b, 0);
    return { imp, exp, auto: pvT ? (pvT - exp) / pvT : 0, cost: imp * st.price - exp * EXPORT_PRICE };
  };
  return { pv, casa, classic, solar, A: sim(classic), B: sim(solar) };
}
function solarShare(st) { return st.zones.filter(z => grp(st, z.group).solar).length / st.zones.length; }
function forecast(st) {
  const res = [];
  for (let i = 0; i < 5; i++) {
    const d = (dayOf(st.t) + i) % 7, base = d * DAY;
    let tmin = 99, tmax = -99, pv = 0;
    for (let m = 0; m < DAY; m += 30) { const o = outAt(st, base + m); tmin = Math.min(tmin, o); tmax = Math.max(tmax, o); pv += pvAt(base + m + 7) / 2; }
    const tm = (tmin + tmax) / 2, heat = st.season === 'heat';
    const pdcE = heat ? Math.max(0, 18.5 - tm) * 1.15 : Math.max(0, tm - 22) * 1.1;
    const casa = 24 * 0.29 + CUCINA.reduce((a, b) => a + b, 0) + ALTRO.reduce((a, b) => a + b, 0);
    const need = pdcE + casa, self = Math.min(pv * 0.92, need, pv * 0.6 + BATT * 0.7);
    const imp = Math.max(0, need - self), exp = Math.max(0, pv - self - 0.5);
    res.push({ d, i, tmin, tmax, pv, pdcE, imp, cost: imp * st.price - exp * EXPORT_PRICE, cloud: CLOUD[d] });
  }
  return res;
}
function monthTot(st) {
  const all = st.days.concat([st.day]);
  const s = k => all.reduce((a, x) => a + (x[k] || 0), 0);
  return { house: s('house'), pv: s('pv'), imp: s('imp'), exp: s('exp'), pdcE: s('pdcE'), pdcT: s('pdcT'), n: all.length };
}

/* ---------- stato, salvataggio, registro ---------- */
let S;
try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
if (!S || S.v !== 3) S = defaults();
SEASON = S.season;
let saveT = 0;
function save(now) { if (now || Date.now() - saveT > 4000) { saveT = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} } }
function addLog(st, txt, ch, chTxt) { st.log.unshift({ t: st.t, txt, ch, chTxt }); if (st.log.length > 40) st.log.length = 40; }
function cmd(txt, ch, chTxt) { addLog(S, txt, ch, chTxt); save(true); toast(`${T.toastComando} ${chTxt}.`); }

/* ---------- icone ---------- */
const sv = (p, f) => `<svg viewBox="0 0 24 24" fill="${f ? 'currentColor' : 'none'}" stroke="${f ? 'none' : 'currentColor'}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const I = {
  casa: sv('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-5h4v5"/>'),
  prog: sv('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M7 14h4M7 17h7"/>'),
  pdc: sv('<rect x="3" y="4" width="18" height="14" rx="2.5"/><circle cx="9" cy="11" r="3.6"/><path d="M9 7.4v7.2M5.4 11h7.2"/><path d="M15.5 8h2.5M15.5 11h2.5M15.5 14h2.5M6 21h3M15 21h3"/>'),
  sole: sv('<circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>'),
  prev: sv('<path d="M7 18a4.5 4.5 0 1 1 .9-8.9A6 6 0 0 1 19.5 11 3.5 3.5 0 0 1 18 18z"/><path d="M8 21l1-1.5M12 21l1-1.5M16 21l1-1.5"/>'),
  vmc: sv('<path d="M3 8h11a3 3 0 1 0-3-3"/><path d="M3 12h16a3 3 0 1 1-3 3"/><path d="M3 16h7"/>'),
  imp: sv('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'),
  int: sv('<rect x="3" y="3" width="7" height="6" rx="1.5"/><rect x="14" y="15" width="7" height="6" rx="1.5"/><rect x="3" y="15" width="7" height="6" rx="1.5"/><path d="M6.5 9v6M10 18h4M6.5 12h11v3"/>'),
  auto: sv('<path d="M12 3v3M12 18v3M3 12h3M18 12h3"/><circle cx="12" cy="12" r="5"/><path d="M10 12l1.5 1.5L14.5 10"/>'),
  altro: sv('<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>', true),
  drop: '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" style="vertical-align:-1px"><path d="M12 2.5s-6.5 7.4-6.5 12A6.5 6.5 0 0 0 12 21a6.5 6.5 0 0 0 6.5-6.5C18.5 9.9 12 2.5 12 2.5z" opacity=".55"/></svg>',
  play: '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M4 2.5v11l9-5.5z"/></svg>',
  pause: '<svg viewBox="0 0 16 16" fill="currentColor"><rect x="3.5" y="2.5" width="3" height="11" rx="1"/><rect x="9.5" y="2.5" width="3" height="11" rx="1"/></svg>'
};
function wxIcon(c, size = 34) {
  const sun = '<circle cx="12" cy="11" r="4.5" fill="#f2b134"/><g stroke="#f2b134" stroke-width="1.8" stroke-linecap="round"><path d="M12 2.5v2M12 17.5v2M3.5 11h2M18.5 11h2M6 5l1.4 1.4M16.6 15.6 18 17M6 17l1.4-1.4M16.6 6.4 18 5"/></g>';
  const cloud = (x, y, f) => `<path transform="translate(${x} ${y})" d="M6 17a4 4 0 1 1 .8-7.9A5.3 5.3 0 0 1 17 10.5 3.2 3.2 0 0 1 16 17z" fill="${f}"/>`;
  const body = c >= 0.75 ? sun : c >= 0.55 ? sun + cloud(3, 3, '#d9dde5') : cloud(0, 0, '#c3c9d4') + cloud(4, 3, '#dfe3ea');
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" style="vertical-align:middle">${body}</svg>`;
}
const NAV = [['casa', 'Casa', 'casa'], ['programma', 'Programma', 'prog'], ['automazioni', 'Automazioni', 'auto'], ['pdc', 'Pompa di calore', 'pdc'], ['energia', 'Energia', 'sole'], ['previsione', 'Previsione', 'prev'], ['ventilazione', 'Ventilazione', 'vmc'], ['impianto', 'Impianto', 'imp'], ['integrazione', 'Integrazione', 'int']];
const MOB = ['casa', 'automazioni', 'pdc', 'energia'];
$('#nav').innerHTML = NAV.map(([r, l, ic]) => `<a href="#/${r}" data-r="${r}" class="${MOB.includes(r) ? 'mob' : 'desk'}"><i class="ic">${I[ic]}</i><span>${r === 'pdc' ? '<span class="dl">Pompa di calore</span><span class="ds">Pompa</span>' : r === 'automazioni' ? '<span class="dl">Automazioni</span><span class="ds">Automazioni</span>' : l}</span></a>`).join('') +
  `<a href="#" id="navAltro" class="mob altro" aria-haspopup="dialog"><i class="ic">${I.altro}</i><span>Altro</span></a>`;
$('#demoPill').innerHTML = `<span class="dl">${esc(T.ribbon)}</span><span class="ds">${esc(T.ribbonCorto)}</span>`;
$('#sideDemo').innerHTML = `<b>${esc(T.ribbon)}</b><br>${esc(T.sideDemo)}`;

/* ---------- grafici ---------- */
function chartW(k, pad = 0) { const el = document.querySelector(`[data-live^="${k}"]`); return Math.max(300, Math.round(((el && el.clientWidth) || 360) - pad)); }
function spark(z) {
  const h = (z.hist || []).slice(-48); if (h.length < 2) return '';
  const vs = h.map(p => p[1]), mid = (Math.min(...vs) + Math.max(...vs)) / 2, half = Math.max(1, (Math.max(...vs) - Math.min(...vs)) / 2 + 0.2), lo = mid - half, hi = mid + half;
  const pts = vs.map((v, i) => `${(i / (vs.length - 1) * 100).toFixed(1)},${(24 - (v - lo) / (hi - lo) * 22).toFixed(1)}`).join(' ');
  const c = z.active ? (S.season === 'heat' ? 'var(--warm)' : 'var(--cool)') : '#9aa1ae';
  return `<svg class="spark" viewBox="0 0 100 26" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${c}" stroke-width="1.8" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`;
}
function niceStep(x) { const p = Math.pow(10, Math.floor(Math.log10(x || 1))), m = x / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; }
const fmtAx = (v, st) => st < 1 ? n1(v) : n0(v);
// grafico a linee su uno storico di righe [t, ...]; series: {i, color, dash, w, area, axis}
function lineChart(key, hist, series, o = {}) {
  if (hist.length < 2) return '';
  const W = chartW(key), Hh = o.h || (innerWidth < 600 ? 170 : 200), L = 34, R = o.right ? 36 : 6, Tp = 12, B = 22;
  const t1 = hist[hist.length - 1][0], t0 = hist[0][0], span = (t1 - t0) || DAY;
  const x = t => L + (t - t0) / span * (W - L - R);
  const rng = ax => {
    const vs = []; series.filter(s => (s.axis || 'l') === ax).forEach(s => hist.forEach(p => { const v = p[s.i]; if (v !== null && v !== undefined) vs.push(v); }));
    if (!vs.length) return [0, 1, 0.5];
    let lo = Math.min(...vs), hi = Math.max(...vs);
    if (o.zero && ax === 'l') lo = Math.min(0, lo);
    if (o.zeroR && ax === 'r') lo = Math.min(0, lo);
    if (hi - lo < 1) { hi += 0.5; lo -= 0.5; }
    const st = niceStep((hi - lo) / 4); return [Math.floor(lo / st) * st, Math.ceil(hi / st) * st, st];
  };
  const LR = rng('l'), RR = o.right ? rng('r') : null;
  const y = (v, ax) => { const [a, b] = ax === 'r' ? RR : LR; return Tp + (1 - (v - a) / (b - a)) * (Hh - Tp - B); };
  let g = '';
  if (o.sun) for (let i = 0; i < hist.length - 1; i++) if (pvAt(hist[i][0]) >= SOLE_SOGLIA) g += `<rect x="${x(hist[i][0]).toFixed(1)}" y="${Tp}" width="${(x(hist[i + 1][0]) - x(hist[i][0]) + 0.5).toFixed(1)}" height="${Hh - Tp - B}" fill="#fdf0cf"/>`;
  for (let v = LR[0]; v <= LR[1] + 1e-9; v += LR[2]) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#eceef2"/><text x="${L - 6}" y="${y(v) + 4}" font-size="11" text-anchor="end" fill="#8a91a0">${fmtAx(v, LR[2])}${o.unitL || ''}</text>`;
  if (RR) for (let v = RR[0]; v <= RR[1] + 1e-9; v += RR[2]) g += `<text x="${W - R + 5}" y="${y(v, 'r') + 4}" font-size="11" fill="#8a91a0">${fmtAx(v, RR[2])}${o.unitR || ''}</text>`;
  for (let k = 0; k <= 4; k++) { const tt = t0 + k * span / 4; g += `<text x="${x(tt)}" y="${Hh - 6}" font-size="11" text-anchor="${k === 0 ? 'start' : k === 4 ? 'end' : 'middle'}" fill="#8a91a0">${o.days && k % 2 === 0 ? (k === 0 ? 'oggi' : k === 2 ? 'domani' : '') + ' ' : ''}${hm2(Math.round(tt / 15) * 15)}</text>`; }
  for (const s of series) {
    let d = '', open = false, first = null, last = null;
    hist.forEach(p => { const v = p[s.i]; if (v === null || v === undefined) { open = false; return; } const X = x(p[0]).toFixed(1); d += `${open ? 'L' : 'M'}${X},${y(v, s.axis).toFixed(1)} `; open = true; if (first === null) first = X; last = X; });
    if (s.area) { const y0 = y(Math.max(s.axis === 'r' ? RR[0] : LR[0], 0), s.axis).toFixed(1); g += `<path d="${d} L${last},${y0} L${first},${y0} Z" fill="${s.area}" stroke="none"/>`; }
    g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.w || 2.2}" ${s.dash ? `stroke-dasharray="${s.dash}"` : ''} stroke-linejoin="round"/>`;
  }
  if (o.now) { const X = x(o.now); g += `<line x1="${X}" x2="${X}" y1="${Tp}" y2="${Hh - B}" stroke="#1d2330" stroke-width="1.2" opacity=".45"/>`; }
  return `<svg class="chart" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${esc(o.label || '')}">${g}</svg>`;
}
const chart24 = z => lineChart('zchart', z.hist || [], [{ i: 2, color: '#1d2330', dash: '5 4', w: 1.6 }, { i: 1, color: 'var(--warm)', w: 2.6 }], { sun: true, unitL: '°', label: 'Temperatura e setpoint delle ultime 24 ore' });
function energyChart(E) {
  const W = chartW('ecmp'), Hh = innerWidth < 600 ? 190 : 220, L = 30, R = 6, Tp = 22, B = 22, n = 24;
  const mx = Math.ceil(Math.max(...E.pv, ...E.classic.map((v, i) => v + E.casa[i]), ...E.solar.map((v, i) => v + E.casa[i])) + 0.3);
  const bw = (W - L - R) / n, y = v => Tp + (1 - v / mx) * (Hh - Tp - B);
  let g = '';
  for (let v = 0; v <= mx; v++) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#eceef2"/><text x="${L - 6}" y="${y(v) + 4}" font-size="11" text-anchor="end" fill="#8a91a0">${v}</text>`;
  E.pv.forEach((v, i) => { if (v > 0.01) g += `<rect x="${(L + i * bw + 2).toFixed(1)}" y="${y(v).toFixed(1)}" width="${(bw - 4).toFixed(1)}" height="${(y(0) - y(v)).toFixed(1)}" rx="3" fill="#f6cf74"/>`; });
  for (let k = 0; k <= 24; k += 6) g += `<text x="${L + k * bw}" y="${Hh - 6}" font-size="11" text-anchor="${k === 24 ? 'end' : 'middle'}" fill="#8a91a0">${k}</text>`;
  const line = (arr, c, dash) => `<path d="${arr.map((v, i) => `${i ? 'L' : 'M'}${(L + i * bw + bw / 2).toFixed(1)},${y(v + E.casa[i]).toFixed(1)}`).join(' ')}" fill="none" stroke="${c}" stroke-width="2.4" ${dash ? 'stroke-dasharray="6 4"' : ''} stroke-linejoin="round"/>`;
  const nowX = L + (minOf(S.t) / 60) * bw;
  return `<svg class="chart" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Produzione del fotovoltaico e consumi stimati, ora per ora">${g}${line(E.classic, '#8a91a0', true)}${line(E.solar, 'var(--warm)')}<line x1="${nowX}" x2="${nowX}" y1="${Tp}" y2="${Hh - B}" stroke="#1d2330" stroke-width="1.2" opacity=".5"/><text x="${L - 6}" y="11" font-size="10" text-anchor="end" fill="#8a91a0">kW</text></svg>`;
}

/* ---------- testi dinamici ---------- */
function srcPhrase(r) {
  const v = `${n1(r.v)} °C`;
  switch (r.src) {
    case 'manuale': return `la modifica manuale vuole ${v} fino alle ${hm(r.end)}`;
    case 'programma': return r.kind === 'sole' ? `il programma col sole vuole ${v} fino alle ${hm(r.end)}` : `il programma vuole ${v} fino alle ${hm(r.end)}`;
    case 'normale': return `il livello Normale vuole ${v}`;
    case 'ridotta': return `il livello Ridotta vuole ${v}`;
    case 'ridotta-casa': return `la casa è in Ridotta e la zona vuole ${v}`;
    case 'vuota': return `la casa è vuota e la zona è in Ridotta a ${v}`;
    case 'vuota-standby': return 'la casa è vuota da più di 24 ore e la zona è in Standby';
    default: return '';
  }
}
function nextPhrase(z, r) {
  if (r.src !== 'programma' && r.src !== 'manuale') return '';
  const n = spInfo(S, z, r.end);
  if (n.v === null) return '';
  return ` Alle ${hm(r.end)} passa a ${n1(n.v)} °C${n.kind === 'sole' ? ' col sole' : ''}.`;
}
function why(z) {
  const r = spInfo(S, z), heat = S.season === 'heat';
  if (r.src === 'vacanza') return heat ? 'La casa è in Vacanza e la zona tiene 15 °C.' : 'La casa è in Vacanza: in raffrescamento la zona resta ferma.';
  if (r.src === 'standby-casa') return 'La casa è in Standby: la zona non scalda e non raffresca.';
  if (r.src === 'standby') return 'La zona è in Standby: non scalda e non raffresca.';
  if (r.src === 'vuota-standby') return 'Tutti sono lontani da più di 24 ore: la zona è in Standby e torna in Ridotta se una stanza scende a 16 °C.';
  const d = Math.abs(r.v - z.temp), p = srcPhrase(r);
  let s;
  if (z.active) s = heat ? `Sta scaldando perché ${p} e mancano ${n1(d)} °C.` : `Sta raffrescando perché ${p} e la stanza è ${n1(d)} °C sopra.`;
  else if (heat && z.temp > r.v + 0.3) s = `È sopra il setpoint: ${p}. Il riscaldamento resta fermo finché la temperatura non scende.`;
  else if (!heat && z.temp < r.v - 0.3) s = `È sotto il setpoint: ${p}. Il raffrescamento resta fermo.`;
  else s = `È in temperatura: ${p}.`;
  return cap(s) + nextPhrase(z, r);
}
function tileHtml(z) {
  const r = spInfo(S, z), heat = S.season === 'heat';
  const lv = S.global !== 'normale' ? S.global : (r.src === 'vuota' ? 'ridotta' : r.src === 'vuota-standby' ? 'standby' : z.level);
  const act = z.active ? `<span class="act">${heat ? 'scalda' : 'raffresca'}</span>` : '';
  return {
    c: 'tile' + (z.active ? (heat ? ' heat' : ' cool') : ''),
    h: `<div class="zn"><span>${esc(z.name)}</span>${act}</div>
      <div class="tt">${n1(z.temp)}°<small> → ${r.v === null ? '–' : n1(r.v)}</small></div>
      <div class="m"><span>${I.drop} ${n0(z.hum)}%</span><span class="lvl ${lv}">${LIV[lv]}</span></div>${spark(z)}`
  };
}
function sunText() {
  const w = sunWindow(dayOf(S.t));
  if (S.season !== 'heat') return '';
  if (!w) return 'Oggi la previsione indica poco sole e i programmi seguono le fasce normali.';
  const gs = S.groups.filter(g => g.solar).map(g => `«${g.name}»`);
  const who = gs.length ? (gs.length === 1 ? `il gruppo ${gs[0]} alza` : `i gruppi ${gs.join(' e ')} alzano`) : null;
  return who ? `Oggi il sole è previsto tra le ${hm(w.s)} e le ${hm(w.e)}: ${who} la temperatura in quelle ore e accumula${gs.length > 1 ? 'no' : ''} calore nel pavimento.`
    : `Oggi il sole è previsto tra le ${hm(w.s)} e le ${hm(w.e)}. Con «Anticipa col sole», nella schermata Programma, un gruppo può usare quelle ore per scaldare.`;
}
function pdcWhy() {
  const p = S.pdc, st = pdcState(S), act = S.zones.filter(z => z.active).length, heat = S.season === 'heat';
  if (st === 'marcia') return `Produce acqua a ${n1(p.tw)} °C per ${act} ${act === 1 ? 'zona' : 'zone'}.`;
  if (st === 'sbrinamento') return 'Scioglie il ghiaccio sulla batteria esterna; lo sbrinamento dura pochi minuti.';
  if (st === 'pausa') return 'È tra due cicli: il compressore è fermo e il circolatore continua a girare.';
  return `Nessuna zona chiede ${heat ? 'calore' : 'freddo'}: compressore e circolatore sono fermi.`;
}
function prevAdvice(F) {
  if (S.season !== 'heat') return '';
  const worst = F.slice(1).reduce((a, b) => (b.pdcE - b.pv * 0.4 > a.pdcE - a.pv * 0.4 ? b : a));
  const prev = F[worst.i - 1];
  return `${GIORNI[worst.d]} è il giorno più freddo e con meno sole (${n1(worst.tmin)} °C di minima, ${n1(worst.pv)} kWh dal fotovoltaico): la web app anticipa il riscaldamento nelle ore di sole di ${prev.i === 0 ? 'oggi' : GIORNI[prev.d].toLowerCase()}.`;
}

/* ---------- automazioni ---------- */
function presCard(full) {
  const p = S.pres, r = S.presNow || {}, mins = awayMin(S);
  const rows = p.people.map(x => {
    const dir = x.r[0] < x.r[1] - 0.05 ? 'si avvicina' : x.r[0] > x.r[1] + 0.05 ? 'si allontana' : 'fermo';
    const eta = p.mode === 'rientro' && x.km > 0.1 ? ` · a casa tra circa ${n0(x.km / 0.85)} min` : '';
    return [esc(x.name), x.km < 0.1 ? 'a casa' : `a ${n1(x.km)} km · ${dir}${eta}`];
  });
  let st;
  if (!p.away) st = `In casa ${S.persone === 1 ? 'c\'è 1 persona' : `ci sono ${S.persone} persone`} e le zone seguono i loro livelli.`;
  else if (!S.auto.vuota) st = 'La casa è vuota, ma l\'automazione «Clima a casa vuota» è spenta.';
  else if (r.regola === 1) st = `La casa è vuota da ${mins} minuti: fra ${30 - mins} minuti la web app decide il livello delle zone.`;
  else if (r.regola === 2) st = `${r.chi} sta tornando ed è a ${n1(r.km)} km: le zone tornano in Normale, così la casa sarà in temperatura al suo arrivo.`;
  else if (r.regola === 3) st = 'Tutti sono entro 5 km da meno di 3 ore: le zone restano come all\'uscita.';
  else if (r.regola === 4) st = 'Tutti sono oltre 100 km da più di 24 ore: le zone sono in Standby.';
  else st = `La casa è vuota da ${mins >= 120 ? n0(mins / 60) + ' ore' : mins + ' minuti'}: le zone sono in Ridotta e la ventilazione è spenta.`;
  const sc = [['casa', 'In casa'], ['vicino', 'Fuori, vicino'], ['lontano', 'Lontano, oltre 100 km'], ['rientro', 'Rientro']];
  return `${kv(rows)}<p class="small" style="margin:10px 0 0"><b>${r.regola && p.away ? `Regola ${r.regola}. ` : ''}</b>${esc(st)}</p>
    ${full ? `<div class="seg wrap" role="group" aria-label="Scenario di presenza" style="margin-top:12px">${sc.map(([k, l]) => `<button type="button" data-act="presmode" data-v="${k}" class="${p.mode === k ? 'on' : ''}" aria-pressed="${p.mode === k}">${l}</button>`).join('')}</div>` : ''}`;
}
function finestreHtml() {
  const z = S.zones, tin = z.reduce((a, x) => a + x.temp, 0) / z.length, hin = z.reduce((a, x) => a + x.hum, 0) / z.length;
  const out = outAt(S, S.t), ho = outRH(S), gi = gkg(tin, hin), go = gkg(out, ho), heat = S.season === 'heat';
  const humid = z.filter(x => x.hum >= 62).sort((a, b) => b.hum - a.hum)[0];
  const rain = CLOUD[dayOf(S.t)] < 0.45;
  let v, cls;
  if (rain) { v = 'Per oggi è prevista pioggia.'; cls = 'no'; }
  else if (heat && humid && gi - go > 1.5) { v = `Basta aprire per 5 minuti la finestra ${diArt(humid)}: l'umidità è al ${n0(humid.hum)}% e l'aria esterna contiene ${n1(gi - go)} g/kg di acqua in meno. Così scarichi l'umidità perdendo poco calore.`; cls = 'si'; }
  else if (heat) { v = `La ventilazione ricambia già l'aria e recupera gran parte del calore. Aprire per 10 minuti costerebbe circa ${n2(Math.max(0.05, (tin - out) * 0.025))} kWh di riscaldamento.`; cls = 'no'; }
  else if (out <= tin - 3 && go <= gi) { v = 'Fuori l\'aria è più fresca di almeno 3 °C ed è più secca.'; cls = 'si'; }
  else if (out <= tin - 3) { v = 'Fuori l\'aria è più fresca, ma contiene più acqua e la casa riprenderebbe umidità.'; cls = 'no'; }
  else { v = 'Fuori l\'aria non è più fresca di quella di casa.'; cls = 'no'; }
  return `<div class="verdict ${cls}"><b>${cls === 'si' ? 'Aprire' : 'Tenere chiuso'}</b><p>${esc(v)}</p></div>
    ${kv([['Dentro', `${n1(tin)} °C · ${n0(hin)}% · ${n1(gi)} g/kg`], ['Fuori', `${n1(out)} °C · ${n0(ho)}% · ${n1(go)} g/kg`], ['Stanza più umida', `${esc(z.slice().sort((a, b) => b.hum - a.hum)[0].name)} · ${n0(Math.max(...z.map(x => x.hum)))}%`], ['Pioggia prevista oggi', rain ? 'sì' : 'no']])}`;
}
function vmcFormHtml() {
  const c = vmcCalc(S);
  if (c.win === 'modo') return `<p style="margin:0">La ventilazione è in modalità ${esc(S.vmc.mode)} e ne segue la velocità, pari al ${n0(c.pct)}%.</p>`;
  if (c.win === 'vuota') return `<div class="formula"><div class="res"><b>0%</b><span>La casa è vuota da oltre 30 minuti: la ventilazione si ferma prima di ogni altro calcolo.</span></div></div>`;
  const P = Object.fromEntries(c.parts.map(x => [x.k, x]));
  const row = (k, l, v, d) => `<li class="${c.win === k ? 'win' : ''}"><span>${l}</span><em>${d}</em><b>${v}</b></li>`;
  return `<ul class="formula-l">
    ${row('base', 'Base e persone', `${n0(P.base.v + P.persone.v)}%`, `${P.base.notte ? 'notte' : 'giorno'} ${P.base.v}% + ${P.persone.v}% per ${P.persone.n} ${P.persone.n === 1 ? 'persona' : 'persone'}`)}
    ${row('umid', 'Deumidifica', P.umid.v ? `${n0(P.umid.v)}%` : '–', P.umid.guard ? 'ferma: l\'aria esterna scalderebbe la casa' : !P.umid.secca ? 'ferma: fuori l\'aria non è più secca' : P.umid.rh <= 58 ? `umidità massima ${n0(P.umid.rh)}%, sotto il 58%` : `umidità massima ${n0(P.umid.rh)}%`)}
    ${row('doccia', 'Dopo la doccia', P.doccia.v ? '70%' : '–', P.doccia.v ? `fino alle ${hm(S.vmc.boostUntil)}` : 'nessuna doccia rilevata')}
  </ul><div class="res"><b>${n0(c.pct)}%</b><span>vince il valore più alto</span></div>
  <div class="persone"><span>Persone in casa</span><button class="round" type="button" data-act="persone" data-d="-1" aria-label="Una persona in meno">−</button><b>${S.persone}</b><button class="round" type="button" data-act="persone" data-d="1" aria-label="Una persona in più">+</button></div>`;
}
function pdcEffHtml() {
  const p = S.pdc, out = outAt(S, S.t), heat = S.season === 'heat';
  if (!heat) return `<p class="small muted" style="margin:0">${esc(T.effEstate)}</p>`;
  const tw = p.twT, copF = clamp(2.1 + 0.1 * (out + 10) - 0.05 * (35 - 30), 1.6, 5.5), copC = clamp(2.1 + 0.1 * (out + 10) - 0.05 * (tw - 30), 1.6, 5.5);
  const avg = p.runs.length ? p.runs.reduce((a, b) => a + b, 0) / p.runs.length : 0;
  return kv([['Acqua calcolata dalla web app', `${n1(tw)} °C`], ['Calcolata con', `${n1(out)} °C fuori, ${plant(S).act} zone`], ['Acqua a valore fisso', '35,0 °C'], ['COP stimato adesso', `${n1(copC)} contro ${n1(copF)}`], ['Guadagno di efficienza', `${n0((copC / copF - 1) * 100)}%`], ['Avviamenti oggi', `${p.starts} · ciclo medio ${avg ? n0(avg) + ' min' : '–'}`]]);
}
function fanDomHtml() {
  const zs = S.zones.filter(z => z.fan);
  return `<ul class="fanlist">${zs.map(z => { const r = spInfo(S, z), chiede = z.active; return `<li><b>${esc(z.name)}</b><span>${chiede ? 'chiede: fancoil alla velocità impostata' : r.v === null ? 'ferma' : 'in temperatura: livello abbassato, fancoil al minimo'}</span></li>`; }).join('')}</ul>${S.auto.fancoil ? '' : `<p class="small muted">${esc(T.fanSpento)}</p>`}`;
}
function suggHtml() {
  const out = [], z = S.zones, avg = z.reduce((a, x) => a + x.temp, 0) / z.length;
  const hot = z.slice().sort((a, b) => b.temp - a.temp)[0];
  if (hot.temp - avg > 1.5) out.push(`${cap(conArt(hot))} è ${n1(hot.temp - avg)} °C sopra la media della casa: controlla il suo programma o il setpoint.`);
  const F = forecast(S), adv = prevAdvice(F); if (adv) out.push(adv);
  const ng = S.groups.filter(g => !g.solar).map(g => `«${g.name}»`);
  if (ng.length && S.season === 'heat') out.push(ng.length > 1 ? `I gruppi ${ng.join(' e ')} non usano «Anticipa col sole». Attivandolo, una parte del loro riscaldamento si sposterebbe nelle ore di produzione.` : `Il gruppo ${ng[0]} non usa «Anticipa col sole». Attivandolo, una parte del suo riscaldamento si sposterebbe nelle ore di produzione.`);
  S.vmc.units.filter(u => u.filtro < 0.4).forEach(u => out.push(`I filtri dell'unità della zona ${u.id === 'g' ? 'giorno' : 'notte'} hanno il ${n0(u.filtro * 100)}% di vita residua e vanno cambiati entro qualche settimana.`));
  PARAMS.filter(p => S.pdc.params[p.k] !== p.fab).forEach(p => out.push(`Il parametro ${p.k} della pompa di calore non è al valore di fabbrica.`));
  if (S.alarm.on) out.push(T.allarmeEsempio);
  return out.length ? `<ul class="sugg">${out.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="small muted">Nessun suggerimento.</p>';
}
function riepHtml() {
  const d = S.day, cost = d.imp * S.price - d.exp * EXPORT_PRICE, cop = d.pdcE > 0.2 ? d.pdcT / d.pdcE : 0, z = S.zones;
  const cold = z.slice().sort((a, b) => a.temp - b.temp)[0];
  return `<p style="margin:0">Oggi, fino a ora, la casa ha consumato ${n1(d.house)} kWh, di cui ${n1(d.pdcE)} kWh per la pompa di calore${cop ? `, con un COP medio di ${n1(cop)}` : ''}. Il fotovoltaico ha prodotto ${n1(d.pv)} kWh e la giornata costa finora ${n2(cost)} €. La stanza più fresca è ${esc(conArt(cold))}, a ${n1(cold.temp)} °C.</p>`;
}

/* ---------- valori aggiornati a ogni secondo ---------- */
const kv = rows => `<dl class="kv">${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`;
const stat = (l, v, u, s) => `<div class="stat"><span>${l}</span><b>${v}<small>${u ? ' ' + u : ''}</small></b>${s ? `<em>${s}</em>` : ''}</div>`;
const LIVE = {
  clock: () => `<span class="dl">${GIORNI[dayOf(S.t)]}</span><span class="ds">${G2[dayOf(S.t)]}</span> ${hm2(minOf(S.t))}`,
  casaSub: () => { const w = sunWindow(dayOf(S.t)); return `Fuori ${n1(outAt(S, S.t))} °C${w && S.season === 'heat' ? ` · sole dalle ${hm(w.s)} alle ${hm(w.e)}` : ''}`; },
  casaChips: () => {
    const a = S.zones.filter(z => z.active).length, heat = S.season === 'heat';
    return `<span class="chip ${heat ? 'warm' : 'cool'}">${heat ? 'Riscaldamento' : 'Raffrescamento'}</span><span class="chip">${S.zones.length} zone</span><span class="chip">${a} ${heat ? (a === 1 ? 'scalda' : 'scaldano') : (a === 1 ? 'raffresca' : 'raffrescano')}</span>${vuotaAttiva(S) ? '<span class="chip">Casa vuota</span>' : ''}`;
  },
  hero: () => {
    const p = S.pdc, st = pdcState(S), F = forecast(S)[1], d = S.day, cost = d.imp * S.price - d.exp * EXPORT_PRICE;
    return `<a class="hcard" href="#/pdc"><span class="hl">${I.pdc} Pompa di calore</span><b><span class="dot ${st}"></span>${PDC_LBL[st]}</b><span class="hs">${n2(p.elec)} kW${p.run && !p.defrost ? ` · COP ${n1(p.cop)}` : ''} · acqua ${n1(p.tw)} °C</span></a>
      <a class="hcard" href="#/energia"><span class="hl">${I.sole} Energia adesso</span><b>${n1(S.now.house)} kW</b><span class="hs">sole ${n1(S.now.pv)} kW · batteria ${n0(S.soc / BATT * 100)}%</span></a>
      <a class="hcard" href="#/energia"><span class="hl">${I.casa} Oggi</span><b>${n2(cost)} €</b><span class="hs">${n1(d.house)} kWh consumati · ${n1(d.pv)} dal sole</span></a>
      <a class="hcard" href="#/previsione"><span class="hl">${I.prev} Domani</span><b>${wxIcon(F.cloud, 24)} ${n0(F.tmin)}–${n0(F.tmax)} °C</b><span class="hs">${n1(F.pv)} kWh dal sole · ${n2(F.cost)} € stimati</span></a>`;
  },
  sun: () => { const s = sunText(); return s ? `<div class="note sun">${esc(s)}</div>` : ''; },
  alarm: () => S.alarm.on ? `<div class="note"><b>Avviso dalla Base.</b> ${esc(T.allarmeEsempio)} <a href="#/impianto">Apri Impianto</a></div>` : '',
  pres: () => presCard(false),
  presFull: () => presCard(true),
  regole: () => {
    const r = S.presNow || {}, heat = S.season === 'heat';
    return `<ol class="rules">${T.regole.map((txt, i) => `<li class="${r.regola === i + 1 && S.pres.away ? 'on' : ''}"><b>${i + 1}</b><span>${esc(txt)}</span></li>`).join('')}</ol>${heat ? '' : `<p class="small muted">${esc(T.regoleEstate)}</p>`}`;
  },
  finestre: () => finestreHtml(),
  vmcForm: () => vmcFormHtml(),
  pdcEff: () => pdcEffHtml(),
  fanDom: () => fanDomHtml(),
  sugg: () => suggHtml(),
  riep: () => riepHtml(),
  tile: id => tileHtml(zone(S, id)),
  zt: id => `${n1(zone(S, id).temp)}°`,
  zh: id => { const z = zone(S, id); return `${I.drop} umidità ${n0(z.hum)}% · rugiada ${n1(dew(z.temp, z.hum))} °C`; },
  zsp: id => { const r = spInfo(S, zone(S, id)); return r.v === null ? '–' : `${n1(r.v)}°`; },
  zwhy: id => esc(why(zone(S, id))),
  zchart: id => chart24(zone(S, id)),
  circ: () => {
    const p = plant(S);
    return kv([['Temperatura esterna', `${n1(p.out)} °C`], ['Livello della casa', LIV[S.global]], ['Mandata del circuito', `${n1(p.mandata)} °C`], ['Ritorno del circuito', `${n1(p.ritorno)} °C`], ['Valvola miscelatrice', `${p.valvola}%`], ['Pompa del circuito', p.pompa ? 'accesa' : 'spenta'], [`Zone che ${S.season === 'heat' ? 'scaldano' : 'raffrescano'}`, `${p.act} su ${S.zones.length}`]]);
  },
  canali: () => {
    const j = (a, b) => a + Math.random() * (b - a);
    const row = (n, d) => `<li><span class="led on"></span><div><b>${n}</b><span>${d}</span></div></li>`;
    return `<ul class="chlist">${row('Gateway KNX', `in linea · ${n1(j(0.4, 0.9))} telegrammi al secondo`)}${row('Access point della Base', 'in linea · 3 brevi cadute nelle ultime 24 ore')}${row('Pompa di calore, Modbus TCP', `in linea · risposta in ${n0(j(32, 48))} ms`)}${row('Ventilazione, Modbus TCP', '2 unità in linea')}${row('Contatore di energia, Modbus', `in linea · ${n0(j(228, 232))} V · ${n2(j(49.96, 50.04))} Hz`)}</ul>`;
  },
  sig: () => `<div class="sig"><span>Errore: no</span><span class="${S.alarm.on ? 'on-warn' : ''}">Avviso: ${S.alarm.on ? 'sì' : 'no'}</span><span>Nota: no</span></div>`,
  log: () => S.log.length ? `<ul class="log">${S.log.slice(0, 14).map(l => `<li><time>${hm2(minOf(l.t))}</time><span>${esc(l.txt)}</span><span class="ch ch-${l.ch}">${esc(l.chTxt)}</span></li>`).join('')}</ul>` : `<p class="empty">${esc(T.logVuoto)}</p>`,
  ecmp: () => energyCmp(),
  eora: () => {
    const n = S.now, d = S.day, cost = d.imp * S.price - d.exp * EXPORT_PRICE, auto = d.pv ? (d.pv - d.exp) / d.pv : 0;
    return `<div class="stats">${stat('Consumo della casa', n1(n.house), 'kW')}${stat('Fotovoltaico', n1(n.pv), 'kW')}${stat('Batteria', n0(S.soc / BATT * 100), '%', `${n1(S.soc)} kWh`)}${stat(n.net >= 0 ? 'Eccedenza' : 'Da rete o batteria', n1(Math.abs(n.net)), 'kW')}</div>
      <div class="stats" style="margin-top:10px">${stat('Consumata oggi', n1(d.house), 'kWh')}${stat('Prodotta oggi', n1(d.pv), 'kWh')}${stat('Autoconsumo', n0(auto * 100), '%')}${stat('Costo di oggi', n2(cost), '€', `${n1(d.imp)} kWh dalla rete`)}</div>`;
  },
  eripart: () => {
    const d = S.day, parts = [['Pompa di calore', d.pdcE, 'var(--warm)'], ['Ventilazione', d.vmc, '#6aa7e0'], ['Cucina ed elettrodomestici', d.cucina, '#9b7ad6'], ['Luci e altri carichi', d.altro, '#9aa1ae']];
    const tot = parts.reduce((a, x) => a + x[1], 0) || 1;
    return `<div class="stackbar">${parts.map(([l, v, c]) => `<i style="width:${(v / tot * 100).toFixed(1)}%;background:${c}" title="${l}"></i>`).join('')}</div>
      <ul class="parts">${parts.map(([l, v, c]) => `<li><span class="sw" style="background:${c}"></span><span>${l}</span><b>${n1(v)} kWh</b><em>${n0(v / tot * 100)}%</em></li>`).join('')}</ul>`;
  },
  echart: () => lineChart('echart', S.eh, [{ i: 2, color: '#e9b443', area: 'rgba(246,207,116,.35)', w: 1.6 }, { i: 1, color: '#1d2330', w: 2.2 }, { i: 4, color: 'var(--warm)', w: 2 }], { zero: true, label: 'Consumo della casa, pompa di calore e fotovoltaico nelle ultime 24 ore' }),
  emese: () => {
    const m = monthTot(S), cost = m.imp * S.price - m.exp * EXPORT_PRICE, stima = cost / m.n * 31;
    return kv([['Energia consumata', `${n0(m.house)} kWh`], ['Prodotta dal fotovoltaico', `${n0(m.pv)} kWh`], ['Prelevata dalla rete', `${n0(m.imp)} kWh`], ['Pompa di calore', `${n0(m.pdcE)} kWh · COP medio ${n1(m.pdcT / Math.max(1, m.pdcE))}`], ['Costo finora', `${n2(cost)} €`], ['Stima a fine mese', `${n0(stima)} €`]]);
  },
  pdcHead: () => { const st = pdcState(S); return `<div class="pdc-state"><span class="dot big ${st}"></span><div><b>${PDC_LBL[st]}</b><p>${esc(pdcWhy())}</p></div></div>`; },
  pdcMain: () => {
    const p = S.pdc;
    return `<div class="stats">${stat('Potenza assorbita', n2(p.elec), 'kW')}${stat('Potenza resa (stima)', n1(Math.max(0, p.Q)), 'kW')}${stat(S.season === 'heat' ? 'COP (stima)' : 'EER (stima)', p.run && !p.defrost ? n1(p.cop) : '–', '')}${stat('Acqua in uscita', n1(p.tw), '°C', `in ingresso ${n1(p.tin)} °C`)}</div>`;
  },
  pdcIdro: () => { const p = S.pdc; return kv([['Acqua in uscita', `${n1(p.tw)} °C`], ['Acqua in ingresso', `${n1(p.tin)} °C`], ['Salto termico', `${n1(Math.abs(p.tw - p.tin))} °C`], ['Portata', `${n1(p.flow)} l/min`], ['Circolatore', `${n0(p.circ)}%`], ['Setpoint dell\'acqua', `${n1(p.twT)} °C`], ['Temperatura esterna', `${n1(outAt(S, S.t))} °C`]]); },
  pdcFrigo: () => { const p = S.pdc; return kv([['Compressore', `${n0(p.comp)}%`], ['Alta pressione', `${n1(p.hp)} bar`], ['Bassa pressione', `${n1(p.lp)} bar`], ['Condensazione', `${n1(p.cond)} °C`], ['Evaporazione', `${n1(p.evap)} °C`], ['Scarico del compressore', `${n1(p.scar)} °C`], ['Aspirazione del compressore', `${n1(p.asp)} °C`], ['Ventola di condensazione', `${n0(p.fan)}%`], ['Sbrinamento', p.defrost ? 'in corso' : 'no']]); },
  pdcOggi: () => { const p = S.pdc, d = S.day, avg = p.runs.length ? p.runs.reduce((a, b) => a + b, 0) / p.runs.length : 0; return kv([['Energia elettrica', `${n1(d.pdcE)} kWh · ${n2(d.pdcE * S.price)} €`], ['Energia termica resa (stima)', `${n1(d.pdcT)} kWh`], ['COP medio di oggi', d.pdcE > 0.2 ? n1(d.pdcT / d.pdcE) : '–'], ['Avviamenti', String(p.starts)], ['Durata media di un ciclo', avg ? `${n0(avg)} min` : '–'], ['Ore del compressore', `${n0(p.hours)} h`]]); },
  pdcChart: () => lineChart('pdcChart', S.eh, [{ i: 6, color: 'rgba(232,96,60,.5)', area: 'rgba(232,96,60,.12)', w: 1.4 }, { i: 4, color: 'var(--warm)', w: 2.2 }, { i: 5, color: 'var(--cool)', w: 2, axis: 'r' }], { zero: true, right: true, unitR: '°', label: 'Potenza della pompa di calore e temperatura dell\'acqua nelle ultime 24 ore' }),
  anticond: () => {
    if (S.season === 'heat') return `<p class="small muted" style="margin:0">${esc(T.anticondensaCaldo)}</p>`;
    const zs = S.zones.map(z => [z, dew(z.temp, z.hum)]).sort((a, b) => b[1] - a[1]);
    return `<p class="small muted" style="margin-top:0">${esc(T.anticondensaFreddo)}</p>${kv([['Rugiada più alta', `${esc(zs[0][0].name)} · ${n1(zs[0][1])} °C`], ['Mandata minima', `${n1(Math.max(17.5, zs[0][1] + 0.5))} °C`], ['Seconda stanza', `${esc(zs[1][0].name)} · ${n1(zs[1][1])} °C`]])}`;
  },
  vmcTop: () => {
    const vp = vmcPct(S), z = S.zones, tin = z.reduce((a, x) => a + x.temp, 0) / z.length, hin = z.reduce((a, x) => a + x.hum, 0) / z.length, out = outAt(S, S.t);
    const gi = gkg(tin, hin), go = gkg(out, outRH(S)), boost = S.t < S.vmc.boostUntil;
    const why = boost ? `dopo la doccia, fino alle ${hm(S.vmc.boostUntil)}` : vuotaAttiva(S) && S.vmc.mode === 'Auto' ? 'casa vuota' : `modalità ${S.vmc.mode}`;
    return `<div class="stats">${stat('Velocità', n0(vp), '%', why)}${stat('Portata totale', n0(vp / 100 * 220 * 2), 'm³/h')}${stat('Acqua nell\'aria di casa', n1(gi), 'g/kg', `${n0(hin)}% a ${n1(tin)} °C`)}${stat('Acqua nell\'aria esterna', n1(go), 'g/kg', `${n0(outRH(S))}% a ${n1(out)} °C`)}</div>
      <p class="small" style="margin:12px 0 0">${go < gi ? 'L\'aria esterna contiene meno acqua di quella di casa: ventilare asciuga.' : 'L\'aria esterna contiene più acqua di quella di casa: ventilare non asciuga.'}</p>`;
  },
  vmcUnit: id => {
    const u = S.vmc.units.find(x => x.id === id), vp = vmcPct(S), zs = S.zones.filter(z => id === 'g' ? ['giorno', 'studio'].includes(z.group) : ['notte', 'bagni'].includes(z.group));
    const rip = zs.reduce((a, z) => a + z.temp, 0) / zs.length + 0.3, out = outAt(S, S.t), eff = vp ? 0.88 - vp * 0.0012 : 0;
    const imm = vp ? out + eff * (rip - out) : rip - 1, esp = vp ? rip - eff * (rip - out) * 0.94 : rip - 0.5;
    return kv([['Ventilatori', `${n0(vp)}% mandata · ${n0(vp)}% ripresa`], ['Portata', `${n0(vp / 100 * 220)} m³/h`], ['Aria esterna', `${n1(out)} °C`], ['Aria ripresa dalle stanze', `${n1(rip)} °C`], ['Aria immessa', `${n1(imm)} °C`], ['Aria espulsa', `${n1(esp)} °C`], ['Recupero di calore', vp ? `${n0(eff * 100)}%` : '–'], ['Pressione del canale', `${n0(Math.pow(vp / 100, 2) * 100)} Pa`], ['Bypass', S.season === 'heat' ? 'chiuso' : 'aperto di notte'], ['Filtri', `${n0(u.filtro * 100)}% di vita residua`], ['Ore di funzionamento', `${n0(u.hours)} h`]]);
  },
  prevCards: () => {
    const F = forecast(S);
    return `<div class="fc">${F.map(f => `<div class="fcard${f.i === 0 ? ' today' : ''}"><span class="fd">${f.i === 0 ? 'Oggi' : GIORNI[f.d]}</span>${wxIcon(f.cloud)}<b>${n0(f.tmin)}° / ${n0(f.tmax)}°</b><dl><dt>Sole</dt><dd>${n1(f.pv)} kWh</dd><dt>Pompa di calore</dt><dd>${n1(f.pdcE)} kWh</dd><dt>Dalla rete</dt><dd>${n1(f.imp)} kWh</dd><dt>Costo</dt><dd>${n2(f.cost)} €</dd></dl></div>`).join('')}</div>`;
  },
  prevTot: () => { const F = forecast(S), c = F.reduce((a, f) => a + f.cost, 0), e = F.reduce((a, f) => a + f.pdcE, 0), a = prevAdvice(F); return `${kv([['Pompa di calore nei 5 giorni', `${n0(e)} kWh`], ['Costo stimato nei 5 giorni', `${n2(c)} €`]])}${a ? `<p class="note sun" style="margin:12px 0 0">${esc(a)}</p>` : ''}`; },
  prevChart: () => {
    const d0 = S.t - minOf(S.t), hist = [];
    for (let m = 0; m <= DAY * 2; m += 30) hist.push([d0 + m, outAt(S, d0 + m), pvAt(d0 + m)]);
    return lineChart('prevChart', hist, [{ i: 2, color: '#e9b443', area: 'rgba(246,207,116,.35)', w: 1.6, axis: 'r' }, { i: 1, color: 'var(--cool)', w: 2.2 }], { right: true, zeroR: true, unitL: '°', days: true, now: S.t, label: 'Temperatura esterna e produzione del fotovoltaico previste per oggi e domani' });
  }
};
function live() {
  document.querySelectorAll('[data-live]').forEach(el => {
    const [k, a] = el.dataset.live.split(':');
    const f = LIVE[k]; if (!f) return;
    let r = f(a);
    if (typeof r === 'object') { if (el.className !== r.c) el.className = r.c; r = r.h; }
    if (el._v !== r) { el._v = r; el.innerHTML = r; }
  });
  const nl = document.querySelectorAll('.nowl');
  if (nl.length) { const left = (minOf(S.t) / DAY * 100).toFixed(2) + '%'; nl.forEach(e => { e.style.left = left; }); }
  const pb = $('#play'); const ic = S.speed ? I.pause : I.play; if (pb._v !== ic) { pb._v = ic; pb.innerHTML = ic; }
}

/* ---------- schermate ---------- */
let route = 'casa', arg = null, selGroup = S.groups[0].id, sel = null;
const card = (title, body) => `<div class="card">${title ? `<h2>${title}</h2>` : ''}${body}</div>`;
const canale = txt => `<p class="canale">${esc(txt)}</p>`;
const AUTO_LBL = { fancoil: 'Fancoil secondo la domanda', vuota: 'Clima a casa vuota', doccia: 'Ventilazione dopo la doccia', avvisi: 'Avvisi sul telefono' };
const toggleRow = k => `<div class="toggle-row"><b>${AUTO_LBL[k]}</b><button type="button" class="sw-t" role="switch" aria-checked="${S.auto[k]}" aria-label="${AUTO_LBL[k]}" data-act="auto" data-v="${k}"></button></div>`;

function vCasa() {
  const segG = ['normale', 'ridotta', 'standby', 'vacanza'].map(k => `<button type="button" data-act="global" data-v="${k}" class="${S.global === k ? 'on' : ''}" aria-pressed="${S.global === k}">${LIV[k]}</button>`).join('');
  const tiles = S.zones.map(z => `<a href="#/zona/${z.id}" data-live="tile:${z.id}" class="tile" aria-label="${esc(z.name)}"></a>`).join('');
  return `<div class="head"><h1>Casa</h1><div class="s" data-live="casaSub"></div><div class="chips" data-live="casaChips"></div></div>
  <div class="hero" data-live="hero"></div>
  <div class="casa-wrap"><div>
    <div class="seg" role="group" aria-label="Livello della casa">${segG}</div>
    <p class="small muted" style="margin:8px 2px 0">${esc(T.globaleSpiega)}</p>
    <div class="sec-t">Zone</div>
    <div class="zones">${tiles}</div>
  </div>
  <aside class="stack">
    <div data-live="sun"></div><div data-live="alarm"></div>
    <div class="card"><h2>Presenza</h2><div data-live="pres"></div><a class="btn" href="#/automazioni" style="display:inline-block;text-decoration:none;margin-top:12px">Automazioni</a></div>
    <div class="card demo-box"><h3>${esc(T.introTitolo)}</h3><p class="small muted">${esc(T.casaDemo)}</p><a class="btn" href="#/integrazione" style="display:inline-block;text-decoration:none;margin-top:4px">Come si integra</a></div>
  </aside></div>`;
}

function vZona(id) {
  const z = zone(S, id); if (!z) return vCasa();
  const g = grp(S, z.group), forced = S.global !== 'normale';
  const lv = ['normale', 'ridotta', 'programma', 'standby'].map(k => `<button type="button" data-act="level" data-v="${k}" class="${z.level === k ? 'on' : ''}" aria-pressed="${z.level === k}" ${forced ? 'disabled' : ''}>${LIV[k]}</button>`).join('');
  const r = spInfo(S, z), noSp = r.v === null || forced;
  const fan = z.fan ? `<div class="card"><h2>Fancoil</h2><div class="seg" role="group" aria-label="Velocità massima del fancoil">${Object.keys(FAN).map(k => `<button type="button" data-act="fan" data-v="${k}" class="${z.fan === k ? 'on' : ''}" aria-pressed="${z.fan === k}">${FAN[k]}</button>`).join('')}</div><p class="small muted" style="margin-bottom:0">${esc(T.fancoilSpiega)}</p></div>` : '';
  return `<a class="back" href="#/casa">‹ Casa</a>
  <div class="head"><h1>${esc(z.name)}</h1><div class="s">Gruppo «${esc(g.name)}»${z.fan ? ' · con fancoil' : ''}</div></div>
  <div class="grid2"><div class="stack">
    <div class="card">
      <div class="big"><div class="now">ora<b data-live="zt:${id}"></b><span class="small" data-live="zh:${id}"></span></div>
        <div class="target"><button class="round" type="button" data-act="sp" data-d="-0.5" aria-label="Abbassa il setpoint di mezzo grado" ${noSp ? 'disabled' : ''}>−</button>
          <div class="val"><small>setpoint</small><b data-live="zsp:${id}"></b></div>
          <button class="round" type="button" data-act="sp" data-d="0.5" aria-label="Alza il setpoint di mezzo grado" ${noSp ? 'disabled' : ''}>+</button></div></div>
      <div class="seg" role="group" aria-label="Livello della zona" style="margin-top:16px">${lv}</div>
      ${forced ? `<p class="note info" style="margin:12px 0 0">${esc(T.zonaForzata.replace('{livello}', LIV[S.global]))}</p>` : ''}
    </div>
    <div class="card"><h2>Cosa sta facendo</h2><p class="why" data-live="zwhy:${id}" style="margin:0"></p></div>
  </div><div class="stack">
    <div class="card"><h2>Ultime 24 ore</h2><div data-live="zchart:${id}"></div>
      <div class="legend"><span><i></i>temperatura</span><span><i class="d"></i>setpoint</span><span><i class="s"></i>ore di sole</span></div></div>
    ${fan}
    ${canale(T.zonaCanale)}
  </div></div>`;
}

function slotColor(v) {
  const k = clamp((v - 18) / 4.5, 0, 1);
  const a = [243, 166, 132], b = [214, 66, 38];
  return `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * k)).join(',')})`;
}
function vProgramma() {
  const g = grp(S, selGroup), today = dayOf(S.t);
  const chips = S.groups.map(x => `<button type="button" data-act="grp" data-v="${x.id}" class="${x.id === selGroup ? 'on' : ''}" aria-pressed="${x.id === selGroup}">${esc(x.name)}</button>`).join('');
  const zs = S.zones.filter(z => z.group === g.id);
  const sw = sunWindow(today);
  const stops = []; for (let h = 0; h <= 24; h += 0.5) { const p = pvAt(today * DAY + h * 60) / PV_PEAK; stops.push(`rgba(242,177,52,${(p * 1.1).toFixed(2)}) ${(h / 24 * 100).toFixed(1)}%`); }
  const rows = g.week.map((list, d) => {
    let sol = '';
    if (g.solar && S.season === 'heat') {
      const w = sunWindow(d);
      if (w) {
        let segs = [[w.s, w.e]];
        list.forEach(s => { segs = segs.flatMap(([a, b]) => (s.e <= a || s.s >= b) ? [[a, b]] : [[a, Math.max(a, s.s)], [Math.min(b, s.e), b]].filter(([p, q]) => q - p > 0)); });
        sol = segs.map(([a, b]) => `<div class="solar" style="left:${a / DAY * 100}%;width:${(b - a) / DAY * 100}%" title="Col sole: ${n1(g.solarT)} °C"></div>`).join('');
      }
    }
    const ss = list.map((s, i) => `<div class="slot${sel && sel.d === d && sel.i === i ? ' sel' : ''}" data-act="slot" data-d="${d}" data-i="${i}" style="left:${s.s / DAY * 100}%;width:${(s.e - s.s) / DAY * 100}%;background:${slotColor(s.v)}" role="button" tabindex="0" aria-label="${GIORNI[d]} dalle ${hm(s.s)} alle ${hm(s.e)}, ${n1(s.v)} gradi">${(s.e - s.s) >= 120 ? n1(s.v) + '°' : ''}</div>`).join('');
    return `<div class="row${d === today ? ' oggi' : ''}"><span class="d">${G2[d]}</span><div class="track" data-day="${d}">${sol}${ss}${d === today ? '<div class="nowl"></div>' : ''}</div></div>`;
  }).join('');
  const hrs = [0, 6, 12, 18, 24].map(h => `<span style="left:${h / 24 * 100}%">${h}</span>`).join('');
  const eco = zs.map(z => z.eco); const ecoTxt = Math.min(...eco) === Math.max(...eco) ? `${n1(eco[0])} °C` : `${n1(Math.min(...eco))}–${n1(Math.max(...eco))} °C`;
  return `<div class="head"><h1>Programma</h1><div class="s">${esc(T.progAiuto)}</div></div>
  <div class="seg" role="group" aria-label="Gruppo di stanze" style="max-width:520px">${chips}</div>
  <div class="prog-wrap" style="margin-top:14px"><div class="card">
    <div class="small muted">${zs.map(z => esc(z.name)).join(', ')} · settimana tipo</div>
    <div class="legend2"><span><span class="sw" style="background:${slotColor(21)}"></span>fascia con la sua temperatura</span>${g.solar && S.season === 'heat' ? `<span><span class="sw" style="background:repeating-linear-gradient(135deg,rgba(242,177,52,.7) 0 3px,rgba(242,177,52,.3) 3px 6px)"></span>col sole ${n1(g.solarT)} °C</span>` : ''}<span><span class="sw" style="background:var(--cool-soft)"></span>fuori dalle fasce ${ecoTxt}</span></div>
    <div class="week" style="margin-top:12px">
      <div class="hrs">${hrs}</div>
      <div class="sunrow"><span class="d" title="Sole previsto oggi">☀</span><div class="sunbar" style="background:linear-gradient(90deg,${stops.join(',')})" title="Sole previsto oggi${sw ? ` tra le ${hm(sw.s)} e le ${hm(sw.e)}` : ''}"></div></div>
      ${rows}
    </div>
    ${S.season !== 'heat' ? `<p class="small muted">${esc(T.progEstate)}</p>` : ''}
  </div>
  <div class="stack">${editorHtml(g)}
    <div class="card"><div class="toggle"><div><h3 style="margin:0">Anticipa col sole</h3></div><button type="button" class="sw-t" role="switch" aria-checked="${g.solar}" aria-label="Anticipa col sole" data-act="solar"></button></div><p class="small muted" style="margin-bottom:0">${esc(T.soleSpiega)}</p></div>
    ${canale(T.progCanale)}
  </div></div>`;
}
function editorHtml(g) {
  if (!sel || !g.week[sel.d] || !g.week[sel.d][sel.i]) return `<div class="card editor"><h2>Fascia</h2><p class="muted small" style="margin:0">${esc(T.progNessuna)}</p><button class="btn" type="button" data-act="addslot" style="margin-top:12px">Aggiungi una fascia oggi</button></div>`;
  const s = g.week[sel.d][sel.i];
  const ctl = (k, d1, l1, d2, l2, v) => `<span class="ctl"><button class="round" type="button" data-act="ed" data-k="${k}" data-d="${d1}" aria-label="${l1}">−</button><b>${v}</b><button class="round" type="button" data-act="ed" data-k="${k}" data-d="${d2}" aria-label="${l2}">+</button></span>`;
  return `<div class="card editor"><h2>${GIORNI[sel.d]} · ${hm(s.s)} → ${hm(s.e)}</h2>
    <div class="row2"><span>Inizio</span>${ctl('s', -15, 'Inizio 15 minuti prima', 15, 'Inizio 15 minuti dopo', hm(s.s))}</div>
    <div class="row2"><span>Fine</span>${ctl('e', -15, 'Fine 15 minuti prima', 15, 'Fine 15 minuti dopo', hm(s.e))}</div>
    <div class="row2"><span>Temperatura</span>${ctl('v', -0.5, 'Mezzo grado in meno', 0.5, 'Mezzo grado in più', n1(s.v) + ' °C')}</div>
    <div class="row2" style="display:block"><div class="small muted" style="margin-bottom:6px">Copia il ${GIORNI[sel.d].toLowerCase()} su</div><div class="copy"><button class="btn" type="button" data-act="copy" data-v="fer">Lu–Ve</button><button class="btn" type="button" data-act="copy" data-v="fest">Sa–Do</button><button class="btn" type="button" data-act="copy" data-v="all">Tutta la settimana</button></div></div>
    <div class="row2"><button class="btn danger ghost" type="button" data-act="delslot">Elimina la fascia</button><button class="btn" type="button" data-act="desel">Fatto</button></div>
  </div>`;
}

const pfmt = (p, v) => p.unit ? `${n1(v)} ${p.unit}` : n0(v);
function vPdc() {
  const changed = PARAMS.filter(p => S.pdc.params[p.k] !== p.fab);
  const rows = PARAMS.map(p => { const v = S.pdc.params[p.k], f = v !== p.fab; return `<li><button type="button" class="prow" data-act="param" data-v="${p.k}" aria-label="Modifica ${esc(p.nome)}"><code>${p.k}</code><span class="pn">${esc(p.nome)}<small>registro ${p.reg}</small></span><span class="pv${f ? ' fuori' : ''}">${pfmt(p, v)}<small>fabbrica ${pfmt(p, p.fab)}</small></span><span class="chev" aria-hidden="true">›</span></button></li>`; }).join('');
  return `<div class="head"><h1>Pompa di calore</h1><div class="s">${esc(T.pdcIntro)}</div></div>
  <div class="card pdc-top"><div data-live="pdcHead"></div><div data-live="pdcMain" style="margin-top:14px"></div></div>
  <div class="grid2" style="margin-top:14px"><div class="stack">
    ${card('Ultime 24 ore', `<div data-live="pdcChart"></div><div class="legend"><span><i></i>potenza assorbita</span><span><i class="a"></i>potenza resa</span><span><i class="c"></i>acqua in uscita, scala a destra</span></div>`)}
    ${card('Circuito idraulico', '<div data-live="pdcIdro"></div>')}
    ${card('Anticondensa', '<div data-live="anticond"></div>')}
  </div><div class="stack">
    ${card('Circuito frigorifero', '<div data-live="pdcFrigo"></div>')}
    ${card('Oggi', '<div data-live="pdcOggi"></div>')}
    ${card('Allarmi', `<div class="sig"><span class="on-ok">Problema: no</span></div><p class="small" style="margin:10px 0 4px">${esc(T.pdcAllarmiNessuno)}</p><p class="small muted" style="margin:0">Ultimo allarme: ${esc(T.pdcAllarmeStorico)}</p>`)}
  </div></div>
  <div class="card" style="margin-top:14px"><h2>Parametri</h2><p class="small muted" style="margin-top:0">${esc(T.pdcParamSpiega)}</p>
    <ul class="plist">${rows}</ul>
    ${changed.length ? `<p class="note" style="margin:12px 0 0">${changed.map(p => `Il parametro ${p.k} non è al valore di fabbrica: va rimesso a ${pfmt(p, p.fab)}.`).join(' ')}</p>` : '<p class="small muted" style="margin:12px 0 0">Tutti i parametri sono al valore di fabbrica.</p>'}
  </div>
  ${canale(T.pdcCanale)}`;
}

function energyCmp() {
  const share = solarShare(S), E = energyDay(S, share), A = E.A, B = E.B;
  if (S.season !== 'heat') return `<p style="margin:0">${esc(T.energiaEstate)}</p>`;
  const row = (l, f) => `<tr><th scope="row">${l}</th><td>${f(A)}</td><td class="best">${f(B)}</td></tr>`;
  const gain = A.cost - B.cost;
  const gs = S.groups.filter(g => g.solar).map(g => `«${g.name}»`).join(', ');
  return `${energyChart(E)}
    <div class="legend"><span><i class="s" style="border-top-color:#f6cf74"></i>produzione del fotovoltaico</span><span><i class="d" style="border-top-color:#8a91a0"></i>consumi col programma classico</span><span><i></i>consumi col programma col sole</span></div>
    <table class="cmpt" style="margin-top:12px"><thead><tr><th></th><th scope="col">Programma classico</th><th scope="col" class="best">Programma col sole</th></tr></thead><tbody>
      ${row('Prelievo dalla rete', X => `${n1(X.imp)} kWh`)}${row('Ceduta alla rete', X => `${n1(X.exp)} kWh`)}${row('Autoconsumo del fotovoltaico', X => `${n0(X.auto * 100)}%`)}${row('Costo della giornata', X => `${n2(X.cost)} €`)}</tbody></table>
    <div style="margin-top:12px">${share > 0 ? `<div class="gain">−${n2(gain)} €</div><p class="small muted" style="margin-bottom:0">Oggi il programma col sole costa ${n2(gain)} € in meno e preleva dalla rete ${n1(A.imp - B.imp)} kWh in meno rispetto al programma classico. «Anticipa col sole» è attivo per ${gs}: ${n0(share * 100)}% delle zone.</p>` : `<p style="margin:0">${esc(T.energiaNessuno)}</p>`}</div>`;
}
function vEnergia() {
  return `<div class="head"><h1>Energia</h1><div class="s">${esc(T.energiaOraIntro)}</div></div>
  <div class="card"><div data-live="eora"></div></div>
  <div class="grid2" style="margin-top:14px"><div class="stack">
    ${card('Ultime 24 ore', `<div data-live="echart"></div><div class="legend"><span><i class="s" style="border-top-color:#f6cf74"></i>fotovoltaico</span><span><i style="border-top-color:#1d2330"></i>consumo della casa</span><span><i></i>pompa di calore</span></div>`)}
    ${card('Programma classico e programma col sole', `<p class="small muted" style="margin-top:0">${esc(T.energiaIntro)}</p><div data-live="ecmp"></div>`)}
  </div><div class="stack">
    ${card('Consumi di oggi per utenza', '<div data-live="eripart"></div>')}
    ${card('Questo mese', '<div data-live="emese"></div>')}
    ${card('Prezzo dell\'energia', `<div class="price"><button class="round" type="button" data-act="price" data-d="-0.01" aria-label="Un centesimo in meno">−</button><b>${n2(S.price)} € al kWh</b><button class="round" type="button" data-act="price" data-d="0.01" aria-label="Un centesimo in più">+</button></div><p class="small muted" style="margin-bottom:0">${esc(T.prezzoSpiega)}</p>`)}
  </div></div>
  <p class="small muted" style="margin-top:14px">${esc(T.energiaNota)}</p>`;
}

function vPrevisione() {
  return `<div class="head"><h1>${esc(T.prevTitolo)}</h1><div class="s">${esc(T.prevIntro)}</div></div>
  <div data-live="prevCards"></div>
  <div class="grid2" style="margin-top:14px">
    ${card('Oggi e domani', `<div data-live="prevChart"></div><div class="legend"><span><i style="border-top-color:var(--cool)"></i>temperatura esterna</span><span><i class="s" style="border-top-color:#f6cf74"></i>fotovoltaico in kW, scala a destra</span></div>`)}
    ${card('I prossimi cinque giorni', '<div data-live="prevTot"></div>')}
  </div>
  <p class="small muted" style="margin-top:14px">${esc(T.prevNota)}</p>`;
}

function vVentilazione() {
  const modi = VMC_MODI.map(m => `<button type="button" data-act="vmcmode" data-v="${m}" class="${S.vmc.mode === m ? 'on' : ''}" aria-pressed="${S.vmc.mode === m}">${m}</button>`).join('');
  return `<div class="head"><h1>Ventilazione</h1><div class="s">${esc(T.vmcIntro)}</div></div>
  <div class="card"><div class="seg" role="group" aria-label="Modalità della ventilazione">${modi}</div><div data-live="vmcTop" style="margin-top:14px"></div><p class="small muted" style="margin-bottom:0">${esc(T.vmcUmid)}</p></div>
  <div class="grid2 even" style="margin-top:14px">${S.vmc.units.map(u => card(esc(u.name), `<div data-live="vmcUnit:${u.id}"></div>`)).join('')}</div>
  <div class="card" style="margin-top:14px"><h2>Dopo la doccia</h2><p class="small muted" style="margin-top:0">${esc(T.vmcDoccia)}</p><button class="btn" type="button" data-act="doccia">Simula una doccia</button></div>
  ${canale(T.vmcCanale)}`;
}

function vAutomazioni() {
  return `<div class="head"><h1>Automazioni</h1><div class="s">${esc(T.autoIntro)}</div></div>
  <div class="grid2"><div class="stack">
    <div class="card"><h2>Clima a casa vuota</h2><p class="small muted" style="margin-top:0">${esc(T.presIntro)}</p><div data-live="presFull"></div>
      <div class="toggle-row" style="margin-top:10px"><b>Consenti lo Standby dopo 24 ore lontani</b><button type="button" class="sw-t" role="switch" aria-checked="${S.pres.standby}" aria-label="Consenti lo Standby" data-act="standby"></button></div>
      <button class="btn ghost" type="button" data-act="skip" style="margin-top:6px">Avanza l'orologio di 6 ore</button>
      <h3 style="margin-top:16px">Le regole</h3><div data-live="regole"></div></div>
    ${card('Ventilazione: come decide la velocità', `<p class="small muted" style="margin-top:0">${esc(T.vmcFormIntro)}</p><div data-live="vmcForm"></div>`)}
    ${card('Fancoil secondo la domanda', `<p class="small muted" style="margin-top:0">${esc(T.fanIntro)}</p><div data-live="fanDom"></div>`)}
  </div><div class="stack">
    ${card('Aprire le finestre?', `<p class="small muted" style="margin-top:0">${esc(T.finIntro)}</p><div data-live="finestre"></div>`)}
    ${card('Efficienza della pompa di calore', `<p class="small muted" style="margin-top:0">${esc(T.effIntro)}</p><div data-live="pdcEff"></div>`)}
    ${card('Suggerimenti', `<p class="small muted" style="margin-top:0">${esc(T.suggIntro)}</p><div data-live="sugg"></div>`)}
    ${card('Riepilogo di oggi', '<div data-live="riep"></div>')}
  </div></div>
  ${canale(T.autoCanale)}`;
}

function vImpianto() {
  const segS = [['heat', 'Riscaldamento'], ['cool', 'Raffrescamento']].map(([k, l]) => `<button type="button" data-act="season" data-v="${k}" class="${S.season === k ? 'on' : ''}" aria-pressed="${S.season === k}">${l}</button>`).join('');
  const sp = [[0, 'Pausa'], [1 / 60, 'Tempo reale'], [1, '1 minuto al secondo']].map(([v, l]) => `<button type="button" data-act="speed" data-v="${v}" class="${Math.abs(S.speed - v) < 1e-9 ? 'on' : ''}" aria-pressed="${Math.abs(S.speed - v) < 1e-9}">${l}</button>`).join('');
  return `<div class="head"><h1>Impianto</h1><div class="s">${esc(T.impiantoSub)}</div></div>
  <div class="grid2"><div class="stack">
    ${card('Collegamenti', '<div data-live="canali"></div>')}
    ${card('Stagione', `<div class="seg" role="group" aria-label="Stagione">${segS}</div>`)}
    ${card('Base e circuito', '<div data-live="circ"></div>')}
    <div class="card"><h2>Segnali della Base</h2><div data-live="sig"></div>
      ${S.alarm.on ? `<div class="note" style="margin-top:12px"><b>Registro degli allarmi.</b> ${esc(T.allarmeEsempio)}</div><button class="btn" type="button" data-act="ack" style="margin-top:10px">Segna come gestito</button>` : `<p class="small muted">${esc(T.allarmeNessuno)}</p>`}
      ${canale(T.allarmiSpiega)}</div>
  </div><div class="stack">
    ${card('Automazioni', Object.keys(AUTO_LBL).map(toggleRow).join(''))}
    <div class="card"><h2>Registro dei comandi</h2><p class="small muted" style="margin-top:0">${esc(T.comandiSpiega)}</p><div data-live="log"></div></div>
    <div class="card"><h2>Simulazione</h2><p class="small muted" style="margin-top:0">${esc(T.simSpiega)}</p><div class="seg" role="group" aria-label="Velocità dell'orologio">${sp}</div>
      <button class="btn ghost" type="button" data-act="reset" style="margin-top:12px">Ripristina i dati di esempio</button></div>
  </div></div>`;
}

function vIntegrazione() {
  const N = T.nodi;
  const node = (n, cls, tag, to) => `<div class="node ${cls}"><b>${esc(n[0])}${tag ? `<span class="tag">${tag}</span>` : ''}</b><p>${esc(n[1])}</p>${to ? `<p class="to">${esc(to)}</p>` : ''}</div>`;
  const chCard = (badge, cls, title, legge, scrive, nota) => `<div class="card"><h3><span class="lvl ${cls}">${badge}</span> ${esc(title)}</h3><dl><dt>Legge</dt><dd>${esc(legge)}</dd><dt>Scrive</dt><dd>${esc(scrive)}</dd></dl>${nota ? `<p class="small muted" style="margin-bottom:0">${esc(nota)}</p>` : ''}</div>`;
  return `<div class="doc">
  <div class="head"><h1>${esc(T.integrTitolo)}</h1></div>
  <p class="lead">${esc(T.integrLead)}</p>
  <div class="card" style="margin:18px 0">
    <div class="diag">
      ${node(N.browser, '', '')}
      <div class="link both"><span>HTTPS</span></div>
      ${node(N.server, 'srv', 'calendario')}
      <div class="fork three">
        <div><div class="link both"><span>KNX/IP</span></div>${node(N.knx, 'knx', 'principale', '→ ' + N.base[0])}<div class="link both low"><span>bus</span></div></div>
        <div><div class="link both"><span>Wi-Fi</span></div>${node(N.ap, 'ap', 'complementare', '→ ' + N.base[0])}<div class="link both low"><span>pagine</span></div></div>
        <div><div class="link both"><span>Modbus</span></div>${node(T.nodiModbus, 'mb', 'diretto', '→ ' + T.nodiMacchine[0].toLowerCase())}<div class="link both low"><span>RS485</span></div></div>
      </div>
      <div class="fork bottom"><div class="b2">${node(N.base, 'base', '')}</div><div>${node(T.nodiMacchine, 'base mach', '')}</div></div>
    </div>
  </div>
  <h2 style="margin-top:28px">${esc(T.canaliTitolo)}</h2>
  <div class="ch-tab three">
    ${chCard('KNX', 'ridotta', N.knx[0], T.knxLegge, T.knxScrive, '')}
    ${chCard('Wi-Fi', 'programma', N.ap[0], T.apLegge, T.apScrive, T.apNota)}
    ${chCard('Modbus', 'normale', T.nodiModbus[0], T.modbusLegge, T.modbusScrive, T.modbusNota)}
  </div>
  <h2 style="margin-top:28px">${esc(T.progTitolo)}</h2>
  ${T.prog.map(p => `<p>${esc(p)}</p>`).join('')}
  <h2 style="margin-top:28px">${esc(T.ottTitolo)}</h2>
  <p>${esc(T.ott)}</p>
  <h2 style="margin-top:28px">${esc(T.autoTitolo)}</h2>
  <ul>${T.auto.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
  <h2 style="margin-top:28px">${esc(T.sicuriTitolo)}</h2>
  ${T.sicuri.map(p => `<p>${esc(p)}</p>`).join('')}
  <h2 style="margin-top:28px">${esc(T.guastoTitolo)}</h2>
  <p>${esc(T.guasto)}</p>
  <h2 style="margin-top:28px">${esc(T.serveTitolo)}</h2>
  <ul>${T.serve.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
  <div class="card demo-box" style="margin-top:24px"><h2>${esc(T.demoTitolo)}</h2>${T.demo.map(p => `<p>${esc(p)}</p>`).join('')}</div>
  </div>`;
}

const VIEWS = { casa: vCasa, automazioni: vAutomazioni, programma: vProgramma, pdc: vPdc, energia: vEnergia, previsione: vPrevisione, ventilazione: vVentilazione, impianto: vImpianto, integrazione: vIntegrazione };
function render() {
  const h = location.hash.replace(/^#\/?/, '').split('/');
  route = h[0] === 'zona' || VIEWS[h[0]] ? h[0] : 'casa';
  arg = h[1] || null;
  $('#view').innerHTML = route === 'zona' ? vZona(arg) : VIEWS[route]();
  const cur = route === 'zona' ? 'casa' : route;
  document.querySelectorAll('#nav a[data-r]').forEach(a => { const on = a.dataset.r === cur; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  $('#navAltro').classList.toggle('on', !MOB.includes(cur));
  live();
}
function rerender() { const y = window.scrollY; render(); window.scrollTo(0, y); }

/* ---------- comandi ---------- */
const ACT = {
  global(d) { if (S.global === d.v) return; S.global = d.v; cmd(`Casa: livello ${LIV[d.v]}`, 'knx', 'Gateway KNX, livello della casa'); rerender(); },
  level(d) {
    const z = zone(S, arg); if (z.level === d.v) return;
    z.level = d.v; delete z.override;
    if (d.v === 'programma') cmd(`${z.name}: segue il programma «${grp(S, z.group).name}»`, 'app', 'Calendario della web app, poi gateway KNX per il setpoint');
    else cmd(`${z.name}: livello ${LIV[d.v]}`, 'knx', 'Gateway KNX, livello di zona');
    rerender();
  },
  sp(d) {
    const z = zone(S, arg), r = spInfo(S, z); if (r.v === null) return;
    const heat = S.season === 'heat', nv = clamp(Math.round((r.v + Number(d.d)) * 2) / 2, heat ? 10 : 20, heat ? 26 : 30);
    if (z.level === 'normale') z[heat ? 'comfort' : 'comfortC'] = nv;
    else if (z.level === 'ridotta') z[heat ? 'eco' : 'ecoC'] = nv;
    else if (z.level === 'programma') z.override = { v: nv, until: r.end };
    cmd(`${z.name}: setpoint ${n1(nv)} °C${z.level === 'programma' ? ` fino alle ${hm(r.end)}` : ''}`, 'knx', 'Gateway KNX, setpoint di zona');
    live();
  },
  fan(d) { const z = zone(S, arg); if (z.fan === d.v) return; z.fan = d.v; cmd(`${z.name}: fancoil ${FAN[d.v]}`, 'ap', 'Access point, pagina della stanza sulla Base'); rerender(); },
  grp(d) { selGroup = d.v; sel = null; rerender(); },
  slot(d) { sel = { d: +d.d, i: +d.i }; rerender(); },
  desel() { sel = null; rerender(); },
  addslot() { const g = grp(S, selGroup), dd = dayOf(S.t), m = Math.ceil(minOf(S.t) / 15) * 15; addSlot(g, dd, m, Math.min(DAY, m + 120), 20.5); },
  ed(d) {
    const g = grp(S, selGroup), list = g.week[sel.d], s = list[sel.i];
    const prev = list.filter(x => x !== s && x.e <= s.s).reduce((a, x) => Math.max(a, x.e), 0);
    const next = list.filter(x => x !== s && x.s >= s.e).reduce((a, x) => Math.min(a, x.s), DAY);
    const k = d.k, dv = Number(d.d);
    if (k === 'v') s.v = clamp(Math.round((s.v + dv) * 2) / 2, 14, 25);
    if (k === 's') s.s = clamp(s.s + dv, prev, s.e - 15);
    if (k === 'e') s.e = clamp(s.e + dv, s.s + 15, next);
    progChanged(g); rerender();
  },
  delslot() { const g = grp(S, selGroup); g.week[sel.d].splice(sel.i, 1); sel = null; progChanged(g); rerender(); },
  copy(d) {
    const g = grp(S, selGroup), src = g.week[sel.d];
    const days = d.v === 'fer' ? [0, 1, 2, 3, 4] : d.v === 'fest' ? [5, 6] : [0, 1, 2, 3, 4, 5, 6];
    days.forEach(x => { if (x !== sel.d) g.week[x] = src.map(s => ({ ...s })); });
    progChanged(g); rerender();
    toast(`${GIORNI[sel.d]} copiato su ${d.v === 'fer' ? 'Lu–Ve' : d.v === 'fest' ? 'Sa–Do' : 'tutta la settimana'}.`);
  },
  solar() { const g = grp(S, selGroup); g.solar = !g.solar; progChanged(g); rerender(); },
  season(d) {
    if (S.season === d.v) return;
    S.season = d.v; SEASON = d.v;
    S.zones.forEach(z => { z.temp = d.v === 'heat' ? 19.6 + Math.random() * 1.2 : 26.6 + Math.random() * 1.6; z.hum = (z.h0 || 50) + (d.v === 'heat' ? 0 : 8); delete z.override; });
    S.day = newDay(); presim(S);
    cmd(`Stagione: ${d.v === 'heat' ? 'Riscaldamento' : 'Raffrescamento'}`, 'knx', 'Gateway KNX, stagione');
    toast(d.v === 'heat' ? T.toastInverno : T.toastEstate);
    rerender();
  },
  ack() { S.alarm.on = false; addLog(S, 'Avviso della Base segnato come gestito', 'app', 'Solo nella web app'); save(true); rerender(); },
  speed(d) { S.speed = Number(d.v); save(true); rerender(); },
  reset() { const keep = S.speed; S = defaults(); S.speed = keep; SEASON = S.season; sel = null; selGroup = S.groups[0].id; save(true); toast(T.toastReset); rerender(); },
  presmode(d) {
    const p = S.pres; if (p.mode === d.v) return;
    if (d.v === 'casa') { p.people.forEach(x => { x.km = 0; x.r = [0, 0, 0]; }); p.away = false; p.maxKm = 0; addLog(S, 'Tutti a casa', 'app', 'Posizione dei telefoni, nella web app'); }
    else if (!p.away) { p.away = true; p.since = S.t; p.maxKm = 0; addLog(S, 'Tutti fuori casa: parte il conto dei 30 minuti', 'app', 'Posizione dei telefoni, nella web app'); }
    if (d.v === 'rientro' && p.people.every(x => x.km < 0.1)) { p.people.forEach((x, i) => { x.km = [14, 26][i]; x.r = [x.km, x.km, x.km]; }); }
    p.mode = d.v; S.presNow = presRule(S); p.rule = S.presNow.regola; save(true); rerender();
  },
  standby() { S.pres.standby = !S.pres.standby; S.presNow = presRule(S); addLog(S, `Standby dopo 24 ore lontani ${S.pres.standby ? 'consentito' : 'non consentito'}`, 'app', 'Solo nella web app'); save(true); rerender(); },
  skip() { for (let i = 0; i < 360; i++) step(S, true); save(true); toast(T.toastSkip); rerender(); },
  persone(d) { S.persone = clamp(S.persone + Number(d.d), 1, 6); addLog(S, `Persone in casa: ${S.persone}`, 'app', 'Solo nella web app'); save(true); live(); },
  auto(d) { S.auto[d.v] = !S.auto[d.v]; addLog(S, `Automazione «${AUTO_LBL[d.v]}» ${S.auto[d.v] ? 'accesa' : 'spenta'}`, 'app', 'Solo nella web app'); save(true); rerender(); },
  vmcmode(d) { if (S.vmc.mode === d.v) return; S.vmc.mode = d.v; S.vmc.boostUntil = d.v === 'Boost' ? wmod(S.t + 20) : 0; cmd(`Ventilazione: modalità ${d.v}`, 'modbus', 'Modbus TCP, unità di ventilazione'); rerender(); },
  doccia() {
    const z = zone(S, 'bagno'); z.hum = Math.min(92, z.hum + 14); z.temp += 0.4;
    toast(S.vmc.mode === 'Auto' && S.auto.doccia ? T.toastDocciaOk : T.toastDoccia);
    save(true); live();
  },
  price(d) { S.price = clamp(Math.round((S.price + Number(d.d)) * 100) / 100, 0.05, 0.6); save(true); rerender(); },
  param(d) { paramSheet(d.v); }
};
let progT = null;
function progChanged(g) {
  save(true); clearTimeout(progT);
  progT = setTimeout(() => { addLog(S, `Programma «${g.name}» aggiornato`, 'app', 'Calendario della web app, sul piccolo server'); save(true); live(); }, 900);
}
function addSlot(g, d, s, e, v) {
  if (e - s < 15) return;
  let list = [];
  g.week[d].forEach(x => { if (x.e <= s || x.s >= e) list.push(x); else { if (x.s < s) list.push({ ...x, e: s }); if (x.e > e) list.push({ ...x, s: e }); } });
  const nw = { s, e, v }; list.push(nw);
  list = list.filter(x => x.e - x.s >= 15).sort((a, b) => a.s - b.s);
  g.week[d] = list; sel = { d, i: list.indexOf(nw) };
  progChanged(g); rerender();
}

$('#view').addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
  const f = ACT[el.dataset.act]; if (f) { e.preventDefault(); f(el.dataset); }
});
$('#view').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.slot')) { e.preventDefault(); ACT.slot(e.target.dataset); } });

let drag = null;
$('#view').addEventListener('pointerdown', e => {
  const tr = e.target.closest('.track'); if (!tr || e.target.closest('.slot')) return;
  const r = tr.getBoundingClientRect();
  const m = clamp(Math.round((e.clientX - r.left) / r.width * DAY / 15) * 15, 0, DAY);
  drag = { tr, r, d: +tr.dataset.day, a: m, b: m, moved: false, id: e.pointerId, x0: e.clientX };
  const gh = document.createElement('div'); gh.className = 'ghost'; tr.appendChild(gh); drag.gh = gh;
});
window.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  if (Math.abs(e.clientX - drag.x0) > 6) drag.moved = true;
  drag.b = clamp(Math.round((e.clientX - drag.r.left) / drag.r.width * DAY / 15) * 15, 0, DAY);
  const a = Math.min(drag.a, drag.b), b = Math.max(drag.a, drag.b);
  drag.gh.style.left = a / DAY * 100 + '%'; drag.gh.style.width = (b - a) / DAY * 100 + '%';
});
function endDrag(e, cancel) {
  if (!drag || (e && e.pointerId !== drag.id)) return;
  const dd = drag; drag = null; dd.gh.remove();
  if (cancel) return;
  let a = Math.min(dd.a, dd.b), b = Math.max(dd.a, dd.b);
  if (!dd.moved || b - a < 30) { a = clamp(dd.a - 30, 0, DAY - 60); b = a + 60; }
  addSlot(grp(S, selGroup), dd.d, a, b, 20.5);
}
window.addEventListener('pointerup', e => endDrag(e, false));
window.addEventListener('pointercancel', e => endDrag(e, true));
$('#play').addEventListener('click', () => { S.speed = S.speed ? 0 : 1; save(true); if (route === 'impianto') rerender(); else live(); });

/* ---------- fogli ---------- */
function openSheet(html, onClick) {
  const sh = $('#sheet');
  sh.innerHTML = `<div class="in" role="dialog" aria-modal="true">${html}</div>`;
  sh.hidden = false;
  sh.onclick = e => { if (e.target === sh) closeSheet(); else if (onClick) onClick(e); };
  const f = sh.querySelector('.btn.pri') || sh.querySelector('a, button'); if (f) f.focus();
}
function closeSheet() { $('#sheet').hidden = true; }
function intro() {
  openSheet(`<img class="sheet-logo" src="img/rehau.png" alt="REHAU"><div class="sheet-prod">NEA SMART 2.0 · web app</div><h2>${esc(T.introTitolo)}</h2>${T.intro.map((p, i) => `<p${i === T.intro.length - 1 ? ' class="small muted"' : ''}>${esc(p)}</p>`).join('')}
    <div class="acts"><button class="btn pri" type="button" data-x="ok">${esc(T.introOk)}</button><button class="btn" type="button" data-x="int">${esc(T.introTec)}</button></div>`, e => {
    const x = e.target.closest('[data-x]'); if (!x) return;
    try { localStorage.setItem(SEEN, '1'); } catch (er) {}
    closeSheet(); if (x.dataset.x === 'int') location.hash = '#/integrazione';
  });
}
function altro() {
  openSheet(`<h2>Altre schermate</h2><nav class="altro-list">${NAV.filter(([r]) => !MOB.includes(r)).map(([r, l, ic]) => `<a href="#/${r}" data-x="go"><i class="ic">${I[ic]}</i><span>${l}</span></a>`).join('')}</nav>`, e => { if (e.target.closest('[data-x]')) closeSheet(); });
}
function paramSheet(k) {
  const p = PARAMS.find(x => x.k === k); let v = S.pdc.params[k];
  const draw = () => openSheet(`<h2>${esc(p.nome)}</h2><p class="small muted">Codice ${p.k} · registro Modbus ${p.reg} · valore di fabbrica ${pfmt(p, p.fab)}</p>
    <div class="price" style="margin:16px 0"><button class="round" type="button" data-x="-" aria-label="Meno">−</button><b>${pfmt(p, v)}</b><button class="round" type="button" data-x="+" aria-label="Più">+</button></div>
    <p class="small">${esc(T.pdcScriviSpiega)}</p>
    <div class="acts"><button class="btn pri" type="button" data-x="ok">Scrivi e rileggi</button><button class="btn" type="button" data-x="fab">Valore di fabbrica</button><button class="btn ghost" type="button" data-x="no">Annulla</button></div>`, e => {
    const x = e.target.closest('[data-x]'); if (!x) return;
    const a = x.dataset.x;
    if (a === '-' || a === '+') { v = clamp(Math.round((v + (a === '+' ? p.step : -p.step)) / p.step) * p.step, p.min, p.max); draw(); return; }
    if (a === 'fab') { v = p.fab; draw(); return; }
    if (a === 'ok' && v !== S.pdc.params[k]) { S.pdc.params[k] = v; addLog(S, `Pompa di calore: ${p.k} = ${pfmt(p, v)}, scritto e riletto`, 'modbus', `Modbus TCP, registro ${p.reg} della pompa di calore`); save(true); toast(`${T.toastComando} Modbus TCP, registro ${p.reg} della pompa di calore.`); }
    closeSheet(); rerender();
  });
  draw();
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sheet').hidden) { closeSheet(); try { localStorage.setItem(SEEN, '1'); } catch (x) {} } });
$('#demoPill').addEventListener('click', intro);
$('#navAltro').addEventListener('click', e => { e.preventDefault(); altro(); });
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3200); }

/* ---------- orologio ---------- */
setInterval(() => {
  if (!S.speed) return;
  S.acc += S.speed;
  let n = Math.floor(S.acc); S.acc -= n;
  if (n > 0) { while (n--) step(S, false); live(); save(); }
}, 1000);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(true); });
window.addEventListener('hashchange', () => { if (route !== 'programma') sel = null; closeSheet(); render(); window.scrollTo(0, 0); });
let rT; window.addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => { document.querySelectorAll('[data-live]').forEach(el => { el._v = null; }); live(); }, 200); });
render();
let seen = null; try { seen = localStorage.getItem(SEEN); } catch (e) {}
if (!seen) intro();
})();
