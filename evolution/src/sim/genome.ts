/**
 * Genotype -> phenotype.
 *
 * The genome is a flat Float64Array of unbounded real "raw" genes:
 *   [0 .. N_TRAITS)            trait genes (one locus per trait)
 *   [N_TRAITS .. GENOME_LEN)   controller weights (see brain.ts)
 *
 * Trait genes are expressed through a logistic map into a bounded range, so
 * mutation never needs clamping and every genome is a valid organism.
 * To add a trait: append a TraitSpec and read it where it matters. Nothing
 * else in the genome layout needs to change.
 */
import type { Rng } from './rng';
import { BRAIN_WEIGHTS } from './brain';
import { type SimConfig, TYPE_GRAZER, TYPE_GENERALIST } from './config';
import {
  type Morphology, type BodyFunction, type MorphologyConfig, develop, bodyFunction,
  REFERENCE_MORPHOLOGY, MORPH_OFFSET, MORPH_GENOME_LEN, SLOT_OFFSET, SLOT_GENES, N_SLOTS,
} from './morphology';

export interface TraitSpec {
  name: string;
  min: number;
  max: number;
  /** geometric interpolation (for scale-like traits) instead of linear */
  log: boolean;
  /** true if no simulation rule reads this trait */
  neutral: boolean;
}

export const TRAITS: TraitSpec[] = [
  { name: 'size', min: 0.4, max: 2.4, log: true, neutral: false },
  { name: 'maxSpeed', min: 0.3, max: 4, log: false, neutral: false },
  { name: 'senseRange', min: 6, max: 80, log: true, neutral: false },
  { name: 'reproThreshold', min: 0.3, max: 0.95, log: false, neutral: false },
  { name: 'offspringInvest', min: 0.1, max: 0.5, log: false, neutral: false },
  { name: 'markerA', min: 0, max: 1, log: false, neutral: true },
  { name: 'markerB', min: 0, max: 1, log: false, neutral: true },
];

export const T_SIZE = 0;
export const T_SPEED = 1;
export const T_SENSE = 2;
export const T_REPRO = 3;
export const T_INVEST = 4;
export const T_MARKER_A = 5;
export const T_MARKER_B = 6;

export const N_TRAITS = TRAITS.length;
/** Genome length of models 1-3. Model 4 appends morphology loci: use genomeLength(model). */
export const GENOME_LEN = N_TRAITS + BRAIN_WEIGHTS;
export const genomeLength = (model: number) => (model >= 4 ? MORPH_GENOME_LEN : GENOME_LEN);

export function expressTrait(i: number, raw: number): number {
  const t = TRAITS[i];
  const s = 1 / (1 + Math.exp(-raw));
  return t.log ? t.min * Math.pow(t.max / t.min, s) : t.min + (t.max - t.min) * s;
}

/** Inverse of expressTrait: raw gene value that yields phenotype value v. */
export function rawForTrait(i: number, v: number): number {
  const t = TRAITS[i];
  let s = t.log ? Math.log(v / t.min) / Math.log(t.max / t.min) : (v - t.min) / (t.max - t.min);
  s = Math.min(1 - 1e-9, Math.max(1e-9, s));
  return Math.log(s / (1 - s));
}

/** Derived, cached quantities. Pure function of (genome, type, corners, lobes) + config. */
export interface Phenotype {
  traits: Float64Array; // expressed trait values, indexed like TRAITS (before type multipliers)
  type: number;
  corners: number; // 0 = not applicable
  lobes: number; // 0 = not applicable
  mass: number; // size^2 (2D body area). Corner / lobe counts never change it.
  radius: number;
  capacity: number; // max energy reserve
  intakeMax: number; // max total resource uptake per tick (shared by A and B)
  affA: number; // uptake affinity for resource A
  affB: number;
  senseA: number; // weight of A in the affinity-weighted resource sensors (affA / (affA + affB))
  senseB: number;
  vmax: number; // maximum speed after type and morphology multipliers
  fixedCost: number; // per-tick cost independent of behaviour
  moveCoef: number; // locomotion cost = moveCoef * speed^2
  buildCost: number; // energy dissipated to build this body at birth
  // --- model 4 only: the developed body and its mechanics (see morphology.ts) ---
  morph?: Morphology;
  fn?: BodyFunction;
  /** distance from the centre to the anterior tip (sensor origin), world units */
  front?: number;
  /** cos / sin of the heritable sensor half-angle */
  spreadCos?: number;
  spreadSin?: number;
}

/** Multipliers contributed by a morphology count; all 1 when the trait does not apply. */
export function morphFactors(cfg: SimConfig, type: number, corners: number, lobes: number) {
  const m = type === TYPE_GRAZER ? cfg.morph.corners : type === TYPE_GENERALIST ? cfg.morph.lobes : null;
  if (!m) return { uptake: 1, basal: 1, speed: 1, build: 1 };
  const d = (type === TYPE_GRAZER ? corners : lobes) - m.min;
  return { uptake: 1 + m.uptakePer * d, basal: 1 + m.basalPer * d, speed: Math.max(0.05, 1 - m.speedPer * d), build: 1 + m.buildPer * d };
}

export function expressPhenotype(genome: Float64Array, cfg: SimConfig, type = 0, corners = 0, lobes = 0): Phenotype {
  const traits = new Float64Array(N_TRAITS);
  for (let i = 0; i < N_TRAITS; i++) traits[i] = expressTrait(i, genome[i]);
  const mass = traits[T_SIZE] * traits[T_SIZE];
  const e = cfg.energy;
  const t = cfg.types[type];
  if (cfg.model >= 4) {
    // Model 4: speed, turning, intake surface and tissue costs come from the developed body.
    // The maxSpeed trait gene, type.speed / type.move and corner / lobe counts are not read.
    const mc = cfg.morphology!;
    const morph = develop(genome);
    const fn = bodyFunction(mc.functional ? morph : REFERENCE_MORPHOLOGY, mc, cfg.maxTurn);
    const total = mass * (1 + mc.tissue * fn.tissue); // body + appendage tissue
    const affSum = t.affinity[0] + t.affinity[1];
    const radius = cfg.bodyRadius * traits[T_SIZE];
    const spread = mc.functional ? morph.sensorSpread : REFERENCE_MORPHOLOGY.sensorSpread;
    return {
      traits, type, corners: 0, lobes: 0, mass, radius,
      capacity: e.capacityPerMass * mass,
      intakeMax: e.intakeRate * Math.pow(mass, 2 / 3) * t.intake * (1 + mc.absorb * fn.absorb),
      affA: t.affinity[0], affB: t.affinity[1],
      senseA: affSum > 0 ? t.affinity[0] / affSum : 0,
      senseB: affSum > 0 ? t.affinity[1] / affSum : 0,
      vmax: fn.vmax,
      fixedCost: e.basal * Math.pow(total, 0.75) * t.basal + e.sensing * traits[T_SENSE] + e.brain,
      moveCoef: mc.actuation * mass,
      buildCost: e.birthCostPerMass * total,
      morph, fn,
      front: radius * Math.sqrt(mc.functional ? morph.elong : REFERENCE_MORPHOLOGY.elong),
      spreadCos: Math.cos(spread), spreadSin: Math.sin(spread),
    };
  }
  const f = morphFactors(cfg, type, corners, lobes);
  const vmax = traits[T_SPEED] * (t.speed * f.speed);
  const affSum = t.affinity[0] + t.affinity[1];
  // With all multipliers equal to 1 (model 1) every expression below reduces exactly to STAGE 1.
  return {
    traits,
    type,
    corners,
    lobes,
    mass,
    radius: cfg.bodyRadius * traits[T_SIZE],
    capacity: e.capacityPerMass * mass,
    intakeMax: e.intakeRate * Math.pow(mass, 2 / 3) * (t.intake * f.uptake),
    affA: t.affinity[0],
    affB: t.affinity[1],
    senseA: affSum > 0 ? t.affinity[0] / affSum : 0,
    senseB: affSum > 0 ? t.affinity[1] / affSum : 0,
    vmax,
    fixedCost:
      e.basal * Math.pow(mass, 0.75) * (t.basal * f.basal) +
      e.speedCapacity * mass * vmax +
      e.sensing * traits[T_SENSE] +
      e.brain,
    moveCoef: e.locomotion * mass * t.move,
    buildCost: e.birthCostPerMass * mass * f.build,
  };
}

/**
 * Mutation of a bounded integer count. With probability `rate` the count steps by +1 or -1
 * (equal odds); a step that would leave [min, max] is discarded, so the count is unchanged.
 * Draws from the RNG only when rate > 0.
 */
export function mutateCount(count: number, m: { min: number; max: number; mutationRate: number }, rng: Rng): number {
  if (m.mutationRate <= 0) return count;
  if (rng.next() >= m.mutationRate) return count;
  const next = count + (rng.next() < 0.5 ? -1 : 1);
  return next < m.min || next > m.max ? count : next;
}

export function randomGenome(rng: Rng, traitSd: number, weightSd: number, length = GENOME_LEN, morphSd = 0): Float64Array {
  const g = new Float64Array(length);
  for (let i = 0; i < length; i++) g[i] = rng.gauss() * (i < N_TRAITS ? traitSd : i < MORPH_OFFSET ? weightSd : morphSd);
  return g;
}

/**
 * Mutation operator (the only source of new variation).
 * Each locus independently mutates with probability `rate`; a mutation adds
 * Gaussian noise (sd differs for trait loci and controller loci).
 * Returns the child genome and the number of mutated loci.
 */
export function mutate(
  parent: Float64Array,
  rng: Rng,
  m: SimConfig['mutation'],
  morph?: MorphologyConfig,
): { genome: Float64Array; count: number } {
  const g = new Float64Array(parent);
  let count = 0;
  if (m.rate > 0) {
    for (let i = 0; i < g.length; i++) {
      if (rng.next() < m.rate) {
        g[i] += rng.gauss() * (i < N_TRAITS ? m.traitSd : i < MORPH_OFFSET ? m.weightSd : morph ? morph.mutationSd : 0);
        count++;
      }
    }
  }
  // Model 4 structural mutation: one slot's five genes are copied onto another slot.
  // Draws from the RNG only when the rate is positive.
  if (morph && morph.duplicationRate > 0 && rng.next() < morph.duplicationRate) {
    const src = Math.floor(rng.next() * N_SLOTS), dst = Math.floor(rng.next() * N_SLOTS);
    if (src !== dst) {
      for (let k = 0; k < SLOT_GENES; k++) g[SLOT_OFFSET + dst * SLOT_GENES + k] = g[SLOT_OFFSET + src * SLOT_GENES + k];
      count++;
    }
  }
  return { genome: g, count };
}
