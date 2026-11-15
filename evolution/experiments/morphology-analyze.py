#!/usr/bin/env python3
"""Summarise experiments/results/morphology into summary.json and a printed report."""
import json, glob, itertools, math, os, statistics as st, sys
R = 'experiments/results/morphology'
SEEDS = range(1, 9)
DESC = ['slots', 'propArea', 'absArea', 'elong', 'sensorSpread', 'vmax', 'agility', 'drag']
def load(cond, seed, tag=''):
    p = f'{R}/evolve-{cond}-s{seed}{tag}.json'
    return json.load(open(p)) if os.path.exists(p) else None
def perm_p(a, b):
    """exact two-sided permutation test on the difference of means"""
    obs = abs(st.mean(a) - st.mean(b)); pool = a + b; n = len(a); hit = tot = 0
    for idx in itertools.combinations(range(len(pool)), n):
        s = set(idx); x = [pool[i] for i in idx]; y = [pool[i] for i in range(len(pool)) if i not in s]
        tot += 1; hit += abs(st.mean(x) - st.mean(y)) >= obs - 1e-12
    return hit / tot
out = {'conditions': {}, 'selection': {}, 'environments': {}, 'competitions': {}, 'long': {}}
runs = {}
for cond in ['functional', 'neutral', 'sparse', 'uniform', 'fine', 'morph-only', 'ctrl-only']:
    rs = [load(cond, s) for s in SEEDS]; rs = [r for r in rs if r]; runs[cond] = rs
    if not rs: continue
    fin = [r['history'][-1] for r in rs]; ini = [r['history'][0] for r in rs]
    c = {'runs': len(rs), 'extinct': sum(r['extinct'] for r in rs), 'meanGeneration': [round(h['meanGeneration']) for h in fin], 'population': [h['population'] for h in fin],
         'typePop': [h['typePop'] for h in fin], 'maxLedgerError': max(r['ledgerError'] for r in rs), 'ticksPerSecond': round(st.mean(r['performance']['ticksPerSecond'] for r in rs)),
         'topMorphotype': [h['morph']['top'][0] if h['morph']['top'] else None for h in fin], 'distinct': [h['morph']['distinct'] for h in fin],
         'meanSpeed': [round(h['meanSpeed'], 3) for h in fin], 'size': [round(h['traitMean'][0], 3) for h in fin], 'maxSpeedGene': [round(h['traitMean'][1], 3) for h in fin],
         'slotFreq': [[round(v, 2) for v in h['morph']['slotFreq']] for h in fin], 'slotKind': [[None if v is None else round(v, 2) for v in h['morph']['slotKind']] for h in fin],
         'heritabilitySlope': {k: round(st.mean(r['heritability'][k]['slope'] for r in rs), 3) for k in ['vmax', 'drag', 'agility', 'tissue', 'absorb', 'elong', 'spread']},
         'structuralChangeFraction': round(st.mean(r['heritability']['structuralChangeFraction'] for r in rs), 4), 'heritabilityPairs': sum(r['heritability']['pairs'] for r in rs), 'desc': {}}
    for d in DESC:
        a = [h['morph'][d] for h in ini]; b = [h['morph'][d] for h in fin]; shift = [y - x for x, y in zip(a, b)]
        sd = st.pstdev(b) if len(b) > 1 else float('nan')
        c['desc'][d] = {'start': round(st.mean(a), 4), 'end': round(st.mean(b), 4), 'endSd': round(sd, 4), 'ends': [round(v, 3) for v in b], 'up': sum(v > 0 for v in shift), 'down': sum(v < 0 for v in shift), 'effect': round(abs(st.mean(shift)) / sd, 2) if sd else None}
    out['conditions'][cond] = c
def ends(cond, d): return [r['history'][-1]['morph'][d] for r in runs.get(cond, [])]
if runs.get('functional') and runs.get('neutral'):
    for d in DESC: out['selection'][d] = {'functional': out['conditions']['functional']['desc'][d], 'neutral': out['conditions']['neutral']['desc'][d], 'permutationP': round(perm_p(ends('functional', d), ends('neutral', d)), 5)}
for x, y in [('sparse', 'uniform'), ('sparse', 'fine'), ('uniform', 'fine')]:
    if not (runs.get(x) and runs.get(y)): continue
    out['environments'][f'{x} vs {y}'] = {}
    for d in DESC:
        a, b = ends(x, d), ends(y, d); within = max(st.pstdev(a), st.pstdev(b))
        out['environments'][f'{x} vs {y}'][d] = {'meanA': round(st.mean(a), 4), 'meanB': round(st.mean(b), 4), 'diffOverWithinSd': round(abs(st.mean(a) - st.mean(b)) / within, 2) if within else None, 'permutationP': round(perm_p(a, b), 5)}
comp = {}
for p in sorted(glob.glob(f'{R}/compete-*.json')):
    r = json.load(open(p)); comp.setdefault(r['name'], []).append(r)
for name, rs in comp.items():
    ok = [r for r in rs if 'series' in r]; share = [r['series'][-1]['shareA'] for r in ok]; share = [v for v in share if v is not None and not (isinstance(v, float) and math.isnan(v))]
    out['competitions'][name] = {'runs': len(ok), 'skipped': len(rs) - len(ok), 'shareA_t4000': [round(v, 3) for v in share], 'mean': round(st.mean(share), 3) if share else None, 'aWins': sum(v > .5 for v in share), 'types': [r['type'] for r in ok]}
for cond in ['functional', 'neutral']:
    for s in (1, 2, 3):
        r = load(cond, s, '-t1000000')
        if not r: continue
        h = r['history']; pick = [h[i] for i in sorted(set([0, len(h) // 8, len(h) // 4, len(h) // 2, 3 * len(h) // 4, len(h) - 1]))]
        tops = [x['morph']['top'][0][0] if x['morph']['top'] else None for x in h]; changes = sum(1 for a, b in zip(tops, tops[1:]) if a != b)
        out['long'][f'{cond}-s{s}'] = {'ticks': r['ticks'], 'extinct': r['extinct'], 'ledgerError': r['ledgerError'], 'ticksPerSecond': round(r['performance']['ticksPerSecond']), 'lineageNodes': r['performance']['lineageNodes'], 'heapMB': round(r['performance']['heapMB']), 'dominantChanges': changes, 'distinctDominants': len(set(tops)),
            'series': [{'tick': x['tick'], 'gen': round(x['meanGeneration']), 'pop': x['population'], 'typePop': x['typePop'], 'lineages': x['founderLineages'], 'slots': round(x['morph']['slots'], 2), 'prop': round(x['morph']['propArea'], 3), 'abs': round(x['morph']['absArea'], 3), 'vmax': round(x['morph']['vmax'], 2), 'elong': round(x['morph']['elong'], 2), 'distinct': x['morph']['distinct'], 'top': x['morph']['top'][:2], 'speed': round(x['meanSpeed'], 2), 'size': round(x['traitMean'][0], 2)} for x in pick]}
json.dump(out, open(f'{R}/summary.json', 'w'), indent=1)
P = print
for cond, c in out['conditions'].items():
    P(f"\n== {cond}: runs {c['runs']} extinct {c['extinct']} gen {c['meanGeneration']} pop {c['population']} ledger {c['maxLedgerError']:.1e} {c['ticksPerSecond']} t/s")
    P('   types', c['typePop']); P('   top', c['topMorphotype']); P('   distinct', c['distinct'], 'speed', c['meanSpeed'], 'size', c['size'])
    P('   slotFreq', c['slotFreq']); P('   slotKind', c['slotKind'])
    P('   h2 slopes', c['heritabilitySlope'], 'pairs', c['heritabilityPairs'], 'structChange', c['structuralChangeFraction'])
    for d in DESC: x = c['desc'][d]; P(f"   {d:13s} {x['start']:.3f} -> {x['end']:.3f} (sd {x['endSd']:.3f}) up {x['up']} down {x['down']} effect {x['effect']}  {x['ends']}")
P('\n== selection: functional vs neutral permutation p'); [P(f"   {d:13s} p={v['permutationP']}") for d, v in out['selection'].items()]
for k, v in out['environments'].items():
    P(f'\n== {k}'); [P(f"   {d:13s} {x['meanA']:.3f} vs {x['meanB']:.3f}  diff/sd {x['diffOverWithinSd']}  p={x['permutationP']}") for d, x in v.items()]
P('\n== competitions (share of group A at tick 4000)'); [P(f"   {k:34s} mean {v['mean']} wins {v['aWins']}/{v['runs']} skipped {v['skipped']} {v['shareA_t4000']} types {v['types']}") for k, v in out['competitions'].items()]
for k, v in out['long'].items():
    P(f"\n== long {k}: ledger {v['ledgerError']:.1e} {v['ticksPerSecond']} t/s nodes {v['lineageNodes']} heap {v['heapMB']}MB dominant changes {v['dominantChanges']} distinct dominants {v['distinctDominants']}")
    [P('   ', s) for s in v['series']]
