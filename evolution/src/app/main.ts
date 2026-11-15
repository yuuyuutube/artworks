/**
 * EVOLUTION MACHINE — observation chamber (STAGE 2 interface).
 * Reads simulation state; changes it only through setEnvironment / introduce / restore.
 */
import {
  Simulation, makeConfig, morphConfig, genomeLength, morphotypeKey, Clock, randomGenome, Rng, traitHistogram, DEFAULT_CONFIG, TRAITS,
  T_SIZE, T_SPEED, T_SENSE, T_REPRO, T_INVEST, sampleNow, type Organism,
} from '../sim';
import { Camera, MIN_ZOOM, MAX_ZOOM, ZOOM_STEP } from './camera';
import { Field } from './field';
import { Creatures, portrait } from './creatures';
import { parseSeed, tickPosition, extinctionTick } from './observation';
import { coloursOf, pigmentCss, TYPE_COLOURS } from './palette';
import { Laboratory } from './laboratory';
import { confirmAction, showNotice } from './dialog';
import { ObserverPane } from './observer-ui';
import { particleCounts } from './anatomy';
import { ChamberArchive } from './archive';
import { Experience } from './experience';
import { openRecord } from './world-record';
import { t, translateLabel, typeName, installLanguageControl } from './i18n';
import { installSelectControls } from './select-control';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const fieldCv = $<HTMLCanvasElement>('field');
const lifeCv = $<HTMLCanvasElement>('life');
const field = new Field(fieldCv);
const life = new Creatures(lifeCv);
const cam = new Camera();
const clock = new Clock(30, 4000);

const params = new URLSearchParams(location.search);
const randomSeed = () => (Math.random() * 1e6) | 0;
/** `?model=4` opens worlds with functional bodies (model 4); the default stays model 3. */
const worldConfig = (seed: number) => (params.get('model') === '4' ? morphConfig({ seed }) : makeConfig({ seed }));
const freshGenome = (rng: Rng) => randomGenome(rng, 0.5, 1, genomeLength(sim.cfg.model), sim.cfg.morphology?.founderSd ?? 0);
let sim = new Simulation(worldConfig(parseSeed(params.get('seed'), randomSeed)));
let laboratory: Laboratory;
let researching = false;
let dialogOpen = false;
let observer: ObserverPane | undefined;
let archive:ChamberArchive|undefined;
let experience:Experience|undefined;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

let selected = -1, hover = -1, following = false;
let lastSeen: Organism | null = null;
let placing: null | 'random' | 'clone' = null;
let animTime = 0;
const dpr = () => Math.min(2, window.devicePixelRatio || 1);

const FUNCTIONAL = [T_SIZE, T_SPEED, T_SENSE, T_REPRO, T_INVEST];
const LABEL: Record<number, string> = {
  [T_SIZE]: 'Size', [T_SPEED]: 'Top speed', [T_SENSE]: 'Sensing range', [T_REPRO]: 'Breeds at', [T_INVEST]: 'Gives offspring',
};
const fmt = (i: number, v: number) => (i === T_REPRO || i === T_INVEST ? `${Math.round(v * 100)}%` : v < 10 ? v.toFixed(2) : v.toFixed(0));

// ---------------------------------------------------------------- charts
function line(cv: HTMLCanvasElement, series: { v: number[]; min: number; max: number; color: string; fill?: string; width?: number }[], marks: number[] = [], ticks: number[] = []) {
  const d = dpr(), w = cv.clientWidth, h = cv.clientHeight;
  if (!w) return;
  if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
  const g = cv.getContext('2d')!;
  g.setTransform(d, 0, 0, d, 0, 0);
  g.clearRect(0, 0, w, h);
  g.strokeStyle = 'rgba(42,23,69,.1)';
  g.lineWidth = 1;
  g.beginPath(); g.moveTo(0, h - 0.5); g.lineTo(w, h - 0.5); g.stroke();
  g.strokeStyle = 'rgba(239,139,69,.7)';
  for (const m of marks) { g.beginPath(); g.moveTo(m * w, h); g.lineTo(m * w, h - 8); g.stroke(); }
  for (const s of series) {
    const n = s.v.length;
    if (n < 2) continue;
    const y = (v: number) => h - 2 - ((v - s.min) / (s.max - s.min || 1)) * (h - 6);
    const xAt = (i: number) => (ticks.length === n ? tickPosition(ticks[i], ticks[0], ticks[n - 1]) : i / (n - 1)) * w;
    const path = () => { let pen = false; for (let i = 0; i < n; i++) { if (!Number.isFinite(s.v[i])) { pen = false; continue; } const x = xAt(i); if (pen) g.lineTo(x,y(s.v[i])); else g.moveTo(x,y(s.v[i])); pen = true; } };
    g.beginPath();
    path();
    if (s.fill) {
      g.save(); g.lineTo(w, h); g.lineTo(0, h); g.closePath(); g.fillStyle = s.fill; g.fill(); g.restore();
      g.beginPath();
      path();
    }
    g.strokeStyle = s.color;
    g.lineWidth = s.width ?? 1.4;
    g.lineJoin = 'round';
    g.stroke();
  }
}

/** Population distribution of a trait as a soft strip, with one individual marked. */
function strip(cv: HTMLCanvasElement, trait: number, value: number) {
  const d = dpr(), w = cv.clientWidth, h = cv.clientHeight;
  if (!w) return;
  if (cv.width !== w * d) { cv.width = w * d; cv.height = h * d; }
  const g = cv.getContext('2d')!;
  g.setTransform(d, 0, 0, d, 0, 0);
  g.clearRect(0, 0, w, h);
  const t = TRAITS[trait], bins = 28;
  const hist = traitHistogram(sim, trait, bins, t.min, t.max);
  const max = Math.max(1, ...hist);
  g.fillStyle = 'rgba(111,191,214,.55)';
  for (let i = 0; i < bins; i++) {
    const bh = (hist[i] / max) * (h - 6);
    g.fillRect((i / bins) * w + 0.5, h - 3 - bh, w / bins - 1, bh);
  }
  g.fillStyle = 'rgba(42,23,69,.15)';
  g.fillRect(0, h - 2, w, 1);
  const x = ((value - t.min) / (t.max - t.min)) * w;
  g.fillStyle = '#2a1745';
  g.beginPath(); g.arc(Math.min(w - 3, Math.max(3, x)), h - 2.5, 3, 0, Math.PI * 2); g.fill();
}

// ---------------------------------------------------------------- notes panel
const traitRows = $('trait-rows');
traitRows.innerHTML = FUNCTIONAL.map((i) =>
  `<div class="trow"><div class="name">${translateLabel(LABEL[i])}</div><canvas id="tr-${i}"></canvas><div class="val" id="tv-${i}"></div></div>`).join('');

function updateNotes() {
  const h = sim.history, last = h[h.length - 1];
  const current = sampleNow(sim);
  const ticks = h.map(s => s.tick);
  const span = Math.max(1, last.span);
  const stats: [string, string][] = [
    [String(sim.orgs.length), 'living now'],
    [last.meanGeneration.toFixed(1), 'mean generation'],
    [Number.isFinite(last.meanParentAge) ? Math.round(last.meanParentAge).toString() : '—', 'ticks per generation'],
    [String(last.founderLineages), 'founding lineages left'],
    [`${(current.resourceFrac * 100).toFixed(1)}%`, 'resource / fertile capacity now'],
    [current.population ? `${(current.meanEnergyFrac * 100).toFixed(1)}%` : '—', 'mean energy / body capacity now'],
    [Math.round((last.births / span) * 1000).toString(), 'births per 1000 ticks'],
    [Math.round((last.deaths / span) * 1000).toString(), 'deaths per 1000 ticks'],
  ];
  $('stats').innerHTML = stats.map(([b, s]) => `<div><b>${b}</b><span>${translateLabel(s)}</span></div>`).join('');
  const t0 = h[0].tick, t1 = Math.max(t0 + 1, last.tick);
  const marks = sim.events.filter((e) => e.tick >= t0 && e.tick <= last.tick && e.type !== 'extinction').map((e) => tickPosition(e.tick, t0, t1));
  const pops = h.map((s) => s.population);
  const typeMax = Math.max(10, ...h.flatMap(s => s.typePop ?? []));
  line($<HTMLCanvasElement>('c-types'), [0,1,2].map(t => ({ v: h.map(s => s.typePop?.[t] ?? NaN), min: 0, max: typeMax, color: TYPE_COLOURS[t] })), [], ticks);
  $('type-scale').textContent = t(`人口尺度 0–${typeMax}；第 ${t0}–${last.tick} 步。橘：游動型，藍綠：節能型，粉：多瓣型。缺失的舊資料保留空白。`,`Population scale 0–${typeMax}; ticks ${t0}–${last.tick}. Orange: forager; teal: grazer; pink: generalist. Missing legacy data is not reconstructed.`);
  $('type-stats').replaceChildren();
  for (let kind = 0; kind < 3; kind++) {
    const row = document.createElement('div'); row.className = 'type-stat'; row.style.borderColor = TYPE_COLOURS[kind];
    const rate = (a?: number[]) => a ? (a[kind] / span).toFixed(3) : t('未記錄','n/a');
    const energy=Number.isFinite(current.typeEnergyFrac[kind])?(current.typeEnergyFrac[kind]*100).toFixed(1)+'%':t('無活體','n/a');
    const births=last.typeBirths?Math.round(last.typeBirths[kind]/span*1000):t('未記錄','n/a'),deaths=last.typeDeaths?Math.round(last.typeDeaths[kind]/span*1000):t('未記錄','n/a');
    row.textContent = t(`${typeName(kind)}：現存 ${current.typePop[kind]} · 能量 ${energy} · 每千步出生／死亡 ${births}／${deaths} · 取食 A／B ${rate(last.typeUptakeA)}／${rate(last.typeUptakeB)} · 維持／移動 ${rate(last.typeFixedCost)}／${rate(last.typeMoveCost)}`,`${sim.cfg.types[kind].name}: ${current.typePop[kind]} living · energy ${energy} · births/deaths per 1000 ticks ${births} / ${deaths} · uptake A/B ${rate(last.typeUptakeA)} / ${rate(last.typeUptakeB)} · maintenance/movement ${rate(last.typeFixedCost)} / ${rate(last.typeMoveCost)}`);
    $('type-stats').append(row);
  }
  const distribution = (a: number[]) => a.map((n,i) => n ? `${i}: ${n}` : '').filter(Boolean).join(' · ') || t('無現存個體','no living organisms');
  $('morph-stats').textContent = t(`節能型角數（角數：個體數）\n${distribution(current.cornerCounts)}\n多瓣型瓣數（瓣數：個體數）\n${distribution(current.lobeCounts)}\n累積出生 ${Number.isFinite(sim.totalBirths)?sim.totalBirths:'舊紀錄未保留'}`,`Grazer corners (count: individuals)\n${distribution(current.cornerCounts)}\nGeneralist lobes (count: individuals)\n${distribution(current.lobeCounts)}\nBirth events ${Number.isFinite(sim.totalBirths)?sim.totalBirths:'not recorded in legacy world'}`);
  if (current.morph) {
    const m = current.morph, pct = (v: number) => `${Math.round(v * 100)}%`;
    $('morph-stats').textContent = t(`身體構造（功能性形態）\n平均附肢槽 ${m.slots.toFixed(2)} · 側向四槽／尾部出現率 ${m.slotFreq.map(pct).join('、')}\n推進／吸收面積 ${m.propArea.toFixed(3)}／${m.absArea.toFixed(3)} · 長寬比 ${m.elong.toFixed(2)} · 感測張角 ${m.sensorSpread.toFixed(2)}\n由身體算出的平均最高游速 ${m.vmax.toFixed(2)} · 轉向率 ${m.agility.toFixed(3)}\n現存構造型 ${m.distinct} 種；最多：${m.top.slice(0, 4).map(([k, n]) => `${k} ${n}`).join(' · ')}\n（P 推進、A 吸收、- 無；直線後為尾部）\n累積出生 ${sim.totalBirths}`,`Body structure (functional morphology)\nmean expressed slots ${m.slots.toFixed(2)} · lateral 1-4 / tail frequency ${m.slotFreq.map(pct).join(', ')}\npropulsive / absorptive area ${m.propArea.toFixed(3)} / ${m.absArea.toFixed(3)} · aspect ${m.elong.toFixed(2)} · sensor half-angle ${m.sensorSpread.toFixed(2)}\nmean body-derived top speed ${m.vmax.toFixed(2)} · turn rate ${m.agility.toFixed(3)}\n${m.distinct} structural classes alive; most common: ${m.top.slice(0, 4).map(([k, n]) => `${k} ${n}`).join(' · ')}\n(P propulsive, A absorptive, - absent; tail after the bar)\nBirth events ${sim.totalBirths}`);
  }
  if (current.morph && !current.population) $('morph-stats').textContent = t('目前沒有活體；下圖保留既有形態樣本，缺失讀數留白。', 'No living organisms; recorded morphology samples remain below, with gaps for missing values.');
  if (sim.cfg.morphology?.functional === false) $('morph-stats').textContent += t('\n中性對照：圖表功能量是遺傳形態的推算值；實際運動、成本與感測使用固定參考身體。', '\nNeutral control: chart functions describe genetic bodies; actual movement, costs and sensors use a fixed reference body.');
  const countMean = (a?: number[]) => { const n = a?.reduce((sum,v) => sum+v,0) ?? 0; return n ? a!.reduce((sum,v,i) => sum+v*i,0)/n : NaN; };
  const countMax = Math.max(sim.cfg.morph.corners.max, sim.cfg.morph.lobes.max);
  if (sim.cfg.model < 4) line($<HTMLCanvasElement>('c-morph'), [{ v: h.map(s => countMean(s.cornerCounts)), min: 3, max: countMax, color: TYPE_COLOURS[1] },{ v: h.map(s => countMean(s.lobeCounts)), min: 3, max: countMax, color: TYPE_COLOURS[2] }], [], ticks);
  $('morph-scale').textContent = t(`族群平均值，尺度 3–${countMax}；第 ${t0}–${last.tick} 步。藍綠：角數，粉：瓣數。空白表示該群缺席或未記錄，完整頻數見匯出樣本。`,`Recorded population means, scale 3–${countMax}; ticks ${t0}–${last.tick}. Teal: corners; pink: lobes. Gaps mean absent/unrecorded populations. Individual count frequencies are in exported samples.`);
  $('morph-reading').textContent = sim.cfg.model === 4 ? t('模型4：保留豆形、五角形、四瓣的類別外觀，主體比例也維持舊設計，節能型與多瓣型接近1:1（顯示放大1.5倍）；附肢長寬、方向來自遺傳形態，基點接合外觀膜面，選取時的虛線另顯示實際功能幾何。類別輪廓與內部紋理是視覺風格，力學主體仍是橢圓；P偏推進、A偏吸收，色系仍由中性標記決定。游動型保留外伸觸角，節能型以核周伸向膜內的細絲、多瓣型以瓣內遺傳粒子呈現。每角一條細絲，僅伸展長度對應感測距離；粒子分布對應感測張角／距離，粒子數仍是中性遺傳外觀；選取後的點線才是實際感測距離。最高速由身體推導，舊最高速基因不再作為功能讀數。', 'Model 4: original bean, pentagon and four-lobed silhouettes keep their original proportions (grazer and generalist near 1:1), at ×1.5 display scale. Class contours and internal textures are presentation; the mechanical body is an ellipse. Appendage dimensions and axes come from inherited morphology; their bases fit the art membrane. Selected dashed outlines show exact functional geometry. P is mainly propulsive, A mainly absorptive; colour markers remain neutral. Only foragers have external antennae. Grazers use internal nucleus-to-membrane filaments; generalists use inherited particles inside their lobes. One filament per polygon corner; only filament length encodes sensing range. Particle layout encodes sensing angle/range; particle count remains neutral decoration. Selected dotted rays show actual sensing reach. Top speed is body-derived; the legacy speed gene is not functional.') : '';
  $('legacy-reading').hidden = sim.cfg.model === 4;
  const morphChart = $<HTMLCanvasElement>('c-morph');
  if (sim.cfg.model === 4) {
    const colours = ['#507caa', '#6baf92', '#cc9461', '#9b80b5', '#d57689'];
    line(morphChart, colours.map((color,i) => ({ v: h.map(s => s.morph?.slotFreq[i] ?? NaN), min: 0, max: 1, color })), [], ticks);
    morphChart.setAttribute('aria-label', t('五個附肢槽位的出現率歷史', 'History of expression frequencies for five appendage slots'));
    $('morph-scale').textContent = t(`槽位出現率 0–100%；第 ${t0}–${last.tick} 步。側槽1藍、2綠、3橙、4紫；尾槽粉。缺失樣本留白。`, `Slot frequencies 0–100%; ticks ${t0}–${last.tick}. Lateral 1 blue, 2 green, 3 orange, 4 purple; tail pink. Missing samples remain blank.`);
  } else morphChart.setAttribute('aria-label', t('平均角數與瓣數紀錄', 'Recorded mean corner and lobe counts'));
  $('morph-functions').hidden = sim.cfg.model !== 4;
  if (sim.cfg.model === 4) {
    $<HTMLCanvasElement>('c-morph-functions').setAttribute('aria-label', t('推進面積、吸收面積與衍生最高速紀錄', 'Propulsive area, absorptive area and derived top speed'));
    const areaMax = Math.max(.1, ...h.flatMap(s => s.morph ? [s.morph.propArea,s.morph.absArea] : []).filter(Number.isFinite));
    const speedMax = Math.max(.1, ...h.map(s => s.morph?.vmax ?? 0).filter(Number.isFinite));
    line($<HTMLCanvasElement>('c-morph-functions'), [
      { v: h.map(s => s.morph?.propArea ?? NaN), min: 0, max: areaMax, color: '#507caa' },
      { v: h.map(s => s.morph?.absArea ?? NaN), min: 0, max: areaMax, color: '#6baf92' },
      { v: h.map(s => s.morph?.vmax ?? NaN), min: 0, max: speedMax, color: '#d57689' },
    ], [], ticks);
    $('morph-function-scale').textContent = t(`藍：推進面積，綠：吸收面積（相對主體面積，0–${areaMax.toFixed(2)}）；粉：最高速（距離／步，0–${speedMax.toFixed(2)}）。使用兩種尺度。`, `Blue: propulsive area, green: absorptive area (relative to body area, 0–${areaMax.toFixed(2)}); pink: top speed (units/tick, 0–${speedMax.toFixed(2)}). Two different scales.`);
  }
  line($('c-pop') as HTMLCanvasElement, [
    { v: h.map((s) => s.resourceFrac), min: 0, max: 1, color: '#6fbfd6', fill: 'rgba(111,191,214,.16)' },
    { v: h.map((s) => s.resourceFracB ?? NaN), min: 0, max: 1, color: '#6baf92' },
    { v: pops, min: 0, max: Math.max(100, ...pops) * 1.1, color: '#2a1745', width: 1.6 },
  ], marks, ticks);
  $('pop-scale').textContent = t(`第 ${t0.toLocaleString()}–${last.tick.toLocaleString()} 步 · 人口 0–${Math.ceil(Math.max(100,...pops)*1.1)} · 食物 0–100%（A藍／B綠）。目前 A ${(current.resourceFrac*100).toFixed(1)}%、B ${(current.resourceFracB*100).toFixed(1)}%。最近樣本：第 ${last.tick.toLocaleString()} 步。`,`Ticks ${t0.toLocaleString()}–${last.tick.toLocaleString()} · population 0–${Math.ceil(Math.max(100, ...pops) * 1.1)} · resources 0–100% (A blue, B green). Now A ${(current.resourceFrac*100).toFixed(1)}%, B ${(current.resourceFracB*100).toFixed(1)}%. Latest recorded sample: tick ${last.tick.toLocaleString()}.`);
  for (const i of FUNCTIONAL) {
    $(`tr-${i}`).parentElement!.hidden = sim.cfg.model === 4 && i === T_SPEED;
    if (sim.cfg.model === 4 && i === T_SPEED) continue;
    const trait = TRAITS[i];
    const v = h.map((s) => s.population ? s.traitMean[i] : NaN);
    const observed = v.filter(Number.isFinite);
    // auto-range, but never narrower than 15 % of the gene's range, so noise is not drawn as a trend
    const lo = observed.length ? Math.min(...observed) : trait.min, hi = observed.length ? Math.max(...observed) : trait.max, mid = (lo + hi) / 2, half = Math.max((hi - lo) / 2 * 1.15, (trait.max - trait.min) * 0.075);
    const range = `${fmt(i, mid - half)}–${fmt(i, mid + half)}`;
    line($(`tr-${i}`) as HTMLCanvasElement, [{ v, min: mid - half, max: mid + half, color: '#2a1745' }], [], ticks);
    $(`tv-${i}`).innerHTML = last.population ? `${fmt(i, last.traitMean[i])}<small>± ${fmt(i, last.traitSd[i])} ${t('標準差','SD')}</small><small>${t('尺度','scale')} ${range}</small>` : '—';
  }
  const tv = h.map((s) => s.traitGeneVar), bv = h.map((s) => s.brainGeneVar);
  line($('c-div') as HTMLCanvasElement, [
    { v: tv, min: 0, max: Math.max(0.05, ...tv), color: '#2a1745' },
    { v: bv, min: 0, max: Math.max(0.05, ...bv), color: '#ef8b45' },
  ], [], ticks);
  $('div-scale').textContent = t(`基因變異數；身體尺度 0–${Math.max(.05,...tv).toFixed(3)}，行為尺度 0–${Math.max(.05,...bv).toFixed(3)}。最近：${last.population?`${last.traitGeneVar.toFixed(3)}／${last.brainGeneVar.toFixed(3)}`:'無現存個體'}。`,`Raw gene variance; body scale 0–${Math.max(0.05, ...tv).toFixed(3)}, controller scale 0–${Math.max(0.05, ...bv).toFixed(3)}. Latest: ${last.population ? `${last.traitGeneVar.toFixed(3)} / ${last.brainGeneVar.toFixed(3)}` : 'no living population'}.`);
  const ev = sim.events.slice(-7).reverse();
  $('events').replaceChildren();
  for (const e of ev.length ? ev : [null]) {
    const li = document.createElement('li'), tick = document.createElement('span');
    tick.textContent = e ? e.tick.toLocaleString() : '—';
    li.append(tick, document.createTextNode(e ? describe(e.type, e.detail) : t('還沒有介入紀錄，水域正自行運作。','No interventions yet. The world is running on its own.')));
    $('events').appendChild(li);
  }
}
function describe(type: string, detail: string): string {
  if (type === 'extinction') return t('最後一個生命已離開。','The last organism died.');
  if (type === 'introduction') {
    try { const d = JSON.parse(detail); return t(`放入第 ${d.id} 號${typeName(d.type)}，角數 ${d.corners||'—'}、瓣數 ${d.lobes||'—'}，位置（${Number(d.x).toFixed(1)}，${Number(d.y).toFixed(1)}）。`,`Released #${d.id}, type ${d.type}, corners ${d.corners || 'n/a'}, lobes ${d.lobes || 'n/a'} at (${Number(d.x).toFixed(1)}, ${Number(d.y).toFixed(1)}).`); }
    catch { return t(`放入一個新住客（${detail}）。`,`A newcomer was released (${detail}).`); }
  }
  try {
    const p = JSON.parse(detail);
    const parts: string[] = [];
    if (p.regrowthRate !== undefined) parts.push(`${t('補充速率','productivity')} ×${(p.regrowthRate / DEFAULT_CONFIG.env.regrowthRate).toFixed(2)}`);
    if (p.cellCapacity !== undefined) parts.push(`${t('容量','richness')} ${p.cellCapacity}`);
    return t(`${p.resource??'A'}類食物已調整：${parts.join('、')}。`,`Resource ${p.resource ?? 'A'} changed: ${parts.join(', ')}.`);
  } catch { return detail; }
}

// ---------------------------------------------------------------- specimen card
const specTraits = $('spec-traits');
specTraits.innerHTML = FUNCTIONAL.map((i) =>
  `<div class="trait"><span>${translateLabel(LABEL[i])}</span><canvas id="st-${i}"></canvas><span class="v" id="sv-${i}"></span></div>`).join('') +
  `<div class="trait"><span>Lineage colour</span><span id="st-hue"></span><span class="v">neutral</span></div>`;

function select(id: number) {
  if(id!==selected)$('specimen').scrollTop=0;
  if(id>=0 && experience?.mode==='watch')experience.setMode('explore');
  if(id>=0 && climate.classList.contains('open')){climate.classList.remove('open');$('climate-toggle').setAttribute('aria-expanded','false');}
  selected = id;
  following = following && id >= 0;
  $('specimen').hidden = id < 0;
  $('specimen').classList.remove('dead');
  lastSeen = sim.orgs.find((o) => o.id === id) ?? null;
  updateSpecimen();
}
function updateSpecimen() {
  if (selected < 0) return;
  const o = sim.orgs.find((x) => x.id === selected);
  const dead = !o;
  if (o) lastSeen = o;
  const s = lastSeen;
  if (!s) return;
  $('specimen').classList.toggle('dead', dead);
  $('spec-kicker').textContent = dead ? t('個體資料 · 已離開','Specimen · deceased') : s.parentId < 0 ? t('個體資料 · 起始成員','Specimen · founder') : t('個體資料','Specimen');
  $('spec-title').textContent = archive?.selectedName(s.id)||t(`第 ${s.id.toLocaleString()} 號`,`No. ${s.id.toLocaleString()}`);
  $('spec-lineage').textContent = s.parentId < 0
    ? (s.founderId === s.id && s.birthTick > 0 ? t('中途加入觀察箱','Released into the chamber') : t('起始家族的一員','One of the founders'))
    : t(`起始成員 ${s.founderId} 的第 ${s.generation} 代 · 親代 ${s.parentId}`,`Generation ${s.generation} of founder ${s.founderId} · child of ${s.parentId}`);
  const e = s.energy / s.ph.capacity;
  $('spec-vitals').innerHTML = [
    [`${s.age.toLocaleString()}`, 'ticks old'],
    [`${s.offspring}`, 'offspring'],
    [`${(o ? o.speed : 0).toFixed(2)}`, 'world units / tick'],
    [`${Math.round(e * 100)}%<div class="bar"><i style="width:${Math.min(100, e * 100)}%"></i></div>`, 'energy reserve'],
  ].map(([b, l]) => `<div><b>${b}</b><span>${translateLabel(l)}</span></div>`).join('');
  for (const i of FUNCTIONAL) {
    $(`st-${i}`).parentElement!.hidden = sim.cfg.model === 4 && i === T_SPEED;
    if (sim.cfg.model === 4 && i === T_SPEED) continue;
    strip($(`st-${i}`) as HTMLCanvasElement, i, s.ph.traits[i]);
    $(`sv-${i}`).textContent = fmt(i, s.ph.traits[i]);
  }
  const { warm, cool } = coloursOf(s.ph.traits, s.type);
  $('spec-ecology').textContent = t(`${typeName(s.type)} · 角數 ${s.corners||'—'} · 瓣數 ${s.lobes||'—'} · 游速上限 ${s.ph.vmax.toFixed(2)} 距離／步 · 食物偏好 A／B ${s.ph.affA}／${s.ph.affB} · 每步取食上限 ${s.ph.intakeMax.toFixed(3)} 能量 · 每步維持 ${s.ph.fixedCost.toFixed(3)} 能量 · 新生建造代價 ${s.ph.buildCost.toFixed(3)} 能量。角瓣差異在新生子代出現。`,`${sim.cfg.types[s.type].name} · corners ${s.corners || 'n/a'} · lobes ${s.lobes || 'n/a'} · actual speed ceiling ${s.ph.vmax.toFixed(2)} units/tick · affinity A/B ${s.ph.affA}/${s.ph.affB} · intake ceiling ${s.ph.intakeMax.toFixed(3)} energy/tick · maintenance ${s.ph.fixedCost.toFixed(3)} energy/tick · body cost ${s.ph.buildCost.toFixed(3)} energy. Count traits change only in offspring.`);
  if (s.ph.morph && s.ph.fn) {
    const m = s.ph.morph, f = s.ph.fn;
    $('spec-ecology').textContent = t(`${typeName(s.type)} · 構造型 ${morphotypeKey(m)}（P 推進、A 吸收、- 無；直線後為尾部）· 附肢 ${m.appendages.map(a => `${a.paired ? '側對' : '尾'}${a.slot + 1} 長${a.len.toFixed(2)} ${a.kind >= .5 ? '推進' : '吸收'}`).join('、') || '無，只靠體表纖毛'} · 身體長寬比 ${m.elong.toFixed(2)} · 由身體算出的最高游速 ${f.vmax.toFixed(2)} 距離／步、轉向率 ${f.agility.toFixed(3)} 弧度／步 · 前向阻力 ${f.drag.toFixed(2)} · 感測張角 ${m.sensorSpread.toFixed(2)} · 食物偏好 A／B ${s.ph.affA}／${s.ph.affB} · 每步取食上限 ${s.ph.intakeMax.toFixed(3)} · 每步維持 ${s.ph.fixedCost.toFixed(3)} · 新生建造代價 ${s.ph.buildCost.toFixed(3)} 能量。${sim.cfg.morphology?.functional === false ? '中性對照：外形保留遺傳差異，力學與感測使用固定參考身體。' : ''}`,`${sim.cfg.types[s.type].name} · structure ${morphotypeKey(m)} (P propulsive, A absorptive, - absent; tail after the bar) · appendages ${m.appendages.map(a => `${a.paired ? 'pair' : 'tail'} ${a.slot + 1} length ${a.len.toFixed(2)} ${a.kind >= .5 ? 'propulsive' : 'absorptive'}`).join(', ') || 'none, surface cilia only'} · aspect ${m.elong.toFixed(2)} · body-derived top speed ${f.vmax.toFixed(2)} units/tick, turn rate ${f.agility.toFixed(3)} rad/tick · forward drag ${f.drag.toFixed(2)} · sensor half-angle ${m.sensorSpread.toFixed(2)} · affinity A/B ${s.ph.affA}/${s.ph.affB} · intake ceiling ${s.ph.intakeMax.toFixed(3)} · maintenance ${s.ph.fixedCost.toFixed(3)} · body cost ${s.ph.buildCost.toFixed(3)} energy. ${sim.cfg.morphology?.functional === false ? 'Neutral control: inherited shapes vary; mechanics and sensing use a fixed reference body.' : ''}`);
  }
  if (s.type === 2 && !s.ph.morph) $('spec-ecology').textContent += t(` 各瓣遺傳粒子：${particleCounts(s).join('／')}。`,` Inherited particles by lobe: ${particleCounts(s).join(' / ')}.`);
  $('st-hue').innerHTML = `<i class="swatch" style="background:${pigmentCss(cool)}"></i><i class="swatch" style="background:${pigmentCss(warm)}"></i>`;
  ($('spec-follow') as HTMLButtonElement).classList.toggle('on', following);
  $('spec-follow').setAttribute('aria-pressed',String(following&&!dead));
  ($('spec-follow') as HTMLButtonElement).disabled = dead;
  if (dead) { $('spec-lineage').textContent += t(` · 存活 ${s.age.toLocaleString()} 步後離開`,` · died at ${s.age.toLocaleString()} ticks`); following = false; }
  archive?.refreshSelected();
}
$('spec-close').onclick = () => select(-1);
$('spec-follow').onclick = () => { following = !following; if (!following) cam.zoom = Math.max(1, cam.zoom); updateSpecimen(); };
$('spec-clone').onclick = () => setPlacing('clone');

// ---------------------------------------------------------------- climate, placement, files
const prod = $<HTMLInputElement>('i-prod'), rich = $<HTMLInputElement>('i-rich');
const resourceChoice = $<HTMLSelectElement>('i-resource');
const activeResource = () => resourceChoice.value as 'A' | 'B';
const activeEnv = () => activeResource() === 'A' ? sim.env : sim.envB;
resourceChoice.onchange = syncClimate;
function syncClimate() {
  const env = activeEnv();
  const p = env.regrowthRate / DEFAULT_CONFIG.env.regrowthRate;
  prod.value = String(p);
  rich.min = '0'; rich.value = String(env.cellCapacity);
  $('o-prod').textContent = `×${p.toFixed(2)}`;
  $('o-rich').textContent = env.cellCapacity.toFixed(1);
  prod.disabled = rich.disabled = activeResource() === 'B' && sim.cfg.model === 1;
  $<HTMLSelectElement>('i-type').disabled = sim.cfg.model === 1;
}
prod.oninput = () => { $('o-prod').textContent = `×${Number(prod.value).toFixed(2)}`; };
rich.oninput = () => { $('o-rich').textContent = Number(rich.value).toFixed(1); };
prod.onchange = () => {
  const p = Number(prod.value);
  sim.setEnvironment({ regrowthRate: DEFAULT_CONFIG.env.regrowthRate * p, influx: DEFAULT_CONFIG.env.influx * p }, activeResource());
  updateNotes();
};
rich.onchange = () => { sim.setEnvironment({ cellCapacity: Number(rich.value) }, activeResource()); updateNotes(); };

function setPlacing(mode: typeof placing) {
  placing = mode;
  lifeCv.classList.toggle('placing', !!mode);
  const toast = $('toast');
  toast.hidden = !mode;
  if (mode) toast.textContent = mode === 'clone' ? t(`點擊水域放入第 ${selected} 號的同源個體 · Esc 取消`,`Click to place a clone of No. ${selected} · Esc to cancel`) : t('點擊水域放入新住客 · Esc 取消','Click to release a random newcomer · Esc to cancel');
}
$('b-release').onclick = () => setPlacing('random');

function load(next: Simulation) {
  sim = next;
  clock.reset();
  setPlacing(null);
  hover = -1;
  animTime = 0;
  life.reset();
  select(-1);
  following = false;
  resize();
  cam.reset();
  cam.clamp();
  syncClimate();
  updateNotes();
  params.set('seed', String(sim.cfg.seed));
  if (sim.cfg.model === 4) params.set('model', '4'); else params.delete('model');
  history.replaceState(null, '', `?${params}`);
  observer?.worldChanged(sim);
  archive?.worldChanged(sim);
}
const confirmReplace = () => confirmAction({ title:t('取代目前的觀察箱？','Replace the current chamber?'),message:t('目前尚未儲存的進度與介入將被取代。若想保留這個世界，請先取消並儲存快照。','Unsaved progress and interventions will be replaced. Cancel and export a snapshot first to keep this world.'),accept:t('取代世界','Replace world'),cancel:t('保留目前世界','Keep current world') });
async function newWorld() { if (await confirmReplace()) load(new Simulation(worldConfig(randomSeed()))); }
$('b-new').onclick = newWorld;
$('b-ext-new').onclick = newWorld;
$('b-ext-release').onclick = () => {
  const rng = new Rng(randomSeed());
  for (let i = 0; i < 40; i++) sim.introduce(freshGenome(rng), rng.next() * sim.cfg.width, rng.next() * sim.cfg.height, sim.cfg.founders.energyFrac, { type: sim.cfg.model === 1 ? 0 : i % 3 });
};
$('b-save').onclick = () => {
  if(archive){archive.export();return;}
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(sim.snapshot())], { type: 'application/json' }));
  a.download = `evolution-seed${sim.cfg.seed}-tick${sim.tick}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('b-load').onclick = () => $('f-load').click();
$<HTMLInputElement>('f-load').onchange = async (e) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;
  try {
    const value=JSON.parse(await file.text());
    openRecord(value);
    if (await confirmReplace()) archive ? archive.open(value) : load(openRecord(value).sim);
  }
  catch (err) { await showNotice(t('無法開啟快照','Unable to open snapshot'), String(err)); }
  finally { (e.target as HTMLInputElement).value = ''; }
};

// ---------------------------------------------------------------- transport
const SPEEDS = [1, 4, 16, 64];
let speed = 1, paused = false;
SPEEDS.forEach((s) => {
  const b = document.createElement('button');
  b.textContent = `×${s}`;
  b.setAttribute('aria-label', `Target speed ${s} times (${30 * s} ticks per second)`);
  b.onclick = () => { speed = s; paused = false; applySpeed(); };
  $('speeds').appendChild(b);
});
function applySpeed() {
  clock.paused = paused || researching || dialogOpen;
  clock.ticksPerSecond = 30 * speed;
  Array.from($('speeds').children).forEach((b, i) => { b.classList.toggle('on', SPEEDS[i] === speed && !clock.paused); b.setAttribute('aria-pressed', String(SPEEDS[i] === speed && !clock.paused)); (b as HTMLButtonElement).disabled = researching; });
  $('b-play').textContent = clock.paused ? '▶' : '❚❚';
  $('b-play').setAttribute('aria-label', clock.paused ? 'Play' : 'Pause');
  $<HTMLButtonElement>('b-play').disabled = researching;
}
$('b-play').onclick = () => { paused = !paused; applySpeed(); };
function syncZoom() {
  const label=`${Number(cam.zoom.toFixed(3))}×`;
  if($('zoom-value').textContent!==label)$('zoom-value').textContent=label;
  ($('b-zin') as HTMLButtonElement).disabled=cam.zoom>=MAX_ZOOM;
  ($('b-zout') as HTMLButtonElement).disabled=cam.zoom<=MIN_ZOOM;
}
$('b-zin').onclick = () => {following=false;cam.zoomAt(cam.vw / 2, cam.vh / 2, cam.zoom * ZOOM_STEP);syncZoom();};
$('b-zout').onclick = () => {following=false;cam.zoomAt(cam.vw / 2, cam.vh / 2, cam.zoom / ZOOM_STEP);syncZoom();};

const climate = $('climate');
$('climate-toggle').onclick = () => {
  const open = climate.classList.toggle('open'); $('climate-toggle').setAttribute('aria-expanded', String(open));
  if(open){$('specimen').hidden=true;experience?.closeExtras();}
  else if(selected>=0)$('specimen').hidden=false;
};

const notes = $('notes');
function toggleNotes(open = !notes.classList.contains('open')) {
  if(open){experience?.closeExtras();if(!$('vault-panel').hidden)archive?.setOpen(false);}
  if (open && observer?.isOpen) observer.setOpen(false);
  notes.classList.toggle('open', open);
  notes.setAttribute('aria-hidden', String(!open));
  notes.inert = !open;
  $('notes-toggle').setAttribute('aria-expanded', String(open));
  if (open) updateNotes();
  (open ? $('notes-close') : $('notes-toggle')).focus();
}
$('notes-toggle').onclick = () => {if(experience?.mode==='watch')experience.setMode('research');else toggleNotes();};
$('notes-close').onclick = () => toggleNotes(false);

// ---------------------------------------------------------------- pointer
let down: { x: number; y: number; cx: number; cy: number; moved: boolean } | null = null;
const touches=new Map<number,[number,number]>();
let pinch:{distance:number;zoom:number}|null=null;
let suppressTap=false;
const local = (e: PointerEvent | WheelEvent) => { const r = lifeCv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const pickRadius = () => Math.max(6, 16 / cam.s);
function pickOrganism(x: number, y: number): Organism | null {
  let picked: Organism | null = null, nearest = Infinity;
  for (const o of sim.orgs) {
    const v = life.vis.get(o.id), dx = x - (v?.lx ?? o.x), dy = y - (v?.ly ?? o.y);
    const dist = dx * dx + dy * dy, radius = Math.max(pickRadius(), v?.shape.ext ?? o.ph.radius * 2);
    if (dist <= radius * radius && dist < nearest) { nearest = dist; picked = o; }
  }
  return picked;
}
lifeCv.addEventListener('pointerdown', (e) => {
  const [x, y] = local(e);
  touches.set(e.pointerId,[x,y]);
  if(touches.size>=2){const [a,b]=[...touches.values()];pinch={distance:Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1])),zoom:cam.zoom};down=null;suppressTap=true;following=false;lifeCv.setPointerCapture(e.pointerId);return;}
  suppressTap=false;
  down = { x, y, cx: cam.x, cy: cam.y, moved: false };
  lifeCv.setPointerCapture(e.pointerId);
});
lifeCv.addEventListener('pointermove', (e) => {
  const [x, y] = local(e);
  if(touches.has(e.pointerId))touches.set(e.pointerId,[x,y]);
  if(pinch && touches.size>=2){const [a,b]=[...touches.values()];cam.zoomAt((a[0]+b[0])/2,(a[1]+b[1])/2,pinch.zoom*Math.hypot(a[0]-b[0],a[1]-b[1])/pinch.distance);return;}
  if (down) {
    if (!down.moved && Math.hypot(x - down.x, y - down.y) > 5) { down.moved = true; following = false; lifeCv.classList.add('dragging'); }
    if (down.moved) { cam.x = down.cx - (x - down.x) / cam.s; cam.y = down.cy - (y - down.y) / cam.s; cam.clamp(); }
    return;
  }
  const [wx, wy] = cam.toWorld(x, y);
  hover = pickOrganism(wx, wy)?.id ?? -1;
  lifeCv.classList.toggle('over', hover >= 0 && !placing);
});
lifeCv.addEventListener('pointerup', (e) => {
  touches.delete(e.pointerId);
  if(suppressTap){if(touches.size===0){pinch=null;suppressTap=false;}return;}
  lifeCv.classList.remove('dragging');
  if (!down) return;
  const moved = down.moved;
  down = null;
  if (moved) return;
  const [x, y] = local(e);
  const [wx, wy] = cam.toWorld(x, y);
  if (wx < 0 || wy < 0 || wx > sim.cfg.width || wy > sim.cfg.height) { if (!placing) select(-1); return; }
  if (placing) {
    const src = placing === 'clone' ? (sim.orgs.find((o) => o.id === selected) ?? lastSeen) : null;
    const o = sim.introduce(src ? src.genome : freshGenome(new Rng(randomSeed())), wx, wy, sim.cfg.founders.energyFrac, src ? { type: src.type, corners: src.corners, lobes: src.lobes } : { type: sim.cfg.model === 1 ? 0 : Number($<HTMLSelectElement>('i-type').value) });
    setPlacing(null);
    select(o.id);
    return;
  }
  select(pickOrganism(wx, wy)?.id ?? -1);
});
lifeCv.addEventListener('pointerleave', () => { hover = -1; });
lifeCv.addEventListener('pointercancel', e => { touches.delete(e.pointerId);pinch=null;suppressTap=touches.size>0;down = null; lifeCv.classList.remove('dragging'); });
lifeCv.addEventListener('wheel', (e) => {
  e.preventDefault();
  const [x, y] = local(e);
  following = false;
  cam.zoomAt(x, y, cam.zoom * Math.exp(-e.deltaY * 0.0015));
}, { passive: false });

window.addEventListener('keydown', (e) => {
  if (dialogOpen) return;
  const target = e.target as HTMLElement;
  if (target.closest('input, textarea, select, [contenteditable="true"]') || e.altKey || e.ctrlKey || e.metaKey) return;
  // Preserve native Space/Enter activation on focused controls.
  if (e.code === 'Space' && target.closest('button, a')) return;
  if (e.code === 'Space') { paused = !paused; applySpeed(); e.preventDefault(); }
  else if (e.key >= '1' && e.key <= '4') { speed = SPEEDS[Number(e.key) - 1]; paused = false; applySpeed(); }
  else if (e.key === 'n' || e.key === 'N') toggleNotes();
  else if ((e.key === 'f' || e.key === 'F') && selected >= 0 && sim.orgs.some(o => o.id === selected)) { following = !following; updateSpecimen(); }
  else if (e.key === '[' || e.key === ']') {
    const i = sim.orgs.findIndex(o => o.id === selected), n = sim.orgs.length;
    if (n) { const o = sim.orgs[(i + (e.key === ']' ? 1 : n - 1) + n) % n]; select(o.id); cam.x = o.x; cam.y = o.y; cam.clamp(); }
    e.preventDefault();
  }
  else if (e.key === 'Escape') { if (placing) setPlacing(null); else if(!$('vault-panel').hidden)archive?.setOpen(false);else if(!$('sound-panel').hidden){experience?.closeSound();$('sound-toggle').focus();}else if(!$('onboarding').hidden)experience?.closeExtras();else if (observer?.isOpen) observer.setOpen(false); else if (notes.classList.contains('open')) toggleNotes(false); else select(-1); }
  wake();
});

// idle: chrome fades away while the visitor just watches
let idleTimer = 0;
function wake() {
  document.body.classList.remove('idle');
  clearTimeout(idleTimer);
  idleTimer = window.setTimeout(() => {
    if (!notes.classList.contains('open') && !climate.classList.contains('open') && $('specimen').hidden && !observer?.isOpen && !placing && $('vault-panel').hidden && $('sound-panel').hidden && $('onboarding').hidden && !document.activeElement?.closest('button, a, input, #notes')) document.body.classList.add('idle');
  }, 7000);
}
['pointermove', 'pointerdown', 'wheel', 'touchstart'].forEach((ev) => window.addEventListener(ev, wake, { passive: true }));
window.addEventListener('focusin', wake);

function resize() {
  cam.resize(window.innerWidth, window.innerHeight, sim.cfg.width, sim.cfg.height);
}
window.addEventListener('resize', resize);

// ---------------------------------------------------------------- main loop
let lastT = performance.now(), lastPanel = 0, frameMs = 0;
let rateStart = lastT, rateTicks = 0, actualRate = 0;
let renderedWorld:Simulation|undefined,renderedView='';
document.addEventListener('visibilitychange', () => { lastT = performance.now(); rateStart = lastT; rateTicks = 0; });
function frame(now: number) {
  const frameStart = performance.now();
  const elapsed = Math.max(0, (now - lastT) / 1000);
  const dt = Math.min(0.1, elapsed);
  lastT = now;
  if (document.hidden) { requestAnimationFrame(frame); return; }
  const before = sim.tick;
  let n = clock.advance(dt);
  const deadline = performance.now() + 11;
  while (n > 1 && performance.now() < deadline) { const k = Math.min(n - 1, 8); sim.step(k); n -= k; }
  if (n >= 1) { life.capturePrev(sim); sim.step(1); }
  const live = clock.paused ? 0 : dt;
  life.sync(sim, speed <= 16 && !reducedMotion.matches, live);
  animTime += live;
  observer?.frame(sim, clock.paused ? 0 : elapsed);
  syncZoom();
  rateTicks += sim.tick - before;
  if (now - rateStart >= 1000) { actualRate = rateTicks * 1000 / (now - rateStart); rateTicks = 0; rateStart = now; }

  if (following && selected >= 0) {
    const v = life.vis.get(selected);
    if (v) {
      const z = Math.max(cam.zoom, 2.6);
      const ease=1-Math.exp(-dt*4.5);
      cam.zoom += (z - cam.zoom) * ease;
      cam.x += (v.lx - cam.x) * ease;
      cam.y += (v.ly - cam.y) * ease;
      cam.clamp();
    }
  }
  const alpha = clock.paused ? 1 : Math.min(1, clock.phase);
  const visualTime = reducedMotion.matches ? 0 : animTime;
  const view=[sim.tick,sim.orgs.length,clock.paused,sim.env.cellCapacity,sim.env.regrowthRate,sim.env.influx,sim.envB.cellCapacity,sim.envB.regrowthRate,sim.envB.influx,cam.x.toFixed(3),cam.y.toFixed(3),cam.zoom.toFixed(4),cam.vw,cam.vh,dpr(),selected,hover,reducedMotion.matches].join('/');
  if(!clock.paused || renderedWorld!==sim || renderedView!==view) {
    field.render(sim, cam, visualTime, dpr());
    life.render(sim, cam, alpha, visualTime, reducedMotion.matches ? 0 : live, dpr(), selected, hover);
    renderedWorld=sim;renderedView=view;
  }

  if (now - lastPanel > 300) {
    lastPanel = now;
    $('caption').textContent = `觀察箱 ${sim.cfg.seed} · ${sim.tick.toLocaleString()} 步 · ${sim.orgs.length.toLocaleString()} 個生命`;
    $('clock').textContent = `${sim.tick.toLocaleString()} t`;
    $('pace').textContent = t(`${dialogOpen?'確認期間暫停':researching?'比較實驗進行中，本箱暫停':paused?'已暫停':`目標每秒 ${30*speed} 步 · 實際每秒 ${Math.round(actualRate)} 步`} · 畫面工作 ${frameMs.toFixed(1)} 毫秒（平滑後程式回呼時間，非GPU完成時間或幀率）`,`${dialogOpen ? 'Paused for confirmation' : researching ? 'Chamber paused for experiments' : paused ? 'Paused' : `Target ${30 * speed} ticks/s · actual ${Math.round(actualRate)} ticks/s`} · frame work ${frameMs.toFixed(1)} ms (smoothed JS callback time; not GPU completion or FPS)`);
    if (notes.classList.contains('open')) updateNotes();
    updateSpecimen();
    laboratory.refresh(lastSeen);
    archive?.frame(now);experience?.frame(now,clock.paused);
    const extinct = sim.orgs.length === 0;
    $('extinct').hidden = !extinct;
    if (extinct) { const tick = extinctionTick(sim.events); $('extinct-title').textContent = tick === undefined ? t('目前沒有現存生物','No living organisms') : t(`第 ${tick.toLocaleString()} 步，最後一個生命離開`,`Extinct at tick ${tick.toLocaleString()}`); }
  }
  if (selected >= 0 && lastSeen) portrait($('spec-portrait') as HTMLCanvasElement, lastSeen, sim.cfg.sensorAngle, lastSeen.alive ? visualTime : 0);
  frameMs = frameMs * 0.9 + (performance.now() - frameStart) * 0.1;
  requestAnimationFrame(frame);
}

(window as any).__sim = () => sim; // researcher console access
(window as any).__frameMs = () => frameMs;
document.addEventListener('app-dialog-toggle', e => { dialogOpen = (e as CustomEvent).detail.open; applySpeed(); });
laboratory = new Laboratory(() => sim, load, select, () => { researching = true; applySpeed(); return () => { researching = false; applySpeed(); }; });
const closeStudioPanels=()=>{if(notes.classList.contains('open'))toggleNotes(false);if(observer?.isOpen)observer.setOpen(false);if(!$('vault-panel').hidden)archive?.setOpen(false);experience?.closeExtras();};
experience=new Experience(()=>sim,mode=>{
  closeStudioPanels();climate.classList.remove('open');$('climate-toggle').setAttribute('aria-expanded','false');
  if(mode==='watch'){$('specimen').hidden=true;setPlacing(null);}
  else if(mode==='research'){toggleNotes(true);$('specimen').hidden=true;}
  else if(selected>=0)$('specimen').hidden=false;
},closeStudioPanels);
archive=new ChamberArchive(()=>sim,load,id=>{select(id);const o=sim.orgs.find(o=>o.id===id);if(o){cam.x=o.x;cam.y=o.y;cam.clamp();}},()=>lastSeen,closeStudioPanels);
// Observer reading is another exclusive right-hand surface.
observer = new ObserverPane(() => sim,closeStudioPanels);
load(sim);
installLanguageControl(()=>{updateNotes();updateSpecimen();laboratory.languageChanged(lastSeen);});
installSelectControls();
applySpeed();
wake();
requestAnimationFrame(frame);
