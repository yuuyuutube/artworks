/** Read-only morphology presentation; never changes simulation or consumes its RNG. */
import { morphotypeKey, type Phenotype } from '../sim';
import { t } from './i18n';

export function morphologyComparison(before: Phenotype, after: Phenotype): string {
  if (!before.morph || !after.morph || !before.fn || !after.fn) return '';
  const delta = (a: number, b: number) => { const d = Math.round((b-a)*1000)/1000; return `${a.toFixed(3)} → ${b.toFixed(3)} (${d >= 0 ? '+' : ''}${d.toFixed(3)})`; };
  const slots = Array.from({ length: 5 }, (_, slot) => {
    const a = before.morph!.appendages.find(a => a.slot === slot), b = after.morph!.appendages.find(a => a.slot === slot);
    const name = slot === 4 ? t('尾部', 'Tail') : t(`側槽 ${slot + 1}`, `Lateral ${slot + 1}`);
    if (!a && !b) return '';
    if (!a || !b) return `${name}: ${a ? t('消失', 'lost') : t('出現', 'expressed')}`;
    const changed = [a.len-b.len,a.wid-b.wid,a.theta-b.theta,a.axis-b.axis,a.kind-b.kind].some(d => Math.abs(d)>1e-9);
    return changed ? `${name}: ${t('長', 'length')} ${delta(a.len,b.len)} · ${t('寬', 'width')} ${delta(a.wid,b.wid)} · θ ${delta(a.theta,b.theta)} · α ${delta(a.axis,b.axis)} · κ ${delta(a.kind,b.kind)}` : '';
  }).filter(Boolean);
  return [
    `${morphotypeKey(before.morph)} → ${morphotypeKey(after.morph)}`,
    `${t('長寬比', 'Aspect')} ${delta(before.morph.elong,after.morph.elong)} · ${t('感測半角', 'Sensor half-angle')} ${delta(before.morph.sensorSpread,after.morph.sensorSpread)}`,
    ...slots,
    `${t('最高速', 'Top speed')} ${delta(before.fn.vmax,after.fn.vmax)} · ${t('攝食上限', 'Intake ceiling')} ${delta(before.intakeMax,after.intakeMax)}`,
    `${t('維持', 'Maintenance')} ${delta(before.fixedCost,after.fixedCost)} · ${t('建造', 'Construction')} ${delta(before.buildCost,after.buildCost)}`,
    t('長寬以身體半徑為單位；角度為弧度。差異是表現型讀數，不代表適應成功。', 'Lengths use body radii; angles use radians. Phenotype differences do not establish adaptation.'),
  ].join('\n');
}
