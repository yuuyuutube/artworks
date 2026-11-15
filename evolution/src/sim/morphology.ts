/**
 * Model 4 — functional morphology ("slot appendage body").
 *
 * Genotype -> develop() -> Morphology (geometry) -> bodyFunction() -> BodyFunction (mechanics).
 * Both functions are pure: no RNG, no world state. The renderer reads the same Morphology the
 * mechanics read, so a drawn appendage is always the appendage that produces the force.
 *
 * Every rule here is an abstract modelling assumption (overdamped, quasi-steady, single rigid
 * body, bilateral symmetry). See docs/MORPHOLOGY_PHYSICS.md. Nothing is a biological claim.
 *
 * Genome layout (model 4): loci 0..74 are the model 1-3 layout unchanged (7 traits + 68 controller
 * weights); morphology loci are appended, so no existing offset moves.
 *   75            elongation
 *   76            sensor spread
 *   77 + 5*s + k  slot s (0..3 lateral pairs, 4 tail), gene k (len, wid, pos, axis, kind)
 */

export const LEGACY_GENOME_LEN = 75;
export const MORPH_OFFSET = LEGACY_GENOME_LEN;
export const M_ELONG = MORPH_OFFSET;
export const M_SPREAD = MORPH_OFFSET + 1;
export const SLOT_OFFSET = MORPH_OFFSET + 2;
export const N_SLOTS = 5;
export const N_LATERAL = 4;
export const TAIL_SLOT = 4;
export const SLOT_GENES = 5;
export const G_LEN = 0, G_WID = 1, G_POS = 2, G_AXIS = 3, G_KIND = 4;
export const MORPH_GENOME_LEN = SLOT_OFFSET + N_SLOTS * SLOT_GENES; // 102

/** Bounds of the expressed geometry. All lengths are in body radii R. */
export const MORPH_BOUNDS = {
  elong: [1, 2.5], // aspect ratio a/b, log scale
  spread: [0.2, 1.4], // sensor half-angle, rad
  len: [0, 2], // dead zone: raw <= 0 -> absent
  wid: [0.15, 0.6], // width / length
  pos: [(25 * Math.PI) / 180, (155 * Math.PI) / 180], // attachment angle from the anterior
  axis: [(95 * Math.PI) / 180, (175 * Math.PI) / 180], // appendage axis angle from the anterior
  kind: [0, 1], // 1 = propulsive, 0 = absorptive
} as const;
/** area of one appendage = SHAPE_FILL * length * width (tapered blade, not a rectangle) */
export const SHAPE_FILL = 0.7;

export interface MorphologyConfig {
  /** false: every organism uses the reference body's mechanics (morphology genes are neutral) */
  functional: boolean;
  /** speed scale: v = V0 * thrust / drag (world units per tick) */
  V0: number;
  /** turning scale: omega = omega0 * torque / rotational drag (rad per tick) */
  omega0: number;
  /** thrust capacity of the body-surface cilia every organism has */
  cilia: number;
  /** differential-torque arm of the cilia, in R */
  ciliaTorque: number;
  /** drag per unit frontal extent of splayed appendages */
  frontal: number;
  /** drag per unit relative appendage area (skin friction) */
  skin: number;
  /** rotational drag per unit (relative area x lever^2) */
  rotArea: number;
  /** tissue mass per unit relative appendage area, relative to body mass */
  tissue: number;
  /** intake gain per unit relative absorptive area */
  absorb: number;
  /** actuation energy per unit (body mass x thrust capacity x activation^2) */
  actuation: number;
  /** maximum rudder deflection of the tail, rad */
  rudder: number;
  /** sd of founder morphology genes (raw scale) */
  founderSd: number;
  /** mutation sd of morphology genes (raw scale) */
  mutationSd: number;
  /** probability per birth that one slot's five genes are copied onto another slot */
  duplicationRate: number;
}

export const DEFAULT_MORPHOLOGY: MorphologyConfig = {
  functional: true,
  V0: 15,
  omega0: 19,
  cilia: 0.01,
  ciliaTorque: 0.3,
  frontal: 1,
  skin: 1,
  rotArea: 2,
  tissue: 1,
  absorb: 3,
  actuation: 0.5,
  rudder: 0.4,
  founderSd: 1,
  mutationSd: 0.15,
  duplicationRate: 0.002,
};

export interface Appendage {
  slot: number;
  /** true for lateral slots: the appendage exists on both sides, mirrored */
  paired: boolean;
  /** length and width in body radii */
  len: number;
  wid: number;
  /** area of one blade relative to the body disc (pi R^2) */
  area: number;
  /** attachment angle on the body ellipse, from the anterior (left side; mirrored on the right) */
  theta: number;
  /** direction the appendage points, from the anterior */
  axis: number;
  /** 1 = propulsive, 0 = absorptive */
  kind: number;
}

export interface Morphology {
  /** aspect ratio; semi-axes are a = R sqrt(e) along the heading, b = R / sqrt(e) */
  elong: number;
  sensorSpread: number;
  /** only the appendages that exist, in slot order */
  appendages: Appendage[];
}

export interface BodyFunction {
  /** forward thrust capacity of both sides of all lateral pairs (per unit mean side activation) */
  sideFwd: number;
  /** thrust capacity of one side of all lateral pairs (for actuation cost) */
  sideCap: number;
  /** thrust capacity of the tail */
  tail: number;
  /** thrust capacity of the cilia */
  cilia: number;
  /** forward drag coefficient */
  drag: number;
  /** torque per unit (left - right) activation; may be negative */
  torqueDiff: number;
  /** torque per unit sin(rudder deflection) at full tail activation */
  torqueRudder: number;
  /** rotational drag coefficient */
  rotDrag: number;
  /** relative area of all appendage tissue (both sides) */
  tissue: number;
  /** relative area of absorptive tissue (both sides) */
  absorb: number;
  /** derived: speed at full symmetric activation, world units per tick */
  vmax: number;
  /** derived: |turn rate| at full thrust and full turn command, before the maxTurn clamp */
  agility: number;
}

const sig = (x: number) => 1 / (1 + Math.exp(-x));
const lin = (raw: number, b: readonly [number, number]) => b[0] + (b[1] - b[0]) * sig(raw);

export function develop(genome: ArrayLike<number>): Morphology {
  const B = MORPH_BOUNDS;
  const appendages: Appendage[] = [];
  for (let s = 0; s < N_SLOTS; s++) {
    const o = SLOT_OFFSET + s * SLOT_GENES;
    const len = B.len[1] * Math.max(0, 2 * sig(genome[o + G_LEN]) - 1);
    if (len <= 0) continue; // dead zone: this appendage does not exist
    const wid = lin(genome[o + G_WID], B.wid) * len;
    const tail = s === TAIL_SLOT;
    appendages.push({
      slot: s, paired: !tail, len, wid,
      area: (SHAPE_FILL * len * wid) / Math.PI,
      theta: tail ? Math.PI : lin(genome[o + G_POS], B.pos),
      axis: tail ? Math.PI : lin(genome[o + G_AXIS], B.axis),
      kind: sig(genome[o + G_KIND]),
    });
  }
  return {
    elong: B.elong[0] * Math.pow(B.elong[1] / B.elong[0], sig(genome[M_ELONG])),
    sensorSpread: lin(genome[M_SPREAD], B.spread),
    appendages,
  };
}

export function bodyFunction(m: Morphology, c: MorphologyConfig, maxTurn: number): BodyFunction {
  const se = Math.sqrt(m.elong);
  let sideFwd = 0, sideCap = 0, tail = 0, frontal = 0, tissue = 0, absorb = 0, torque = 0, rot = 0;
  for (const a of m.appendages) {
    const n = a.paired ? 2 : 1;
    const T = a.kind * a.area; // thrust capacity of one blade
    const ca = Math.cos(a.axis), sa = Math.sin(a.axis);
    const px = se * Math.cos(a.theta), py = Math.sin(a.theta) / se; // attachment point, in R
    const mx = px + 0.5 * a.len * ca, my = py + 0.5 * a.len * sa; // blade midpoint
    tissue += n * a.area;
    absorb += n * a.area * (1 - a.kind);
    rot += n * a.area * (mx * mx + my * my);
    if (a.paired) {
      sideFwd += 2 * T * -ca;
      sideCap += T;
      frontal += a.len * sa; // both sides: 2 L sin(axis) / (2b), times b/R
      // thrust acts from tip to base: d = (-cos axis, -sin axis); torque = p x d
      torque += T * (px * -sa - py * -ca);
    } else tail += T;
  }
  const cilia = c.cilia;
  const drag = 1 / se + c.frontal * frontal + c.skin * tissue;
  const rotDrag = (m.elong + 1 / m.elong) / 2 + c.rotArea * rot;
  const torqueDiff = torque + c.ciliaTorque * cilia;
  const torqueRudder = tail * se;
  return {
    sideFwd, sideCap, tail, cilia, drag, torqueDiff, torqueRudder, rotDrag, tissue, absorb,
    vmax: (c.V0 * (cilia + sideFwd + tail)) / drag,
    agility: Math.min(maxTurn, (c.omega0 * Math.abs(torqueDiff + torqueRudder * Math.sin(c.rudder))) / rotDrag),
  };
}

/** The body every organism is given mechanically when `functional` is false: one tail fin. */
export const REFERENCE_MORPHOLOGY: Morphology = {
  elong: 1.4,
  sensorSpread: 0.7,
  appendages: [{ slot: TAIL_SLOT, paired: false, len: 1, wid: 0.4, area: (SHAPE_FILL * 0.4) / Math.PI, theta: Math.PI, axis: Math.PI, kind: 1 }],
};

/**
 * Readable structural class: one character per slot (lateral 0..3, then the tail after '|').
 *   '-' absent   'P' mostly propulsive (kind >= 0.5)   'A' mostly absorptive
 */
export function morphotypeKey(m: Morphology): string {
  const c = ['-', '-', '-', '-', '-'];
  for (const a of m.appendages) c[a.slot] = a.kind >= 0.5 ? 'P' : 'A';
  return `${c[0]}${c[1]}${c[2]}${c[3]}|${c[4]}`;
}

export interface Motion { v: number; turn: number; cost: number }

/**
 * Controller intent (turn in [-1,1], thrust in [0,1]) -> motion of this body for one tick.
 *   uL = thrust min(1, 1 + turn), uR = thrust min(1, 1 - turn), tail = thrust, rudder = turn * max
 * `cost` is the actuation energy per unit body mass.
 */
export function actuate(f: BodyFunction, c: MorphologyConfig, maxTurn: number, turn: number, thrust: number, out: Motion): void {
  const uL = thrust * (turn < 0 ? 1 + turn : 1), uR = thrust * (turn > 0 ? 1 - turn : 1);
  out.v = (c.V0 * (f.cilia * thrust + f.sideFwd * 0.5 * (uL + uR) + f.tail * thrust)) / f.drag;
  let w = (c.omega0 * ((uL - uR) * f.torqueDiff + thrust * f.torqueRudder * Math.sin(turn * c.rudder))) / f.rotDrag;
  if (w > maxTurn) w = maxTurn; else if (w < -maxTurn) w = -maxTurn;
  out.turn = w;
  out.cost = c.actuation * (f.sideCap * (uL * uL + uR * uR) + (f.tail + f.cilia) * thrust * thrust);
}
