import { T_MARKER_A, T_MARKER_B, T_SENSE, TRAITS, type Organism } from '../sim';

/** Inherited neutral decoration. These dots do not add loci, sensors or functional organelles. */
export function particleCounts(o: Pick<Organism, 'type' | 'lobes' | 'ph'>): number[] {
  if (o.type !== 2) return [];
  const a = o.ph.traits[T_MARKER_A], b = o.ph.traits[T_MARKER_B];
  return Array.from({ length: o.lobes }, (_, i) => {
    const value = .5 + .5 * Math.sin(a * Math.PI * 2 + i * 1.7) + (b - .5) * .3;
    return Math.max(0, Math.min(3, Math.floor(value * 4)));
  });
}

export interface SensoryInterior {
  /** Body-normalized positions: visual encodings, not additional sensor sampling points. */
  filaments: { x: number; y: number }[];
  particles: { x: number; y: number; phase: number; lobe: number }[];
}

/** Model 4's existing effective sensing traits, mapped into the original internal art.
 * Pure and independent of organism id / RNG: relatives and clones inherit the layout.
 * Particle count remains neutral; these positions add no sensory channels or costs.
 */
export function sensoryInterior(o: Pick<Organism, 'type' | 'lobes' | 'ph'> & Partial<Pick<Organism, 'corners'>>, contourCount = o.type === 1 ? (o.ph.morph ? 5 : o.corners ?? 0) : o.lobes): SensoryInterior {
  const range = o.ph.traits[T_SENSE];
  const reach = Math.max(0, Math.min(1, Math.log(range / TRAITS[T_SENSE].min) / Math.log(TRAITS[T_SENSE].max / TRAITS[T_SENSE].min)));
  const spread = Math.atan2(o.ph.spreadSin!, o.ph.spreadCos!);
  const radial = .48 + .30 * reach;
  const filaments = o.type === 1 ? Array.from({length:contourCount}, (_,i) => {
    const angle = i / contourCount * Math.PI * 2;
    return {x:radial*Math.cos(angle),y:radial*Math.sin(angle)};
  }) : [];
  const particles: SensoryInterior['particles'] = [];
  const counts = particleCounts({...o,lobes:contourCount});
  const marker = o.ph.traits[T_MARKER_A] * 6.283185307179586 + o.ph.traits[T_MARKER_B];
  for (let lobe=0;lobe<counts.length;lobe++) for (let j=0;j<counts[lobe];j++) {
    const angle = lobe / contourCount * Math.PI * 2;
    const side = (j===0 ? 0 : j===1 ? -1 : 1) * (.055 + .085*spread/1.4);
    const r = .54 + .21*reach + (j%2)*.075;
    particles.push({x:Math.cos(angle)*r-Math.sin(angle)*side,y:Math.sin(angle)*r+Math.cos(angle)*side,phase:marker+lobe*2.1+j*1.7,lobe});
  }
  return {filaments,particles};
}
