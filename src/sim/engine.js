// Core Emergent Pixel Life Engine — 12 Strict-Locality Atomic Cell Primitives
// ZERO god-view: ONLY Sensor perceives external gradients/neighbors; Motor, Venom & Fang are blind without Sensor/Neuron.
// Dedicated totipotent Stem cells asymmetrically differentiate into specialized organs & visibly assemble embryos!
// Online Reinforcement-Learning Neurons compute & iterate behavioral policies during life.

import { EnvironmentFields } from './fields.js?v=13';
import { ATOM_TYPES, DEFAULT_CONFIG, DEFAULT_MATRIX, PRESETS, cloneMatrix } from './presets.js?v=13';

export const MAX_CELLS = 3600;
export const MAX_BONDS = 4;
export const SLOTS = 4;
export const NUM_TYPES = 12;

export const T_STEM = 0;    // Totipotent Stem Cell (asymmetric organ differentiation & visible embryo assembly)
export const T_PHOTO = 1;   // Photosynthetic Energy Producer
export const T_ARMOR = 2;   // Semi-Permeable Cell Wall (isolates micro-environment + 94% defense)
export const T_PUMP = 3;    // Transmembrane Enrichment Pump + 3.5x Energy Vault
export const T_VENOM = 4;   // Lineage-Immune Bio-Venom Gland (tactile or neural trigger only)
export const T_FANG = 5;    // Switchable Cut / Clamp-Relink Mechanical Jaw (neural or tactile)
export const T_LEECH = 6;   // Direct Bite-Latch Energy Siphon
export const T_DIGEST = 7;  // Digestive Organ (absorbs enriched/venomed/torn organic matter)
export const T_MOTOR = 8;   // Blind Muscle/Flagellum (MUST be driven by Sensor/Neuron signals!)
export const T_SENSOR = 9;  // ONLY External Sensory Organ (local field gradients + local neighbor vision)
export const T_NEURON = 10; // Online RL Strategy-Iterating Brain Cell
export const T_SPORE = 11;  // Visible Umbilical Embryo Assembly Organ (buds Stem embryos)

export const REPRO_VIVIPAROUS = 0; // Umbilical live-birth embryo assembly
export const REPRO_OVIPAROUS  = 1; // Armored yolk egg incubation & hatching
export const REPRO_SPORE      = 2; // Multi-propagule lightweight drifting micro-spores
export const REPRO_SEXUAL     = 3; // Motile gametes that fuse & genetically recombine!

export const BOND_STRUCT = 0; // Steady collagen structural ligament
export const BOND_MUSCLE = 1; // Contractile muscle fiber (neural/myogenic rhythmic shortening)
export const BOND_SPRING = 2; // Elastic catapult launcher (charges & snaps apart conserving momentum!)
export const BOND_AXON   = 3; // High-speed long-reach bioelectric axon wire

export const MAX_BODY_CELLS = 128; // Upper ceiling for deeply encephalized multi-neuron macro-organisms (pre-neural capped at 14)
export const MORPH_RADIAL    = 0; // Radial ciliate / hollow vesicle
export const MORPH_BILATERAL = 1; // Streamlined bilateral swimmer (head sensors, brain core, rear flagella)
export const MORPH_PREDATOR  = 2; // Armored core with protruding Fang/Leech/Venom hunting tentacles
export const MORPH_SEGMENTED = 3; // Elongated segmented swimmer with traveling neural-muscle wave
export const VES_TOXIN    = 0;    // Exocytosed toxin waste vesicle
export const VES_VENOM    = 1;    // Exocytosed bio-venom defense/predation vesicle
export const VES_NUTRIENT = 2;    // Exocytosed nutrient vesicle (kin feeding / secretion)

export const GOAL_NONE      = 0;  // Pre-neural protocell: chaotic drift, no locked genome yet
export const GOAL_REPLICATE = 1;  // Awakened genome imperative: forage, endocytose & replicate self
export const GOAL_PROTECT   = 2;  // Awakened genome imperative: evade, repair membrane & defend self

const R_MAX = 11.0;
const R_CORE = 2.15;
const R_BOND_FORM = 3.25;
const R_BITE = 3.0;

export class PixelLifeEngine {
  constructor(config = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.worldW = this.config.worldW;
    this.worldH = this.config.worldH;
    this.matrix = cloneMatrix(DEFAULT_MATRIX);
    this.fields = new EnvironmentFields(this.worldW, this.worldH);

    this.gridW = Math.ceil(this.worldW / R_MAX);
    this.gridH = Math.ceil(this.worldH / R_MAX);
    this.gridHead = new Int32Array(this.gridW * this.gridH);
    this.gridNext = new Int32Array(MAX_CELLS);

    this.alive = new Uint8Array(MAX_CELLS);
    this.uid = new Int32Array(MAX_CELLS); // Unique monotonic ID per cell lifetime (prevents slot-reuse ghosting!)
    this.x = new Float32Array(MAX_CELLS);
    this.y = new Float32Array(MAX_CELLS);
    this.prevX = new Float32Array(MAX_CELLS);
    this.prevY = new Float32Array(MAX_CELLS);
    this.vx = new Float32Array(MAX_CELLS);
    this.vy = new Float32Array(MAX_CELLS);
    this.fx = new Float32Array(MAX_CELLS);
    this.fy = new Float32Array(MAX_CELLS);

    this.energy = new Float32Array(MAX_CELLS);
    this.lastEnergy = new Float32Array(MAX_CELLS);
    this.age = new Float32Array(MAX_CELLS);
    this.maxAge = new Float32Array(MAX_CELLS);
    this.lineage = new Int32Array(MAX_CELLS);
    this.generation = new Int32Array(MAX_CELLS);
    this.slot = new Uint8Array(MAX_CELLS);
    this.density = new Float32Array(MAX_CELLS);
    this.neighborShield = new Float32Array(MAX_CELLS);
    this.heteroBonds = new Uint8Array(MAX_CELLS);

    this.umbilicalParent = new Int32Array(MAX_CELLS);
    this.leechTarget = new Int32Array(MAX_CELLS);
    this.leechTargetUid = new Int32Array(MAX_CELLS);
    this.leechAge = new Uint16Array(MAX_CELLS);
    this.fangMode = new Uint8Array(MAX_CELLS);
    this.fangClamp = new Int32Array(MAX_CELLS);
    this.fangClampUid = new Int32Array(MAX_CELLS);
    this.coopTarget = new Int32Array(MAX_CELLS);
    this.coopTargetUid = new Int32Array(MAX_CELLS);
    this.coopAge = new Uint16Array(MAX_CELLS);
    this.mutCount = new Uint16Array(MAX_CELLS);
    this.mutFlash = new Float32Array(MAX_CELLS);

    // Expressing atomic type: Stem cells can differentiate; somatic cells stay specialized!
    this.type = new Uint8Array(MAX_CELLS);
    this.pAdhesion = new Float32Array(MAX_CELLS);
    this.pDiffProb = new Float32Array(MAX_CELLS);

    // 4-slot developmental organ blueprint per genome (which 4 differentiated organs this lineage's Stem cells build!)
    this.gType = new Uint8Array(MAX_CELLS * SLOTS);
    this.gAdhesion = new Float32Array(MAX_CELLS * SLOTS);
    this.gDiffProb = new Float32Array(MAX_CELLS * SLOTS);

    this.gValence = new Uint8Array(MAX_CELLS);
    this.gBondLen = new Float32Array(MAX_CELLS);
    this.gKinBias = new Float32Array(MAX_CELLS);
    this.gAsym = new Float32Array(MAX_CELLS);
    this.gBudSize = new Uint8Array(MAX_CELLS);
    this.gReproMode = new Uint8Array(MAX_CELLS); // 0:Viviparous, 1:Oviparous, 2:Spore, 3:Sexual (evolvable!)
    this.gBondKind = new Uint8Array(MAX_CELLS);  // 0:Struct, 1:Muscle, 2:Catapult Spring, 3:Axon (evolvable!)
    this.gSense = new Float32Array(MAX_CELLS);
    this.gHueShift = new Float32Array(MAX_CELLS);

    // Reproductive physical states (zero hardcoding — purely local cell states!)
    this.eggTimer = new Uint16Array(MAX_CELLS); // > 0: incubating inside armored eggshell!
    this.isGamete = new Uint8Array(MAX_CELLS);  // 1: motile haploid gamete seeking fertilization!

    // Evolvable + Online-Learnable Synaptic Policy Weights (RL Brain!)
    this.gSynGain = new Float32Array(MAX_CELLS);
    this.gSynMem = new Float32Array(MAX_CELLS);
    this.gSynTurn = new Float32Array(MAX_CELLS);
    this.gSynBias = new Float32Array(MAX_CELLS);
    this.gLearnRate = new Float32Array(MAX_CELLS);

    // Live Bioelectric Neural State + RL Strategy Iteration State
    this.sigA = new Float32Array(MAX_CELLS);
    this.sigX = new Float32Array(MAX_CELLS);
    this.sigY = new Float32Array(MAX_CELLS);
    this.mem = new Float32Array(MAX_CELLS);
    this.elig = new Float32Array(MAX_CELLS);
    this.expTurn = new Float32Array(MAX_CELLS);
    this.policyIters = new Int32Array(MAX_CELLS);

    // Per-tick local-only scratch buffers
    this._inA = new Float32Array(MAX_CELLS);
    this._inX = new Float32Array(MAX_CELLS);
    this._inY = new Float32Array(MAX_CELLS);
    this._inN = new Uint8Array(MAX_CELLS);
    this._senseX = new Float32Array(MAX_CELLS);
    this._senseY = new Float32Array(MAX_CELLS);
    this._bodyDirX = new Float32Array(MAX_CELLS);
    this._bodyDirY = new Float32Array(MAX_CELLS);
    this._touchForeign = new Uint8Array(MAX_CELLS); // Strictly tactile contact (d < R_BITE) only!

    this.bondPeer = new Int32Array(MAX_CELLS * MAX_BONDS);
    this.bondKind = new Uint8Array(MAX_CELLS * MAX_BONDS);    // 0:Struct, 1:Muscle, 2:Spring, 3:Axon
    this.bondCharge = new Float32Array(MAX_CELLS * MAX_BONDS); // Muscle contraction [-1,1] or Spring elastic charge [0,1]
    this.bondCount = new Uint8Array(MAX_CELLS);
    this.launchBoost = new Uint8Array(MAX_CELLS); // Post-catapult ballistic flight ticks (allows high-speed launch!)
    this.launchPops = []; // Short-lived localized visual recoil rings at catapult snap points (<= 4 world units)

    this.flash = new Float32Array(MAX_CELLS);
    this.freeStack = new Int32Array(MAX_CELLS);
    this.freeTop = 0;

    this._env = { l: 0, n: 0, t: 0, v: 0, vLin: 0, fx: 0, fy: 0, glx: 0, gly: 0, gnx: 0, gny: 0, gtx: 0, gty: 0, idx: 0 };

    this.aliveCount = 0;
    this.bondTotal = 0;
    this.tick = 0;
    this.nextLineageId = 1;
    this.nextCellUid = 1;
    this.maxGeneration = 1;
    this.birthsTotal = 0;
    this.deathsTotal = 0;
    this.fertilizationsTotal = 0;
    this.launchesTotal = 0;
    this.mutationsTotal = 0;
    this.coopEventsTotal = 0;
    this.competeEventsTotal = 0;

    // v10/v11: Sovereign cell membranes, evolvable body plans (gMorph/gBodyCap), vesicles & neural->genome awakening
    this.hasGenome = new Uint8Array(MAX_CELLS);
    this.gMorph = new Uint8Array(MAX_CELLS);
    this.gBodyCap = new Uint8Array(MAX_CELLS);
    this.bodyId = new Int32Array(MAX_CELLS);
    this.bodyId.fill(-1);
    this._bfsQueue = new Int32Array(MAX_CELLS);
    this._bodyStats = [];
    this.vesicles = [];
    this.endocytosisEvents = [];
    this._pProbe = { pa: 0, pb: 0, tis: 0, n: 0, t: 0 };
    this.endocytosisTotal = 0;
    this.exocytosisTotal = 0;
    this.genomesAwakenedTotal = 0;
    this.totalPolicyIters = 0;
    this.maxBrainNeurons = 0;
    this._bodyEnergyPrev = new Map();

    this.loadPreset(this.config.presetId || 'vents');
  }

  loadPreset(presetId) {
    const p = PRESETS[presetId] || PRESETS.vents;
    this._applyPresetParams(p);
    this.clear();
    this.fields.reset(p.fieldPattern);
    this.seedRandomSoup(p.seedCount);
  }

  setEnvironment(presetId) {
    const p = PRESETS[presetId] || PRESETS.vents;
    this._applyPresetParams(p);
    this.fields.setPattern(p.fieldPattern);
  }

  _applyPresetParams(p) {
    this.config.presetId = p.id;
    this.config.solarFlux = p.solarFlux;
    this.config.solarDrift = p.solarDrift;
    this.config.stressLevel = p.stressLevel;
    this.config.mutationRate = p.mutationRate;
    this.config.energyShare = p.energyShare;
    this.config.metabolicCost = p.metabolicCost;
    this.config.forceScale = p.forceScale;
  }

  clear() {
    this.alive.fill(0);
    this.uid.fill(0);
    this.bondPeer.fill(-1);
    this.bondKind.fill(0);
    this.bondCharge.fill(0);
    this.bondCount.fill(0);
    this.launchBoost.fill(0);
    this.launchPops.length = 0;
    this.umbilicalParent.fill(-1);
    this.leechTarget.fill(-1);
    this.leechTargetUid.fill(0);
    this.leechAge.fill(0);
    this.fangMode.fill(0);
    this.fangClamp.fill(-1);
    this.fangClampUid.fill(0);
    this.coopTarget.fill(-1);
    this.coopTargetUid.fill(0);
    this.coopAge.fill(0);
    this.mutCount.fill(0);
    this.mutFlash.fill(0);
    this.eggTimer.fill(0);
    this.isGamete.fill(0);
    this.flash.fill(0);
    this.sigA.fill(0);
    this.sigX.fill(0);
    this.sigY.fill(0);
    this.mem.fill(0);
    this.elig.fill(0);
    this.expTurn.fill(0);
    this.policyIters.fill(0);
    for (let i = 0; i < MAX_CELLS; i++) {
      this.freeStack[i] = MAX_CELLS - 1 - i;
    }
    this.freeTop = MAX_CELLS;
    this.aliveCount = 0;
    this.bondTotal = 0;
    this.tick = 0;
    this.nextLineageId = 1;
    this.nextCellUid = 1;
    this.maxGeneration = 1;
    this.birthsTotal = 0;
    this.deathsTotal = 0;
    this.fertilizationsTotal = 0;
    this.launchesTotal = 0;
    this.mutationsTotal = 0;
    this.coopEventsTotal = 0;
    this.competeEventsTotal = 0;
    this.hasGenome.fill(0);
    this.gMorph.fill(0);
    this.gBodyCap.fill(0);
    this.bodyId.fill(-1);
    this._bodyStats.length = 0;
    this.vesicles.length = 0;
    this.endocytosisEvents.length = 0;
    this.endocytosisTotal = 0;
    this.exocytosisTotal = 0;
    this.genomesAwakenedTotal = 0;
    this.totalPolicyIters = 0;
    this.maxBrainNeurons = 0;
    this._bodyEnergyPrev.clear();
  }

  // Effective inertial mass per cell type (used for Newton's 2nd/3rd law & momentum-conserving catapult launches!)
  getCellMass(i) {
    const t = this.type[i];
    if (t === T_ARMOR) return 1.65;
    if (t === T_PUMP) return 1.30;
    if (t === T_SPORE || t === T_STEM) return 0.85;
    return 1.0;
  }

  seedRandomSoup(count = 560) {
    const pad = 10;
    for (let k = 0; k < count; k++) {
      this.spawnPrimordialCell(
        pad + Math.random() * (this.worldW - pad * 2),
        pad + Math.random() * (this.worldH - pad * 2)
      );
    }
  }

  // Primordial cells start as totipotent Stem cells (or occasional specialized single cells) carrying 4 organ genes!
  spawnPrimordialCell(wx, wy, forcedType = -1) {
    const i = this._allocCell();
    if (i < 0) return -1;

    this.x[i] = Math.max(3, Math.min(this.worldW - 3, wx));
    this.y[i] = Math.max(3, Math.min(this.worldH - 3, wy));
    this.prevX[i] = this.x[i];
    this.prevY[i] = this.y[i];
    this.vx[i] = (Math.random() - 0.5) * 1.4;
    this.vy[i] = (Math.random() - 0.5) * 1.4;
    this.energy[i] = 0.84 + Math.random() * 0.42;
    this.lastEnergy[i] = this.energy[i];
    this.age[i] = 0;
    this.maxAge[i] = 2800 + Math.random() * 1800;
    this.lineage[i] = this.nextLineageId++;
    this.generation[i] = 1;
    this.slot[i] = 0;
    this.umbilicalParent[i] = -1;
    this.leechTarget[i] = -1;
    this.leechAge[i] = 0;
    this.fangMode[i] = 0;
    this.fangClamp[i] = -1;
    this.flash[i] = 0.35;
    this.sigA[i] = 0;
    this.sigX[i] = 0;
    this.sigY[i] = 0;
    this.mem[i] = 0;
    this.elig[i] = 0;
    this.expTurn[i] = (Math.random() - 0.5) * 0.5;
    this.policyIters[i] = 0;

    // 4-slot organ differentiation blueprint (organs 1..11)
    const used = new Set();
    for (let s = 0; s < SLOTS; s++) {
      const idx = i * SLOTS + s;
      let t;
      if (s === 0 && Math.random() < 0.42) {
        t = Math.random() < 0.52 ? T_PHOTO : (Math.random() < 0.5 ? T_DIGEST : T_PUMP);
      } else {
        for (let tries = 0; tries < 6; tries++) {
          t = 1 + ((Math.random() * (NUM_TYPES - 1)) | 0);
          if (!used.has(t)) break;
        }
      }
      used.add(t);
      this.gType[idx] = t;
      this.gAdhesion[idx] = 0.42 + Math.random() * 0.58;
      this.gDiffProb[idx] = 0.52 + Math.random() * 0.42;
    }

    this.gValence[i] = 2 + ((Math.random() * 3) | 0);
    this.hasGenome[i] = this.type[i] === T_NEURON ? 1 : 0;
    this.gMorph[i] = (Math.random() * 4) | 0;
    this.gBodyCap[i] = 4 + ((Math.random() * 10) | 0);
    this.gBondLen[i] = 2.25 + Math.random() * 0.75;
    this.gKinBias[i] = 0.32 + Math.random() * 0.62;
    this.gAsym[i] = (Math.random() - 0.5) * 0.62;
    this.gBudSize[i] = 2 + ((Math.random() * 2) | 0);
    this.gReproMode[i] = (Math.random() * 4) | 0; // All 4 reproduction strategies start in the soup and compete!
    this.gBondKind[i] = (Math.random() * 4) | 0;  // All 4 functional bond genes compete: Struct/Muscle/Catapult/Axon!
    this.gSense[i] = Math.random();
    this.gHueShift[i] = (Math.random() - 0.5) * 32;
    this.eggTimer[i] = 0;
    this.isGamete[i] = 0;

    this.gSynGain[i] = (Math.random() - 0.25) * 2.6;
    this.gSynMem[i] = (Math.random() - 0.4) * 1.6;
    this.gSynTurn[i] = (Math.random() - 0.5) * Math.PI * 1.2;
    this.gSynBias[i] = (Math.random() - 0.5) * 0.7;
    this.gLearnRate[i] = 0.08 + Math.random() * 0.28;

    // 72% of primordial seeds start as totipotent Stem cells ready to differentiate into organs!
    this.type[i] = forcedType >= 0 ? forcedType : (Math.random() < 0.72 ? T_STEM : this.gType[i * SLOTS]);
    this.pAdhesion[i] = this.gAdhesion[i * SLOTS];
    this.pDiffProb[i] = this.gDiffProb[i * SLOTS];
    return i;
  }

  cloneCluster(cellIndices, targetX, targetY) {
    if (!cellIndices || cellIndices.length === 0) return [];
    const refIdx = cellIndices[0];
    const rx = this.x[refIdx];
    const ry = this.y[refIdx];
    const W = this.worldW;
    const H = this.worldH;

    let sumDx = 0, sumDy = 0;
    const offsets = [];
    for (let k = 0; k < cellIndices.length; k++) {
      const ci = cellIndices[k];
      if (!this.alive[ci]) continue;
      const dx = this.x[ci] - rx;
      const dy = this.y[ci] - ry;
      sumDx += dx;
      sumDy += dy;
      offsets.push({ old: ci, dx, dy });
    }
    if (offsets.length === 0) return [];
    const cx = sumDx / offsets.length;
    const cy = sumDy / offsets.length;

    const newLineage = this.nextLineageId++;
    const map = new Map();
    const spawned = [];

    for (const item of offsets) {
      const ni = this._allocCell();
      if (ni < 0) break;
      const oi = item.old;
      this.x[ni] = Math.max(3, Math.min(W - 3, targetX + (item.dx - cx)));
      this.y[ni] = Math.max(3, Math.min(H - 3, targetY + (item.dy - cy)));
      this.prevX[ni] = this.x[ni];
      this.prevY[ni] = this.y[ni];
      this.vx[ni] = this.vx[oi] * 0.5;
      this.vy[ni] = this.vy[oi] * 0.5;
      this.energy[ni] = Math.max(0.80, this.energy[oi]);
      this.lastEnergy[ni] = this.energy[ni];
      this.age[ni] = 0;
      this.maxAge[ni] = 2800 + Math.random() * 1800;
      this.lineage[ni] = newLineage;
      this.generation[ni] = this.generation[oi];
      this.slot[ni] = this.slot[oi];
      this.type[ni] = this.type[oi];
      this.pAdhesion[ni] = this.pAdhesion[oi];
      this.pDiffProb[ni] = this.pDiffProb[oi];
      this.umbilicalParent[ni] = -1;
      this.leechTarget[ni] = -1;
      this.fangMode[ni] = 0;
      this.fangClamp[ni] = -1;
      this.flash[ni] = 0.7;
      this.sigA[ni] = this.sigA[oi];
      this.sigX[ni] = this.sigX[oi];
      this.sigY[ni] = this.sigY[oi];
      this.mem[ni] = this.mem[oi];
      this.policyIters[ni] = this.policyIters[oi];

      for (let s = 0; s < SLOTS; s++) {
        const dst = ni * SLOTS + s;
        const src = oi * SLOTS + s;
        this.gType[dst] = this.gType[src];
        this.gAdhesion[dst] = this.gAdhesion[src];
        this.gDiffProb[dst] = this.gDiffProb[src];
      }
      this.gValence[ni] = this.gValence[oi];
      this.gBondLen[ni] = this.gBondLen[oi];
      this.gKinBias[ni] = this.gKinBias[oi];
      this.gAsym[ni] = this.gAsym[oi];
      this.gBudSize[ni] = this.gBudSize[oi];
      this.gReproMode[ni] = this.gReproMode[oi];
      this.gBondKind[ni] = this.gBondKind[oi];
      this.gSense[ni] = this.gSense[oi];
      this.eggTimer[ni] = 0;
      this.isGamete[ni] = 0;
      this.gHueShift[ni] = this.gHueShift[oi];
      this.gSynGain[ni] = this.gSynGain[oi];
      this.gSynMem[ni] = this.gSynMem[oi];
      this.gSynTurn[ni] = this.gSynTurn[oi];
      this.gSynBias[ni] = this.gSynBias[oi];
      this.gLearnRate[ni] = this.gLearnRate[oi];

      map.set(oi, ni);
      spawned.push(ni);
    }

    for (const [oi, ni] of map.entries()) {
      const base = oi * MAX_BONDS;
      for (let b = 0; b < MAX_BONDS; b++) {
        const peer = this.bondPeer[base + b];
        if (peer >= 0 && peer > oi && map.has(peer)) {
          this._addBond(ni, map.get(peer), this.bondKind[base + b]);
        }
      }
    }
    return spawned;
  }

  _allocCell() {
    if (this.freeTop <= 0) return -1;
    const i = this.freeStack[--this.freeTop];
    this.alive[i] = 1;
    this.uid[i] = this.nextCellUid++;
    this.hasGenome[i] = 0;
    this.bodyId[i] = -1;
    this.bondCount[i] = 0;
    this.umbilicalParent[i] = -1;
    this.leechTarget[i] = -1;
    this.leechTargetUid[i] = 0;
    this.leechAge[i] = 0;
    this.fangMode[i] = 0;
    this.fangClamp[i] = -1;
    this.fangClampUid[i] = 0;
    this.coopTarget[i] = -1;
    this.coopTargetUid[i] = 0;
    this.coopAge[i] = 0;
    this.mutCount[i] = 0;
    this.mutFlash[i] = 0;
    this.eggTimer[i] = 0;
    this.isGamete[i] = 0;
    this.launchBoost[i] = 0;
    const base = i * MAX_BONDS;
    for (let k = 0; k < MAX_BONDS; k++) {
      this.bondPeer[base + k] = -1;
      this.bondKind[base + k] = 0;
      this.bondCharge[base + k] = 0;
    }
    this.aliveCount++;
    return i;
  }

  _killCell(i) {
    if (!this.alive[i]) return;
    const base = i * MAX_BONDS;
    for (let b = 0; b < MAX_BONDS; b++) {
      const peer = this.bondPeer[base + b];
      if (peer >= 0) {
        if (this.umbilicalParent[peer] === i) this.umbilicalParent[peer] = -1;
        this._removeBondOneSide(peer, i);
        this.bondPeer[base + b] = -1;
        this.bondTotal--;
      }
    }
    this.bondCount[i] = 0;
    this.umbilicalParent[i] = -1;
    this.leechTarget[i] = -1;
    this.leechTargetUid[i] = 0;
    this.fangClamp[i] = -1;
    this.fangClampUid[i] = 0;
    this.coopTarget[i] = -1;
    this.coopTargetUid[i] = 0;
    this.coopAge[i] = 0;
    this.eggTimer[i] = 0;
    this.isGamete[i] = 0;
    this.launchBoost[i] = 0;

    const residual = 0.42 + Math.max(0, this.energy[i]) * 0.80;
    this.fields.addNutrient(this.x[i], this.y[i], residual);

    this.bodyId[i] = -1;
    this.hasGenome[i] = 0;
    this.alive[i] = 0;
    this.aliveCount--;
    this.deathsTotal++;
    this.freeStack[this.freeTop++] = i;
  }

  _areBonded(a, b) {
    const base = a * MAX_BONDS;
    return (
      this.bondPeer[base] === b ||
      this.bondPeer[base + 1] === b ||
      this.bondPeer[base + 2] === b ||
      this.bondPeer[base + 3] === b
    );
  }

  _inferBondKind(a, b) {
    const ta = this.type[a];
    const tb = this.type[b];
    const ka = this.gBondKind[a];
    const kb = this.gBondKind[b];

    // Cell wall-to-wall seals stay solid structural collagen
    if (ta === T_ARMOR && tb === T_ARMOR) return BOND_STRUCT;

    // Neural wiring naturally specializes into high-speed bioelectric Axons
    if ((ta === T_NEURON || tb === T_NEURON) && (ta === T_SENSOR || tb === T_SENSOR || (ta === T_NEURON && tb === T_NEURON) || ka === BOND_AXON || kb === BOND_AXON)) {
      return BOND_AXON;
    }

    // Motor interfaces naturally form contractile Muscle fibers (unless evolved as catapult spring!)
    if ((ta === T_MOTOR || tb === T_MOTOR) && ka !== BOND_SPRING && kb !== BOND_SPRING) {
      return BOND_MUSCLE;
    }

    // Evolvable elastic catapult launchers (especially potent on Fang, Venom, Spore, Motor, or spring lineages!)
    if (ka === BOND_SPRING || kb === BOND_SPRING) {
      if (ta === T_FANG || tb === T_FANG || ta === T_VENOM || tb === T_VENOM || ta === T_SPORE || tb === T_SPORE || ta === T_MOTOR || tb === T_MOTOR || (ka === BOND_SPRING && kb === BOND_SPRING)) {
        return BOND_SPRING;
      }
    }

    if (ka === BOND_MUSCLE || kb === BOND_MUSCLE) return BOND_MUSCLE;
    if (ka === BOND_AXON || kb === BOND_AXON) {
      if (ta === T_NEURON || tb === T_NEURON || ta === T_SENSOR || tb === T_SENSOR) return BOND_AXON;
    }
    return BOND_STRUCT;
  }

  _countArmorBonds(i) {
    const base = i * MAX_BONDS;
    let c = 0;
    for (let k = 0; k < MAX_BONDS; k++) {
      const peer = this.bondPeer[base + k];
      if (peer >= 0 && this.alive[peer] && this.type[peer] === T_ARMOR) c++;
    }
    return c;
  }

  _recomputeBodyStats() {
    this.bodyId.fill(-1);
    const stats = this._bodyStats;
    stats.length = 0;
    const q = this._bfsQueue;
    let nextBody = 0;

    for (let i = 0; i < MAX_CELLS; i++) {
      if (!this.alive[i] || this.bodyId[i] >= 0) continue;
      const bid = nextBody++;
      let head = 0, tail = 0;
      q[tail++] = i;
      this.bodyId[i] = bid;

      let sx = 0, sy = 0, sumE = 0;
      let armorCount = 0, neuronCount = 0, genomeCells = 0;
      let headX = 0, headY = 0, headN = 0;
      let tailX = 0, tailY = 0, tailN = 0;
      let svx = 0, svy = 0;
      let morphSum = [0, 0, 0, 0];
      let capSum = 0;
      let threatened = false;
      const members = [];

      while (head < tail) {
        const cur = q[head++];
        members.push(cur);
        const cxCur = this.x[cur];
        const cyCur = this.y[cur];
        sx += cxCur;
        sy += cyCur;
        svx += this.vx[cur];
        svy += this.vy[cur];
        sumE += this.energy[cur];
        const tc = this.type[cur];
        if (tc === T_ARMOR) armorCount++;
        if (tc === T_NEURON) neuronCount++;
        if (tc === T_SENSOR || tc === T_FANG || tc === T_LEECH) { headX += cxCur; headY += cyCur; headN++; }
        if (tc === T_MOTOR || tc === T_SPORE) { tailX += cxCur; tailY += cyCur; tailN++; }
        morphSum[this.gMorph[cur] & 3]++;
        capSum += this.gBodyCap[cur];
        if (this.hasGenome[cur]) genomeCells++;
        if (this._touchForeign[cur] || this.leechTarget[cur] >= 0 || this.fangClamp[cur] >= 0) {
          threatened = true;
        }
        const base = cur * MAX_BONDS;
        for (let k = 0; k < MAX_BONDS; k++) {
          const peer = this.bondPeer[base + k];
          if (peer >= 0 && this.alive[peer] && this.bodyId[peer] < 0) {
            this.bodyId[peer] = bid;
            q[tail++] = peer;
          }
        }
      }

      const count = members.length;
      const cx = sx / count;
      const cy = sy / count;
      let maxR2 = 2.25;
      for (let m = 0; m < count; m++) {
        const idx = members[m];
        const dx = this.x[idx] - cx;
        const dy = this.y[idx] - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 > maxR2) maxR2 = d2;
      }

      // Neural -> Genetic Material Awakening: growing a Neuron locks in faithful heritable genome across the body!
      const awakened = neuronCount > 0 || genomeCells > 0;
      if (awakened && genomeCells < count) {
        if (genomeCells === 0 && neuronCount > 0) this.genomesAwakenedTotal++;
        for (let m = 0; m < count; m++) {
          this.hasGenome[members[m]] = 1;
        }
      }

      const avgEnergy = sumE / count;
      const membraneGap = count >= 5 && armorCount < Math.max(2, Math.floor(count * 0.28));
      let goal = GOAL_NONE;
      if (awakened) {
        goal = (threatened || avgEnergy < 0.56 || membraneGap) ? GOAL_PROTECT : GOAL_REPLICATE;
      }

      // Determine dominant body-plan morphology & anterior-posterior axis
      let morph = 0;
      for (let m = 1; m < 4; m++) {
        if (morphSum[m] > morphSum[morph]) morph = m;
      }
      let ax = 0, ay = 0;
      if (headN > 0 && tailN > 0) {
        ax = (headX / headN) - (tailX / tailN);
        ay = (headY / headN) - (tailY / tailN);
      } else if (headN > 0) {
        ax = (headX / headN) - cx;
        ay = (headY / headN) - cy;
      } else if (tailN > 0) {
        ax = cx - (tailX / tailN);
        ay = cy - (tailY / tailN);
      }
      let aLen = Math.hypot(ax, ay);
      if (aLen < 0.2) {
        const vLen = Math.hypot(svx, svy);
        if (vLen > 0.25) { ax = svx / vLen; ay = svy / vLen; }
        else {
          const ang = (this.lineage[i] * 2.39996) % (Math.PI * 2);
          ax = Math.cos(ang); ay = Math.sin(ang);
        }
      } else {
        ax /= aLen; ay /= aLen;
      }

      // Dynamic neural-scaled body capacity: pre-neural protocells stay <= 14;
      // multi-neuron awakened organisms scale up to 128 cells!
      const avgCapGene = capSum / count;
      const maxCap = awakened
        ? Math.min(MAX_BODY_CELLS, Math.round(28 + neuronCount * 16 + avgCapGene * 3.0))
        : 14;

      if (neuronCount > this.maxBrainNeurons) this.maxBrainNeurons = neuronCount;

      // Body-level collective reward signal (fast credit assignment across all neurons in the organism)
      const prevE = this._bodyEnergyPrev.get(this.uid[i]);
      const bodyReward = prevE !== undefined ? (avgEnergy - prevE) : 0;
      this._bodyEnergyPrev.set(this.uid[i], avgEnergy);

      // Compute consensus elite neuron policy inside multi-neuron bodies for horizontal synaptic sharing
      let bestNeuronIdx = -1;
      let bestPI = -1;
      if (neuronCount >= 2) {
        for (let m = 0; m < count; m++) {
          const ci = members[m];
          if (this.type[ci] === T_NEURON && this.policyIters[ci] > bestPI) {
            bestPI = this.policyIters[ci];
            bestNeuronIdx = ci;
          }
        }
      }

      stats.push({
        id: bid,
        count,
        maxCap,
        morph,
        axisX: ax,
        axisY: ay,
        cx,
        cy,
        radius: Math.sqrt(maxR2) + 1.45,
        armorCount,
        neuronCount,
        hasGenome: awakened ? 1 : 0,
        lineage: this.lineage[i],
        goal,
        avgEnergy,
        bodyReward,
        bestNeuronIdx,
        members,
      });
    }
  }

  _exocytose(cellIdx, kind, dirX, dirY, amount) {
    if (this.vesicles.length >= 240) return false;
    const mag = Math.hypot(dirX, dirY);
    const ux = mag > 1e-4 ? dirX / mag : Math.cos(Math.random() * Math.PI * 2);
    const uy = mag > 1e-4 ? dirY / mag : Math.sin(Math.random() * Math.PI * 2);
    const spd = kind === VES_VENOM ? 9.5 : (kind === VES_TOXIN ? 8.0 : 5.2);
    const vx = this.vx[cellIdx] * 0.35 + ux * spd;
    const vy = this.vy[cellIdx] * 0.35 + uy * spd;
    this.vesicles.push({
      x: this.x[cellIdx] + ux * 1.9,
      y: this.y[cellIdx] + uy * 1.9,
      vx,
      vy,
      kind,
      amount,
      lineage: this.lineage[cellIdx],
      life: kind === VES_NUTRIENT ? 58 : 42,
      maxLife: kind === VES_NUTRIENT ? 58 : 42,
    });
    // Newton's 3rd law recoil on exocytosis
    const recoil = kind === VES_VENOM ? 0.95 : 0.55;
    this.vx[cellIdx] -= ux * recoil;
    this.vy[cellIdx] -= uy * recoil;
    this.exocytosisTotal++;
    return true;
  }

  _recordEndocytosis(x, y, ux, uy, kind = 0) {
    this.endocytosisTotal++;
    if (this.endocytosisEvents.length < 120) {
      this.endocytosisEvents.push({ x, y, ux, uy, life: 14, kind });
    }
  }

  _stepVesicles(dt) {
    const W = this.worldW;
    const H = this.worldH;
    const gw = this.gridW;
    const gh = this.gridH;
    const invCell = 1 / R_MAX;
    const drag = Math.exp(-dt * 2.2);

    // Decay endocytosis visual arcs
    for (let k = this.endocytosisEvents.length - 1; k >= 0; k--) {
      this.endocytosisEvents[k].life--;
      if (this.endocytosisEvents[k].life <= 0) this.endocytosisEvents.splice(k, 1);
    }

    for (let k = this.vesicles.length - 1; k >= 0; k--) {
      const v = this.vesicles[k];
      v.vx *= drag;
      v.vy *= drag;
      v.x += v.vx * dt;
      v.y += v.vy * dt;
      v.life--;

      if (v.x < 2) { v.x = 2; v.vx = Math.abs(v.vx) * 0.5; }
      else if (v.x > W - 2) { v.x = W - 2; v.vx = -Math.abs(v.vx) * 0.5; }
      if (v.y < 2) { v.y = 2; v.vy = Math.abs(v.vy) * 0.5; }
      else if (v.y > H - 2) { v.y = H - 2; v.vy = -Math.abs(v.vy) * 0.5; }

      // Check local cell collision / endocytosis capture
      let consumed = false;
      const gx = Math.max(0, Math.min(gw - 1, (v.x * invCell) | 0));
      const gy = Math.max(0, Math.min(gh - 1, (v.y * invCell) | 0));
      outer: for (let oy = -1; oy <= 1; oy++) {
        const ny = gy + oy;
        if (ny < 0 || ny >= gh) continue;
        for (let ox = -1; ox <= 1; ox++) {
          const nx = gx + ox;
          if (nx < 0 || nx >= gw) continue;
          let j = this.gridHead[ny * gw + nx];
          while (j >= 0) {
            const dx = v.x - this.x[j];
            const dy = v.y - this.y[j];
            const d2 = dx * dx + dy * dy;
            if (d2 < 7.84) { // radius 2.8
              const tj = this.type[j];
              if (v.kind === VES_NUTRIENT) {
                const ageElapsed = v.maxLife - v.life;
                if (ageElapsed >= 4 && (tj === T_DIGEST || tj === T_PUMP || tj === T_STEM || this.hasGenome[j])) {
                  const maxE = tj === T_PUMP ? 4.8 : 2.35;
                  this.energy[j] = Math.min(maxE, this.energy[j] + v.amount * 1.15);
                  this.flash[j] = Math.max(this.flash[j], 0.55);
                  const d = Math.sqrt(d2) || 1;
                  this._recordEndocytosis(this.x[j], this.y[j], dx / d, dy / d, 0);
                  consumed = true;
                  break outer;
                }
              } else if (this.lineage[j] !== v.lineage) {
                const resist = tj === T_ARMOR ? 0.80 : 0.15;
                const dmg = (v.kind === VES_VENOM ? 0.42 : 0.24) * v.amount * (1 - resist);
                this.energy[j] -= dmg;
                this.flash[j] = Math.max(this.flash[j], 0.65);
                if (v.kind === VES_VENOM) {
                  this.fields.secreteVenom(v.x, v.y, v.amount * 0.55, v.lineage);
                } else {
                  this.fields.paintToxin(v.x, v.y, 4.0, v.amount * 0.45);
                }
                consumed = true;
                break outer;
              }
            }
            j = this.gridNext[j];
          }
        }
      }

      if (consumed) {
        this.vesicles.splice(k, 1);
      } else if (v.life <= 0) {
        if (v.kind === VES_NUTRIENT) {
          this.fields.addNutrient(v.x, v.y, v.amount * 0.85);
        } else if (v.kind === VES_VENOM) {
          this.fields.secreteVenom(v.x, v.y, v.amount * 0.75, v.lineage);
        } else {
          this.fields.paintToxin(v.x, v.y, 4.5, v.amount * 0.65);
        }
        this.vesicles.splice(k, 1);
      }
    }
  }

  _addBond(a, b, forcedKind = -1) {
    if (a === b) return false;
    if (this.bondCount[a] >= this.gValence[a] || this.bondCount[b] >= this.gValence[b]) return false;
    if (this.bondCount[a] >= MAX_BONDS || this.bondCount[b] >= MAX_BONDS) return false;
    if (this._areBonded(a, b)) return false;

    // 1-cell-thick membrane ring rule: Armor cells form clean hollow shells (max 2 Armor-Armor links)
    if (this.type[a] === T_ARMOR && this.type[b] === T_ARMOR) {
      if (this._countArmorBonds(a) >= 2 || this._countArmorBonds(b) >= 2) return false;
    }

    // Dynamic neural-scaled sovereign body cap: pre-neural stays small, multi-neuron animals grow complex!
    const ba = this.bodyId[a];
    const bb = this.bodyId[b];
    const bodyA = ba >= 0 ? this._bodyStats[ba] : null;
    const bodyB = bb >= 0 ? this._bodyStats[bb] : null;
    const capA = bodyA ? bodyA.maxCap : 14;
    const capB = bodyB ? bodyB.maxCap : 14;
    if (bodyA && bodyB && ba !== bb) {
      if (bodyA.count + bodyB.count > Math.max(capA, capB)) return false;
    } else if (bodyA && bb < 0) {
      if (bodyA.count + 1 > capA) return false;
    } else if (bodyB && ba < 0) {
      if (bodyB.count + 1 > capB) return false;
    }

    const baseA = a * MAX_BONDS;
    const baseB = b * MAX_BONDS;
    let slotA = -1, slotB = -1;
    for (let k = 0; k < MAX_BONDS; k++) {
      if (slotA < 0 && this.bondPeer[baseA + k] < 0) slotA = k;
      if (slotB < 0 && this.bondPeer[baseB + k] < 0) slotB = k;
    }
    if (slotA < 0 || slotB < 0) return false;
    const kind = forcedKind >= 0 ? (forcedKind & 3) : this._inferBondKind(a, b);
    this.bondPeer[baseA + slotA] = b;
    this.bondPeer[baseB + slotB] = a;
    this.bondKind[baseA + slotA] = kind;
    this.bondKind[baseB + slotB] = kind;
    this.bondCharge[baseA + slotA] = 0;
    this.bondCharge[baseB + slotB] = 0;
    this.bondCount[a]++;
    this.bondCount[b]++;
    this.bondTotal++;
    if (bodyA && bodyB && ba !== bb) {
      const merged = bodyA.count + bodyB.count;
      bodyA.count = merged;
      bodyB.count = merged;
    } else if (bodyA && bb < 0) {
      bodyA.count++;
      this.bodyId[b] = ba;
    } else if (bodyB && ba < 0) {
      bodyB.count++;
      this.bodyId[a] = bb;
    }
    return true;
  }

  _removeBond(a, b) {
    if (this._removeBondOneSide(a, b)) {
      this._removeBondOneSide(b, a);
      if (this.umbilicalParent[a] === b) this.umbilicalParent[a] = -1;
      if (this.umbilicalParent[b] === a) this.umbilicalParent[b] = -1;
      this.bondTotal--;
    }
  }

  _removeBondOneSide(owner, peer) {
    const base = owner * MAX_BONDS;
    for (let k = 0; k < MAX_BONDS; k++) {
      if (this.bondPeer[base + k] === peer) {
        this.bondPeer[base + k] = -1;
        this.bondKind[base + k] = 0;
        this.bondCharge[base + k] = 0;
        this.bondCount[owner]--;
        return true;
      }
    }
    return false;
  }

  _setPeerBondCharge(owner, peer, val) {
    const base = owner * MAX_BONDS;
    for (let k = 0; k < MAX_BONDS; k++) {
      if (this.bondPeer[base + k] === peer) {
        this.bondCharge[base + k] = val;
        return;
      }
    }
  }

  // Stem-Cell Asymmetric Differentiation + Visible Umbilical Embryo Assembly!
  _divideCell(parent) {
    const child = this._allocCell();
    if (child < 0) return -1;

    const W = this.worldW;
    const H = this.worldH;
    const pType = this.type[parent];

    let outX = 0, outY = 0;
    const baseP = parent * MAX_BONDS;
    for (let b = 0; b < MAX_BONDS; b++) {
      const peer = this.bondPeer[baseP + b];
      if (peer >= 0 && this.alive[peer]) {
        outX -= this.x[peer] - this.x[parent];
        outY -= this.y[peer] - this.y[parent];
      }
    }
    const angle = outX * outX + outY * outY > 0.05
      ? Math.atan2(outY, outX) + (Math.random() - 0.5) * 0.9
      : Math.random() * Math.PI * 2;

    const dist = this.gBondLen[parent] * 0.86;
    this.x[child] = Math.max(3, Math.min(W - 3, this.x[parent] + Math.cos(angle) * dist));
    this.y[child] = Math.max(3, Math.min(H - 3, this.y[parent] + Math.sin(angle) * dist));
    this.prevX[child] = this.x[parent];
    this.prevY[child] = this.y[parent];
    this.vx[child] = this.vx[parent];
    this.vy[child] = this.vy[parent];

    if (pType === T_SPORE) {
      // Steady embryonic energy handoff so you calmly watch the Stem embryo grow cell-by-cell on the umbilical cord!
      const give = Math.min(0.64, this.energy[parent] * 0.48);
      this.energy[parent] -= give * 0.94;
      this.energy[child] = give;
    } else {
      const halfE = this.energy[parent] * 0.48;
      this.energy[parent] = halfE;
      this.energy[child] = halfE;
    }
    this.lastEnergy[child] = this.energy[child];

    this.age[child] = 0;
    this.maxAge[child] = 2800 + Math.random() * 1800;
    this.lineage[child] = this.lineage[parent];
    const nextGen = this.generation[parent] + 1;
    this.generation[child] = nextGen;
    if (nextGen > this.maxGeneration) this.maxGeneration = nextGen;
    this.flash[child] = 0.65;
    this.flash[parent] = Math.max(this.flash[parent], 0.35);
    this.sigA[child] = 0;
    this.sigX[child] = 0;
    this.sigY[child] = 0;
    this.mem[child] = 0;
    this.elig[child] = 0;
    this.expTurn[child] = (Math.random() - 0.5) * 0.5;
    this.policyIters[child] = (this.policyIters[parent] * (this.hasGenome[parent] ? 0.78 : 0.5)) | 0;

    // Copy & mutate 4-slot organ genome:
    // Pre-neural protocells (hasGenome=0) drift chaotically; once a Neuron awakens genetic material (hasGenome=1),
    // heredity locks in with high fidelity so the organism faithfully replicates itself!
    const parentHasGenome = this.hasGenome[parent] === 1;
    this.hasGenome[child] = parentHasGenome ? 1 : 0;
    const baseMut = this.config.mutationRate;
    const mut = parentHasGenome ? baseMut * 0.42 : Math.min(0.85, baseMut * 2.3 + 0.16);
    const mutStd = mut * 0.42;
    let majorMut = 0;
    for (let s = 0; s < SLOTS; s++) {
      const pIdx = parent * SLOTS + s;
      const cIdx = child * SLOTS + s;
      let t = this.gType[pIdx];
      if (Math.random() < mut * 0.34) {
        const nt = 1 + ((Math.random() * (NUM_TYPES - 1)) | 0);
        if (nt !== t) majorMut++;
        t = nt;
      }
      this.gType[cIdx] = t;

      let adh = this.gAdhesion[pIdx];
      let dp = this.gDiffProb[pIdx];
      if (Math.random() < mut) adh = Math.max(0, Math.min(1, adh + (Math.random() - 0.5) * mutStd));
      if (Math.random() < mut) dp = Math.max(0, Math.min(0.95, dp + (Math.random() - 0.5) * mutStd));
      this.gAdhesion[cIdx] = adh;
      this.gDiffProb[cIdx] = dp;
    }

    let val = this.gValence[parent];
    if (Math.random() < mut * 0.24) val = Math.max(1, Math.min(MAX_BONDS, val + (Math.random() < 0.5 ? -1 : 1)));
    this.gValence[child] = val;

    let bl = this.gBondLen[parent];
    if (Math.random() < mut * 0.45) bl = Math.max(2.15, Math.min(3.35, bl + (Math.random() - 0.5) * 0.35));
    this.gBondLen[child] = bl;

    let kb = this.gKinBias[parent];
    if (Math.random() < mut * 0.45) kb = Math.max(0, Math.min(1, kb + (Math.random() - 0.5) * 0.25));
    this.gKinBias[child] = kb;

    let asym = this.gAsym[parent];
    if (Math.random() < mut * 0.5) asym = Math.max(-0.55, Math.min(0.55, asym + (Math.random() - 0.5) * 0.25));
    this.gAsym[child] = asym;

    let budS = this.gBudSize[parent];
    if (Math.random() < mut * 0.35) budS = Math.max(2, Math.min(4, budS + (Math.random() < 0.5 ? -1 : 1)));
    this.gBudSize[child] = budS;

    // Reproduction strategy & mechanical bond kind evolve via mutation!
    let rMode = this.gReproMode[parent];
    if (Math.random() < mut * 0.14) {
      const nr = (Math.random() * 4) | 0;
      if (nr !== rMode) majorMut++;
      rMode = nr;
    }
    this.gReproMode[child] = rMode;

    let bKind = this.gBondKind[parent];
    if (Math.random() < mut * 0.16) {
      const nb = (Math.random() * 4) | 0;
      if (nb !== bKind) majorMut++;
      bKind = nb;
    }
    this.gBondKind[child] = bKind;

    let morph = this.gMorph[parent];
    if (Math.random() < mut * 0.14) {
      const nm = (Math.random() * 4) | 0;
      if (nm !== morph) majorMut++;
      morph = nm;
    }
    this.gMorph[child] = morph;

    let bCap = this.gBodyCap[parent];
    if (Math.random() < mut * 0.32) {
      bCap = Math.max(2, Math.min(16, bCap + (Math.random() < 0.5 ? -2 : 2)));
    }
    this.gBodyCap[child] = bCap;

    this.mutCount[child] = Math.min(65000, this.mutCount[parent] + majorMut);
    if (majorMut > 0) {
      this.mutationsTotal += majorMut;
      this.mutFlash[child] = 1.0;
      // Significant multi-trait mutation can speciate into a distinct competing/cooperating daughter lineage!
      if (majorMut >= 2 && (pType === T_SPORE || this.bondCount[parent] === 0)) {
        this.lineage[child] = this.nextLineageId++;
      }
    }

    let sense = this.gSense[parent];
    if (Math.random() < mut * 0.5) sense = Math.max(0, Math.min(1, sense + (Math.random() - 0.5) * 0.26));
    this.gSense[child] = sense;

    let hueS = this.gHueShift[parent];
    if (Math.random() < mut * 0.7) hueS = Math.max(-20, Math.min(20, hueS + (Math.random() - 0.5) * 8));
    this.gHueShift[child] = hueS;

    let sg = this.gSynGain[parent];
    let sm = this.gSynMem[parent];
    let st = this.gSynTurn[parent];
    let sb = this.gSynBias[parent];
    let lr = this.gLearnRate[parent];
    // High-fidelity synaptic inheritance for awakened brains so learned policies compound across generations
    const synMut = parentHasGenome ? mut * 0.45 : mut * 0.65;
    if (Math.random() < synMut) sg = Math.max(-2.8, Math.min(2.8, sg + (Math.random() - 0.5) * 0.48));
    if (Math.random() < synMut) sm = Math.max(-1.4, Math.min(1.4, sm + (Math.random() - 0.5) * 0.36));
    if (Math.random() < synMut) {
      st += (Math.random() - 0.5) * 0.62;
      if (st > Math.PI) st -= Math.PI * 2;
      else if (st < -Math.PI) st += Math.PI * 2;
    }
    if (Math.random() < synMut) sb = Math.max(-0.85, Math.min(0.85, sb + (Math.random() - 0.5) * 0.24));
    if (Math.random() < mut * 0.42) lr = Math.max(0.05, Math.min(0.55, lr + (Math.random() - 0.5) * 0.09));
    this.gSynGain[child] = sg;
    this.gSynMem[child] = sm;
    this.gSynTurn[child] = st;
    this.gSynBias[child] = sb;
    this.gLearnRate[child] = lr;

    // --- Evolvable Multi-Strategy Reproduction (Viviparous / Oviparous / Spore / Sexual!) ---
    if (pType === T_SPORE) {
      const mode = this.gReproMode[parent];
      this.slot[child] = 0;
      this.type[child] = T_STEM;
      this.pAdhesion[child] = this.gAdhesion[child * SLOTS];
      this.pDiffProb[child] = this.gDiffProb[child * SLOTS];

      if (mode === REPRO_VIVIPAROUS) {
        // 0) 胎生: Attached Stem embryo visibly grows cell-by-cell on umbilical cord!
        if (this._addBond(parent, child, BOND_STRUCT)) {
          this.umbilicalParent[child] = parent;
        }
      } else if (mode === REPRO_OVIPAROUS) {
        // 1) 卵生: Armored high-yolk egg laid gently beside parent; incubates safely then hatches!
        const yolk = Math.min(1.48, this.energy[parent] * 0.72 + this.energy[child]);
        this.energy[parent] = Math.max(0.24, this.energy[parent] * 0.42);
        this.energy[child] = yolk;
        this.eggTimer[child] = 95 + ((Math.random() * 65) | 0);
        this.vx[child] = this.vx[parent] * 0.3 + Math.cos(angle) * 1.4;
        this.vy[child] = this.vy[parent] * 0.3 + Math.sin(angle) * 1.4;
      } else if (mode === REPRO_SPORE) {
        // 2) 孢子: Releases 2 lightweight drifting micro-spores to colonize distant habitats!
        this.energy[child] = Math.max(0.42, this.energy[child] * 0.78);
        this.vx[child] = Math.cos(angle) * 4.4;
        this.vy[child] = Math.sin(angle) * 4.4;
        // Second sister micro-spore launched at complementary angle if capacity allows
        if (this.aliveCount < MAX_CELLS - 6 && this.energy[parent] > 0.38) {
          this._spawnMicroSpore(parent, angle + 0.9, false);
        }
      } else {
        // 3) 有性生殖: Releases motile haploid gametes that actively swim & fuse with non-kin gametes for crossover!
        this.isGamete[child] = 1;
        this.energy[child] = Math.max(0.56, this.energy[child] * 0.94);
        this.maxAge[child] = 960;
        this.expTurn[child] = angle;
        this.vx[child] = Math.cos(angle) * 4.4;
        this.vy[child] = Math.sin(angle) * 4.4;
        if (this.aliveCount < MAX_CELLS - 6 && this.energy[parent] > 0.36) {
          this._spawnMicroSpore(parent, angle + 1.8, true);
        }
      }
    } else if (pType === T_STEM) {
      // Asymmetric Stem-Cell Division!
      // Parent advances its internal developmental counter; child either stays Stem (expanding stem pool)
      // OR differentiates into one of the 4 evolved organ slots (influenced by local bond/neural cue!).
      const nextSlot = (this.slot[parent] + 1) % SLOTS;
      this.slot[parent] = nextSlot;

      let chosenSlot = nextSlot;
      // If bonded to an active Neuron, brain signal can bias which organ slot the Stem differentiates into!
      if (this._inN[parent] > 0) {
        const sig = this._inA[parent] / this._inN[parent];
        if (sig > 0.35) chosenSlot = 2;
        else if (sig < -0.35) chosenSlot = 1;
      }

      const staysStem = Math.random() > this.pDiffProb[parent];
      this.slot[child] = chosenSlot;
      this.type[child] = staysStem ? T_STEM : this.gType[child * SLOTS + chosenSlot];
      this.pAdhesion[child] = this.gAdhesion[child * SLOTS + chosenSlot];
      this.pDiffProb[child] = this.gDiffProb[child * SLOTS + chosenSlot];

      if (this.type[child] === T_NEURON) {
        if (!this.hasGenome[child]) this.genomesAwakenedTotal++;
        this.hasGenome[child] = 1;
      }

      const pBid = this.bodyId[parent];
      const pBody = pBid >= 0 ? this._bodyStats[pBid] : null;
      const pBodySize = pBody ? pBody.count : 1;
      const pBodyCap = pBody ? pBody.maxCap : 14;
      const shouldCytokinesis = pBodySize >= pBodyCap - 1;
      const bondAffinity = 0.5 * (this.pAdhesion[parent] + this.pAdhesion[child]) + 0.14;
      if (!shouldCytokinesis && (this.umbilicalParent[parent] >= 0 || Math.random() < Math.min(0.96, bondAffinity))) {
        this._addBond(parent, child);
      } else if (shouldCytokinesis) {
        // Clean cytokinesis budding: daughter separates with gentle outward impulse as a new sovereign organism!
        this.vx[child] += Math.cos(angle) * 2.8;
        this.vy[child] += Math.sin(angle) * 2.8;
      }
    } else {
      // Differentiated somatic cells divide conservatively: usually same tissue type (or rare dedifferentiation to Stem)
      const dediff = Math.random() < 0.22;
      this.slot[child] = this.slot[parent];
      this.type[child] = dediff ? T_STEM : pType;
      this.pAdhesion[child] = this.pAdhesion[parent];
      this.pDiffProb[child] = this.pDiffProb[parent];
      if (this.type[child] === T_NEURON) {
        if (!this.hasGenome[child]) this.genomesAwakenedTotal++;
        this.hasGenome[child] = 1;
      }

      const pBid = this.bodyId[parent];
      const pBody = pBid >= 0 ? this._bodyStats[pBid] : null;
      const pBodySize = pBody ? pBody.count : 1;
      const pBodyCap = pBody ? pBody.maxCap : 14;
      const shouldCytokinesis = pBodySize >= pBodyCap - 1;
      let bondAffinity = 0.5 * (this.pAdhesion[parent] + this.pAdhesion[child]);
      if (pType === T_ARMOR || pType === T_PUMP || pType === T_NEURON || pType === T_DIGEST) {
        bondAffinity = Math.min(0.96, bondAffinity + 0.12);
      }
      if (!shouldCytokinesis && bondAffinity > 0.28 && Math.random() < Math.min(0.95, bondAffinity * 1.15)) {
        this._addBond(parent, child);
      } else if (shouldCytokinesis) {
        this.vx[child] += Math.cos(angle) * 2.6;
        this.vy[child] += Math.sin(angle) * 2.6;
      }
    }

    this.birthsTotal++;
    return child;
  }

  // Sister micro-spore / sister gamete helper for REPRO_SPORE & REPRO_SEXUAL
  _spawnMicroSpore(parent, angle, asGamete = false) {
    const child = this._allocCell();
    if (child < 0) return -1;
    const W = this.worldW;
    const H = this.worldH;
    const dist = 2.4;
    this.x[child] = Math.max(3, Math.min(W - 3, this.x[parent] + Math.cos(angle) * dist));
    this.y[child] = Math.max(3, Math.min(H - 3, this.y[parent] + Math.sin(angle) * dist));
    this.prevX[child] = this.x[parent];
    this.prevY[child] = this.y[parent];
    this.vx[child] = Math.cos(angle) * 4.6;
    this.vy[child] = Math.sin(angle) * 4.6;
    const share = Math.min(asGamete ? 0.50 : 0.46, this.energy[parent] * 0.45);
    this.energy[parent] -= share;
    this.energy[child] = Math.max(0.46, share);
    this.lastEnergy[child] = this.energy[child];
    this.age[child] = 0;
    this.maxAge[child] = asGamete ? 960 : 2800 + Math.random() * 1800;
    this.isGamete[child] = asGamete ? 1 : 0;
    this.expTurn[child] = angle;
    this.lineage[child] = this.lineage[parent];
    this.generation[child] = this.generation[parent] + 1;
    if (this.generation[child] > this.maxGeneration) this.maxGeneration = this.generation[child];
    this.slot[child] = 0;
    this.type[child] = T_STEM;

    for (let s = 0; s < SLOTS; s++) {
      const dst = child * SLOTS + s;
      const src = parent * SLOTS + s;
      this.gType[dst] = this.gType[src];
      this.gAdhesion[dst] = this.gAdhesion[src];
      this.gDiffProb[dst] = this.gDiffProb[src];
    }
    this.pAdhesion[child] = this.gAdhesion[child * SLOTS];
    this.pDiffProb[child] = this.gDiffProb[child * SLOTS];
    this.gValence[child] = this.gValence[parent];
    this.gBondLen[child] = this.gBondLen[parent];
    this.gKinBias[child] = this.gKinBias[parent];
    this.gAsym[child] = this.gAsym[parent];
    this.gBudSize[child] = this.gBudSize[parent];
    this.gReproMode[child] = this.gReproMode[parent];
    this.gBondKind[child] = this.gBondKind[parent];
    this.gSense[child] = this.gSense[parent];
    this.gHueShift[child] = this.gHueShift[parent];
    this.gSynGain[child] = this.gSynGain[parent];
    this.gSynMem[child] = this.gSynMem[parent];
    this.gSynTurn[child] = this.gSynTurn[parent];
    this.gSynBias[child] = this.gSynBias[parent];
    this.gLearnRate[child] = this.gLearnRate[parent];
    this.policyIters[child] = (this.policyIters[parent] * (this.hasGenome[parent] ? 0.78 : 0.5)) | 0;
    this.birthsTotal++;
    return child;
  }

  // True Sexual Fertilization & Genetic Crossover between two non-kin gametes!
  _fertilizeGametes(a, b) {
    if (!this.alive[a] || !this.alive[b]) return false;
    if (!this.isGamete[a] || !this.isGamete[b]) return false;

    // Combine energies + hybrid vigor boost -> zygote immediately begins rich embryonic assembly!
    this.energy[a] = Math.min(2.25, this.energy[a] + this.energy[b] + 0.36);
    this.lastEnergy[a] = this.energy[a];
    this.x[a] = 0.5 * (this.x[a] + this.x[b]);
    this.y[a] = 0.5 * (this.y[a] + this.y[b]);
    this.vx[a] = 0.5 * (this.vx[a] + this.vx[b]);
    this.vy[a] = 0.5 * (this.vy[a] + this.vy[b]);
    this.isGamete[a] = 0;
    this.type[a] = T_STEM;
    this.slot[a] = 0;
    this.age[a] = 0;
    this.maxAge[a] = 3000 + Math.random() * 1800;
    this.lineage[a] = this.nextLineageId++; // Brand-new hybrid recombinant lineage!
    const nextGen = Math.max(this.generation[a], this.generation[b]) + 1;
    this.generation[a] = nextGen;
    if (nextGen > this.maxGeneration) this.maxGeneration = nextGen;
    this.flash[a] = 0.85;

    // Per-slot chromosomal crossover across all 4 organ blueprints!
    for (let s = 0; s < SLOTS; s++) {
      if (Math.random() < 0.5) {
        const dst = a * SLOTS + s;
        const src = b * SLOTS + s;
        this.gType[dst] = this.gType[src];
        this.gAdhesion[dst] = this.gAdhesion[src];
        this.gDiffProb[dst] = this.gDiffProb[src];
      }
    }
    this.pAdhesion[a] = this.gAdhesion[a * SLOTS];
    this.pDiffProb[a] = this.gDiffProb[a * SLOTS];

    // Structural, reproductive & synaptic brain crossover!
    if (Math.random() < 0.5) this.gValence[a] = this.gValence[b];
    this.gBondLen[a] = 0.5 * (this.gBondLen[a] + this.gBondLen[b]);
    this.gKinBias[a] = 0.5 * (this.gKinBias[a] + this.gKinBias[b]);
    if (Math.random() < 0.5) this.gAsym[a] = this.gAsym[b];
    if (Math.random() < 0.5) this.gBudSize[a] = this.gBudSize[b];
    if (Math.random() < 0.5) this.gReproMode[a] = this.gReproMode[b];
    if (Math.random() < 0.5) this.gBondKind[a] = this.gBondKind[b];
    this.gSense[a] = 0.5 * (this.gSense[a] + this.gSense[b]);
    this.gHueShift[a] = 0.5 * (this.gHueShift[a] + this.gHueShift[b]);

    // Cross over RL neural brain weights & inherit higher strategy maturity!
    if (Math.random() < 0.5) this.gSynGain[a] = this.gSynGain[b];
    if (Math.random() < 0.5) this.gSynMem[a] = this.gSynMem[b];
    if (Math.random() < 0.5) this.gSynTurn[a] = this.gSynTurn[b];
    if (Math.random() < 0.5) this.gSynBias[a] = this.gSynBias[b];
    this.gLearnRate[a] = 0.5 * (this.gLearnRate[a] + this.gLearnRate[b]);
    this.mutCount[a] = Math.min(65000, Math.max(this.mutCount[a], this.mutCount[b]) + 1);
    this.mutFlash[a] = 1.0;
    this.mutationsTotal++;
    this.policyIters[a] = Math.max(this.policyIters[a], this.policyIters[b]);

    // Cleanly absorb gamete b into zygote a (no residual nutrient leak)
    this.alive[b] = 0;
    this.bondCount[b] = 0;
    this.isGamete[b] = 0;
    this.aliveCount--;
    this.freeStack[this.freeTop++] = b;
    this.fertilizationsTotal++;
    return true;
  }

  step(dt = 0.05) {
    this.tick++;
    const W = this.worldW;
    const H = this.worldH;
    const gw = this.gridW;
    const gh = this.gridH;

    // 1. Stamp semi-permeable Cell Wall barrier mask & build spatial hash
    this.fields.clearWallMask();
    this.gridHead.fill(-1);
    const invCell = 1 / R_MAX;
    for (let i = 0; i < MAX_CELLS; i++) {
      if (!this.alive[i]) continue;
      this.fx[i] = 0;
      this.fy[i] = 0;
      this.density[i] = 0;
      this.neighborShield[i] = 0;
      this.heteroBonds[i] = 0;
      this._inA[i] = 0;
      this._inX[i] = 0;
      this._inY[i] = 0;
      this._inN[i] = 0;
      this._senseX[i] = 0;
      this._senseY[i] = 0;
      this._bodyDirX[i] = 0;
      this._bodyDirY[i] = 0;
      this._touchForeign[i] = 0;
      if (this.flash[i] > 0) this.flash[i] = Math.max(0, this.flash[i] - dt * 1.9);

      if (this.type[i] === T_ARMOR) {
        this.fields.stampWall(this.x[i], this.y[i]);
      }

      let gx = (this.x[i] * invCell) | 0;
      let gy = (this.y[i] * invCell) | 0;
      if (gx < 0) gx = 0;
      else if (gx >= gw) gx = gw - 1;
      if (gy < 0) gy = 0;
      else if (gy >= gh) gy = gh - 1;
      const b = gy * gw + gx;
      this.gridNext[i] = this.gridHead[b];
      this.gridHead[b] = i;
    }

    // 1.5 Recompute sovereign body topology, neural->genome awakening & sole dual goal (Protect vs Replicate)
    if ((this.tick & 63) === 0 && this._bodyEnergyPrev.size > 900) this._bodyEnergyPrev.clear();
    this._recomputeBodyStats();

    // 2. Step bounded PDE fields with live Cell Wall diffusion isolation + Exocytosis/Endocytosis vesicles
    this.fields.step(dt, this.config);
    this._stepVesicles(dt);

    // 3. Pairwise local physics, STRICT Sensor-only vision, tactile Venom/Fang/Leech/Digest
    const M = this.matrix;
    const forceScale = this.config.forceScale * 14.5;
    const rMax2 = R_MAX * R_MAX;
    const rBond2 = R_BOND_FORM * R_BOND_FORM;
    const rBite2 = R_BITE * R_BITE;
    const rCore = R_CORE;
    const invMidRange = 1 / ((R_MAX - rCore) * 0.5);
    const midDist = (R_MAX + rCore) * 0.5;
    const toFertilize = [];

    for (let gy = 0; gy < gh; gy++) {
      for (let gx = 0; gx < gw; gx++) {
        let i = this.gridHead[gy * gw + gx];
        while (i >= 0) {
          const xi = this.x[i];
          const yi = this.y[i];
          const ti = this.type[i];
          const rowM = M[ti];
          const asymI = this.gAsym[i];
          const linI = this.lineage[i];
          const isSensor = ti === T_SENSOR;
          const isFang = ti === T_FANG;
          const isLeech = ti === T_LEECH;
          const isDigest = ti === T_DIGEST;
          const isVenom = ti === T_VENOM;
          const thrustGain = ti === T_MOTOR ? 1.38 : (isFang || isLeech) ? 1.18 : 0.84;

          for (let oy = -1; oy <= 1; oy++) {
            const ny = gy + oy;
            if (ny < 0 || ny >= gh) continue;
            const rowOff = ny * gw;
            for (let ox = -1; ox <= 1; ox++) {
              const nx = gx + ox;
              if (nx < 0 || nx >= gw) continue;
              let j = this.gridHead[rowOff + nx];
              while (j >= 0) {
                if (j !== i) {
                  const dx = this.x[j] - xi;
                  const dy = this.y[j] - yi;
                  const d2 = dx * dx + dy * dy;
                  if (d2 > 1e-5 && d2 < rMax2) {
                    const d = Math.sqrt(d2);
                    const invD = 1 / d;
                    const ux = dx * invD;
                    const uy = dy * invD;
                    const tj = this.type[j];

                    if (d < 5.6) {
                      this.density[i] += 1 - d / 5.6;
                    }

                    // STRICT LOCAL SENSING: ONLY Sensor cells perceive neighbors beyond tactile contact!
                    if (isSensor && linI !== this.lineage[j]) {
                      const weight = 1 - d / R_MAX;
                      if (tj === T_FANG || tj === T_LEECH || tj === T_VENOM) {
                        this._senseX[i] -= ux * weight * 1.75;
                        this._senseY[i] -= uy * weight * 1.75;
                      } else if (tj === T_PHOTO || tj === T_PUMP || tj === T_STEM || tj === T_SPORE) {
                        this._senseX[i] += ux * weight * 0.78;
                        this._senseY[i] += uy * weight * 0.78;
                      }
                    }

                    // Venom ONLY detects direct physical touch (d < R_BITE) — zero god-view!
                    if (isVenom && d2 < rBite2 && linI !== this.lineage[j]) {
                      this._touchForeign[i] = 1;
                    }

                    const bi = this.bodyId[i];
                    const bj = this.bodyId[j];
                    const diffBody = bi >= 0 && bj >= 0 && bi !== bj;
                    const sizeI = bi >= 0 && this._bodyStats[bi] ? this._bodyStats[bi].count : 1;
                    const sizeJ = bj >= 0 && this._bodyStats[bj] ? this._bodyStats[bj].count : 1;

                    // Strong inter-body cell-membrane repulsion keeps distinct organisms separated!
                    if (diffBody && d < 4.35 && (ti === T_ARMOR || tj === T_ARMOR || (sizeI >= 3 && sizeJ >= 3))) {
                      const mRep = ((4.35 - d) / 4.35) * 54.0;
                      this.fx[i] -= ux * mRep;
                      this.fy[i] -= uy * mRep;
                    }

                    if (d < rCore) {
                      const rep = ((rCore - d) / rCore) * 44.0;
                      this.fx[i] -= ux * rep;
                      this.fy[i] -= uy * rep;
                    } else {
                      const kernel = 1 - Math.abs(d - midDist) * invMidRange;
                      if (kernel > 0) {
                        let affinity = rowM[tj] + asymI * 0.18;
                        // Prevent multi-cell bodies from pulling into giant solid clumps
                        if (diffBody && sizeI >= 3 && sizeJ >= 3 && affinity > 0) {
                          affinity *= 0.18;
                        }
                        const mag = affinity * kernel * forceScale * thrustGain;
                        this.fx[i] += ux * mag;
                        this.fy[i] += uy * mag;
                      }
                    }

                    // --- Sexual Gamete Chemotactic Attraction & Fertilization ---
                    if (this.isGamete[i] && this.isGamete[j] && linI !== this.lineage[j]) {
                      if (i < j && d2 < 16.0) {
                        toFertilize.push(i, j);
                      } else {
                        // Local gamete pheromone pull
                        const pull = (1 - d / R_MAX) * 42.0;
                        this.fx[i] += ux * pull;
                        this.fy[i] += uy * pull;
                      }
                      j = this.gridNext[j];
                      continue;
                    }

                    // Eggs & gametes stay free-floating until hatched/fertilized (no premature bonding/predation)
                    const iDormant = this.eggTimer[i] > 0 || this.isGamete[i] === 1;
                    const jDormant = this.eggTimer[j] > 0 || this.isGamete[j] === 1;

                    // Phagocytosis (胞吞): Digestive/Fang rim cells of a body can engulf weak free foreign cells!
                    if (
                      (isDigest || isFang) &&
                      !iDormant &&
                      !jDormant &&
                      d2 < rBite2 &&
                      linI !== this.lineage[j] &&
                      this.bondCount[j] === 0 &&
                      tj !== T_ARMOR &&
                      this.energy[j] > 0.05 &&
                      this.energy[j] < 0.62 &&
                      sizeI >= 3 &&
                      this.energy[i] < 2.2
                    ) {
                      this.energy[i] = Math.min(2.35, this.energy[i] + this.energy[j] * 0.78);
                      this.flash[i] = 0.8;
                      this._recordEndocytosis(xi, yi, ux, uy, 1);
                      this._killCell(j);
                      j = this.gridNext[j];
                      continue;
                    }

                    // Adhesion / Cell-Wall Sealing / Organ Pairing (Zero foreign welding across sovereign bodies!)
                    if (i < j && d2 < rBond2 && !iDormant && !jDormant) {
                      const sameLin = linI === this.lineage[j];
                      const capPair = Math.max(
                        bi >= 0 && this._bodyStats[bi] ? this._bodyStats[bi].maxCap : 14,
                        bj >= 0 && this._bodyStats[bj] ? this._bodyStats[bj].maxCap : 14
                      );
                      const allowCrossBody = sameLin && (sizeI + sizeJ <= capPair);
                      if (allowCrossBody && this.bondCount[i] < this.gValence[i] && this.bondCount[j] < this.gValence[j]) {
                        const kinFactor = 1.0;
                        let structBonus = 0;
                        if (ti === T_ARMOR && (tj === T_ARMOR || tj === T_PUMP)) structBonus = 0.30;
                        else if ((isVenom && (tj === T_DIGEST || tj === T_ARMOR)) || (tj === T_VENOM && (isDigest || ti === T_ARMOR))) {
                          structBonus = 0.24;
                        } else if ((isFang && (tj === T_DIGEST || tj === T_LEECH)) || (tj === T_FANG && (isDigest || isLeech))) {
                          structBonus = 0.24;
                        } else if ((ti === T_NEURON || tj === T_NEURON) && (ti === T_SENSOR || tj === T_SENSOR || ti === T_MOTOR || tj === T_MOTOR || ti === T_FANG || tj === T_FANG || ti === T_VENOM || tj === T_VENOM || ti === T_STEM || tj === T_STEM || ti === tj)) {
                          structBonus = 0.24;
                        }
                        const adh = (0.5 * (this.pAdhesion[i] + this.pAdhesion[j]) + structBonus) * kinFactor;
                        if (adh > 0.35 && Math.random() < adh * 0.26) {
                          this._addBond(i, j);
                        }
                      }
                    }

                    // Leech Bite-Latch (eggshells repel leeches!)
                    if (isLeech && !jDormant && this.leechTarget[i] < 0 && d2 < rBite2 && linI !== this.lineage[j] && this.energy[j] > 0.28 && !this._areBonded(i, j)) {
                      this.leechTarget[i] = j;
                      this.leechTargetUid[i] = this.uid[j];
                      this.leechAge[i] = 0;
                      this.competeEventsTotal++;
                    }

                    // Inter-Organism Cooperative Mutualism (异族互补合作共生!)
                    if (
                      i < j &&
                      !iDormant &&
                      !jDormant &&
                      linI !== this.lineage[j] &&
                      d2 < 17.64 &&
                      this.coopTarget[i] < 0 &&
                      this.coopTarget[j] < 0 &&
                      !this._areBonded(i, j) &&
                      this.bondCount[i] >= 1 &&
                      this.bondCount[j] >= 1
                    ) {
                      const avgKin = 0.5 * (this.gKinBias[i] + this.gKinBias[j]);
                      const iPred = ti === T_FANG || ti === T_LEECH || ti === T_VENOM;
                      const jPred = tj === T_FANG || tj === T_LEECH || tj === T_VENOM;
                      const complementary = ti !== tj && !iPred && !jPred && (
                        ti === T_PHOTO || tj === T_PHOTO || ti === T_PUMP || tj === T_PUMP ||
                        ti === T_ARMOR || tj === T_ARMOR || ti === T_SENSOR || tj === T_SENSOR ||
                        ti === T_NEURON || tj === T_NEURON
                      );
                      if (complementary && avgKin < 0.62 && Math.random() < (0.66 - avgKin) * 0.22) {
                        this.coopTarget[i] = j;
                        this.coopTargetUid[i] = this.uid[j];
                        this.coopAge[i] = 0;
                        this.coopEventsTotal++;
                      }
                    }

                    // Switchable Fang (eggshells have 90% resistance!)
                    if (isFang && !jDormant && d2 < rBite2) {
                      if (this.fangMode[i] === 1) {
                        if (linI === this.lineage[j] && !this._areBonded(i, j)) {
                          if (this._addBond(i, j)) {
                            this.flash[i] = 0.7;
                            this.flash[j] = 0.7;
                          }
                        } else if (linI !== this.lineage[j] && this.fangClamp[i] < 0 && !this._areBonded(i, j)) {
                          this.fangClamp[i] = j;
                          this.fangClampUid[i] = this.uid[j];
                        }
                      } else if (linI !== this.lineage[j] && !this._areBonded(i, j)) {
                        const def = tj === T_ARMOR ? 0.32 : Math.min(0.44, this.neighborShield[j] * 0.22);
                        const dmg = 2.6 * dt * (1 - def);
                        const torn = Math.min(this.energy[j], dmg);
                        if (torn > 0) {
                          this.energy[j] -= torn;
                          this.energy[i] = Math.min(2.2, this.energy[i] + torn * 0.26);
                          this.fields.addNutrient(this.x[j], this.y[j], torn * 0.96);
                          this.flash[i] = Math.max(this.flash[i], 0.55);
                          this.flash[j] = Math.max(this.flash[j], 0.72);
                        }
                        if (tj === T_LEECH && this.leechTarget[j] >= 0) {
                          this.leechTarget[j] = -1;
                          this.flash[i] = 0.85;
                        }
                        if (this.bondCount[j] > 0 && Math.random() < (this.energy[j] < 0.55 ? 0.14 : 0.04)) {
                          const bBase = j * MAX_BONDS;
                          for (let kb = 0; kb < MAX_BONDS; kb++) {
                            const vp = this.bondPeer[bBase + kb];
                            if (vp >= 0) {
                              this._removeBond(j, vp);
                              break;
                            }
                          }
                        }
                      }
                    }

                    // Soft Digest Contact (eggshells resist digestion!)
                    if (isDigest && !jDormant && d2 < rBite2 && linI !== this.lineage[j] && !this._areBonded(i, j)) {
                      const def = tj === T_ARMOR ? 0.94 : Math.min(0.84, this.neighborShield[j] * 0.44);
                      const kineticMult = this.launchBoost[i] > 0 ? 2.4 : 1.0; // Catapult-launched Fang dart deals ballistic impact!
                      const dmg = 1.45 * kineticMult * dt * (1 - def);
                      const eaten = Math.min(this.energy[j], dmg);
                      if (eaten > 0) {
                        this.energy[j] -= eaten;
                        this.energy[i] = Math.min(2.4, this.energy[i] + eaten * 0.90);
                        this.competeEventsTotal++;
                        this.flash[i] = Math.max(this.flash[i], 0.45);
                        this.flash[j] = Math.max(this.flash[j], 0.55);
                      }
                    }
                  }
                }
                j = this.gridNext[j];
              }
            }
          }
          i = this.gridNext[i];
        }
      }
    }

    // Execute queued sexual fertilizations (genetic crossover!)
    for (let k = 0; k < toFertilize.length; k += 2) {
      this._fertilizeGametes(toFertilize[k], toFertilize[k + 1]);
    }

    // Decay localized catapult recoil visual bursts
    for (let p = this.launchPops.length - 1; p >= 0; p--) {
      this.launchPops[p].life--;
      if (this.launchPops[p].life <= 0) this.launchPops.splice(p, 1);
    }

    // 4. Functional Bonds: Structural Collagen, Contractile Muscle, Momentum Catapult Launcher & High-Speed Axon
    const baseShare = this.config.energyShare * 2.25 * dt;
    const kSpring = 26.5;
    const kDamp = 3.4;

    for (let i = 0; i < MAX_CELLS; i++) {
      if (!this.alive[i] || this.bondCount[i] === 0) continue;
      const base = i * MAX_BONDS;
      const ti = this.type[i];

      for (let b = 0; b < MAX_BONDS; b++) {
        const j = this.bondPeer[base + b];
        if (j < 0 || j <= i) continue;

        const kind = this.bondKind[base + b];
        const dx = this.x[j] - this.x[i];
        const dy = this.y[j] - this.y[i];
        const d = Math.sqrt(dx * dx + dy * dy) + 1e-6;
        const rest = 0.5 * (this.gBondLen[i] + this.gBondLen[j]);
        const awakenedBond = this.hasGenome[i] && this.hasGenome[j];
        const breakMult = kind === BOND_AXON ? 3.8 : (awakenedBond ? 3.35 : 2.65);

        if (d > rest * breakMult) {
          this._removeBond(i, j);
          continue;
        }

        const jIsEmbryoOfI = this.umbilicalParent[j] === i;
        const iIsEmbryoOfJ = this.umbilicalParent[i] === j;
        if (jIsEmbryoOfI && this.bondCount[j] >= this.gBudSize[j] + 1) {
          this._removeBond(i, j);
          this.flash[j] = 0.85;
          continue;
        }
        if (iIsEmbryoOfJ && this.bondCount[i] >= this.gBudSize[i] + 1) {
          this._removeBond(i, j);
          this.flash[i] = 0.85;
          continue;
        }

        const ux = dx / d;
        const uy = dy / d;
        const tj = this.type[j];

        // --- Bond-Kind Specific Biomechanics ---
        let effRest = rest;
        let effK = kSpring;

        if (kind === BOND_MUSCLE) {
          // Contractile Muscle Fiber: driven by local neural/sensory signal or gentle myogenic wave!
          const sigAvg = 0.5 * (this.sigA[i] + this.sigA[j]);
          const myo = Math.sin(this.tick * 0.16 + (i * 0.37 + j * 0.53)) * 0.46;
          const drive = Math.max(-1, Math.min(1, Math.abs(sigAvg) > 0.12 ? sigAvg * 1.15 : myo));
          effRest = rest * (1 - 0.34 * drive);
          effK = kSpring * 1.48;
          this.bondCharge[base + b] = drive;
          this._setPeerBondCharge(j, i, drive);
          const workCost = 0.010 * Math.abs(drive) * dt;
          if (this.energy[i] > 0.25) this.energy[i] -= workCost;
          if (this.energy[j] > 0.25) this.energy[j] -= workCost;
        } else if (kind === BOND_SPRING && !jIsEmbryoOfI && !iIsEmbryoOfJ) {
          // Elastic Catapult Launcher: stores metabolic energy as coiled spring compression, then SNAPS conserving momentum!
          let ch = this.bondCharge[base + b];
          if (ch < 1.0 && this.energy[i] > 0.40 && this.energy[j] > 0.40) {
            const add = 0.095 * dt;
            ch = Math.min(1.0, ch + add);
            this.energy[i] -= add * 0.16;
            this.energy[j] -= add * 0.16;
          }
          this.bondCharge[base + b] = ch;
          this._setPeerBondCharge(j, i, ch);
          effRest = rest * (1 - 0.34 * ch);
          effK = kSpring * (1.2 + ch * 1.1);

          // Strict local launch trigger: neural fire, direct foreign touch, or full elastic pressure on projectile organs!
          const neuralFire = (this.sigA[i] > 0.30 || this.sigA[j] > 0.30);
          const touchFire = (this._touchForeign[i] === 1 || this._touchForeign[j] === 1);
          const isProjectilePair = (ti === T_FANG || tj === T_FANG || ti === T_VENOM || tj === T_VENOM || ti === T_SPORE || tj === T_SPORE);
          const autoFire = ch >= 0.99 && isProjectilePair && (this.bondCount[i] === 1 || this.bondCount[j] === 1);

          if (ch >= 0.68 && (neuralFire || touchFire || autoFire)) {
            // EXACT CONSERVATION OF MOMENTUM: m_i * dv_i + m_j * dv_j = 0!
            const mi = this.getCellMass(i);
            const mj = this.getCellMass(j);
            const impulse = 7.4 + 5.8 * ch;
            this.vx[i] -= (impulse / mi) * ux;
            this.vy[i] -= (impulse / mi) * uy;
            this.vx[j] += (impulse / mj) * ux;
            this.vy[j] += (impulse / mj) * uy;
            this.launchBoost[i] = 14;
            this.launchBoost[j] = 14;
            this.flash[i] = 0.72;
            this.flash[j] = 0.72;
            this.launchesTotal++;
            if (this.launchPops.length < 48) {
              this.launchPops.push({
                x: 0.5 * (this.x[i] + this.x[j]),
                y: 0.5 * (this.y[i] + this.y[j]),
                ux,
                uy,
                life: 10,
              });
            }
            this._removeBond(i, j);
            continue;
          }
        } else if (kind === BOND_AXON) {
          effRest = rest * 1.16;
          effK = kSpring * 0.65;
        }

        const fSpring = (d - effRest) * effK;
        const rvx = this.vx[j] - this.vx[i];
        const rvy = this.vy[j] - this.vy[i];
        const fx = ux * fSpring + rvx * kDamp;
        const fy = uy * fSpring + rvy * kDamp;

        // Equal & opposite internal bond force (Newton's 3rd Law -> exact momentum conservation!)
        this.fx[i] += fx;
        this.fy[i] += fy;
        this.fx[j] -= fx;
        this.fy[j] -= fy;

        this._bodyDirX[i] += ux;
        this._bodyDirY[i] += uy;
        this._bodyDirX[j] -= ux;
        this._bodyDirY[j] -= uy;

        if (tj === T_ARMOR) this.neighborShield[i] += 1.0;
        if (ti === T_ARMOR) this.neighborShield[j] += 1.0;
        if (ti !== tj) {
          this.heteroBonds[i]++;
          this.heteroBonds[j]++;
        }

        // Pump acts as both vascular heart & 3.5x energy storage vault!
        const hasPump = ti === T_PUMP || tj === T_PUMP;
        const heteroBoost = ti !== tj ? 1.50 : 0.82;
        const rate = baseShare * (hasPump ? 2.4 : 1.0) * heteroBoost;
        const fillI = ti === T_PUMP ? this.energy[i] * 0.42 : this.energy[i];
        const fillJ = tj === T_PUMP ? this.energy[j] * 0.42 : this.energy[j];
        let dE = (fillI - fillJ) * rate;

        if (jIsEmbryoOfI && this.energy[i] > 0.55) dE += 0.30 * dt;
        else if (iIsEmbryoOfJ && this.energy[j] > 0.55) dE -= 0.30 * dt;
        else if ((tj === T_SPORE || tj === T_STEM) && this.energy[i] > 0.85) dE += 0.10 * dt;
        else if ((ti === T_SPORE || ti === T_STEM) && this.energy[j] > 0.85) dE -= 0.10 * dt;

        this.energy[i] -= dE;
        this.energy[j] += dE;

        // Bioelectric Signal Conduction: Axons boost neural conduction by 2.2x and bridge across organs!
        const axonGain = kind === BOND_AXON ? 2.2 : 1.0;
        if (ti === T_SENSOR || ti === T_NEURON || (kind === BOND_AXON && Math.abs(this.sigA[i]) > 0.15)) {
          const g = (ti === T_SENSOR || ti === T_NEURON) ? axonGain : 0.65;
          this._inA[j] += this.sigA[i] * g;
          this._inX[j] += this.sigX[i] * g;
          this._inY[j] += this.sigY[i] * g;
          this._inN[j]++;
        }
        if (tj === T_SENSOR || tj === T_NEURON || (kind === BOND_AXON && Math.abs(this.sigA[j]) > 0.15)) {
          const g = (tj === T_SENSOR || tj === T_NEURON) ? axonGain : 0.65;
          this._inA[i] += this.sigA[j] * g;
          this._inX[i] += this.sigX[j] * g;
          this._inY[i] += this.sigY[j] * g;
          this._inN[i]++;
        }
      }
    }

    // 4b. Active Leech Siphons, Cooperative Mutualism Bridges & Switchable Fang Clamps
    for (let i = 0; i < MAX_CELLS; i++) {
      if (!this.alive[i]) continue;

      if (this.mutFlash[i] > 0) {
        this.mutFlash[i] = Math.max(0, this.mutFlash[i] - 0.075);
      }

      // Active Inter-Organism Cooperative Symbiosis (strictly uid-verified & short-range!)
      if (this.coopTarget[i] >= 0) {
        const partner = this.coopTarget[i];
        if (!this.alive[partner] || this.uid[partner] !== this.coopTargetUid[i] || this.lineage[partner] === this.lineage[i]) {
          this.coopTarget[i] = -1;
          this.coopTargetUid[i] = 0;
          this.coopAge[i] = 0;
        } else {
          const dx = this.x[partner] - this.x[i];
          const dy = this.y[partner] - this.y[i];
          const d = Math.sqrt(dx * dx + dy * dy) + 1e-6;
          if (d > 6.8 || this._areBonded(i, partner)) {
            this.coopTarget[i] = -1;
            this.coopTargetUid[i] = 0;
            this.coopAge[i] = 0;
          } else {
            if (this.coopAge[i] < 65000) this.coopAge[i]++;
            const ux = dx / d;
            const uy = dy / d;
            const fCoop = (d - 3.0) * 6.5;
            this.fx[i] += ux * fCoop;
            this.fy[i] += uy * fCoop;
            this.fx[partner] -= ux * fCoop;
            this.fy[partner] -= uy * fCoop;

            const eDiff = this.energy[i] - this.energy[partner];
            if (Math.abs(eDiff) > 0.14) {
              const flow = eDiff * 0.24 * dt;
              this.energy[i] -= flow;
              this.energy[partner] += flow;
            }
            if (this.type[partner] === T_ARMOR) this.neighborShield[i] += 0.65;
            if (this.type[i] === T_ARMOR) this.neighborShield[partner] += 0.65;
            if (this.type[i] === T_SENSOR || this.type[i] === T_NEURON) {
              this._inA[partner] += this.sigA[i] * 0.55;
              this._inX[partner] += this.sigX[i] * 0.55;
              this._inY[partner] += this.sigY[i] * 0.55;
              this._inN[partner]++;
            }
            if (this.type[partner] === T_SENSOR || this.type[partner] === T_NEURON) {
              this._inA[i] += this.sigA[partner] * 0.55;
              this._inX[i] += this.sigX[partner] * 0.55;
              this._inY[i] += this.sigY[partner] * 0.55;
              this._inN[i]++;
            }
          }
        }
      }

      if (this.type[i] === T_LEECH && this.leechTarget[i] >= 0) {
        const tgt = this.leechTarget[i];
        if (!this.alive[tgt] || this.uid[tgt] !== this.leechTargetUid[i] || this.lineage[tgt] === this.lineage[i]) {
          this.leechTarget[i] = -1;
          this.leechTargetUid[i] = 0;
          this.leechAge[i] = 0;
        } else {
          const dx = this.x[tgt] - this.x[i];
          const dy = this.y[tgt] - this.y[i];
          const d = Math.sqrt(dx * dx + dy * dy) + 1e-6;
          const neuralRelease = this._inN[i] > 0 && this._inA[i] / this._inN[i] < -0.58;
          if (d > 9.0 || neuralRelease) {
            this.leechTarget[i] = -1;
            this.leechTargetUid[i] = 0;
            this.leechAge[i] = 0;
          } else {
            if (this.leechAge[i] < 65000) this.leechAge[i]++;
            const ux = dx / d;
            const uy = dy / d;
            const fLatch = (d - 2.2) * 32.0;
            const fx = ux * fLatch + (this.vx[tgt] - this.vx[i]) * 3.0;
            const fy = uy * fLatch + (this.vy[tgt] - this.vy[i]) * 3.0;
            this.fx[i] += fx;
            this.fy[i] += fy;
            this.fx[tgt] -= fx * 0.72;
            this.fy[tgt] -= fy * 0.72;

            const def = this.type[tgt] === T_ARMOR ? 0.62 : Math.min(0.45, this.neighborShield[tgt] * 0.22);
            const drain = Math.min(this.energy[tgt], 1.45 * dt * (1 - def));
            if (drain > 0) {
              this.energy[tgt] -= drain;
              this.energy[i] = Math.min(2.4, this.energy[i] + drain * 0.92);
            }
          }
        }
      }

      // Fang mode is strictly driven by bonded Neuron/Sensor signals (no god-view!)
      if (this.type[i] === T_FANG) {
        if (this._inN[i] > 0) {
          const avgA = this._inA[i] / this._inN[i];
          if (avgA > 0.12) this.fangMode[i] = 1;
          else if (avgA < -0.12) this.fangMode[i] = 0;
          if (avgA < -0.72 && this.bondCount[i] > 1 && (this.tick + i) % 15 === 0) {
            const bBase = i * MAX_BONDS;
            for (let kb = 0; kb < MAX_BONDS; kb++) {
              const peer = this.bondPeer[bBase + kb];
              if (peer >= 0 && this.lineage[peer] !== this.lineage[i]) {
                this._removeBond(i, peer);
                this.flash[i] = 0.8;
                break;
              }
            }
          }
        } else {
          // Blind un-wired Fang stays in tactile Cut mode
          this.fangMode[i] = 0;
        }

        if (this.fangClamp[i] >= 0) {
          const tgt = this.fangClamp[i];
          if (this.fangMode[i] === 0 || !this.alive[tgt] || this.uid[tgt] !== this.fangClampUid[i]) {
            this.fangClamp[i] = -1;
            this.fangClampUid[i] = 0;
          } else {
            const dx = this.x[tgt] - this.x[i];
            const dy = this.y[tgt] - this.y[i];
            const d = Math.sqrt(dx * dx + dy * dy) + 1e-6;
            if (d > 6.8) {
              this.fangClamp[i] = -1;
            } else {
              const ux = dx / d;
              const uy = dy / d;
              const fGrip = (d - 2.15) * 34.0;
              const fx = ux * fGrip + (this.vx[tgt] - this.vx[i]) * 3.4;
              const fy = uy * fGrip + (this.vy[tgt] - this.vy[i]) * 3.4;
              this.fx[i] += fx;
              this.fy[i] += fy;
              this.fx[tgt] -= fx;
              this.fy[tgt] -= fy;
            }
          }
        }
      }
    }

    // 5. Strict-Locality Sensing, Online RL Brain Computation, Blind Motors, Metabolism & Division
    const env = this._env;
    const metabScale = this.config.metabolicCost;
    const drag = Math.exp(-dt * 4.2);
    const maxSpeed = 18.5;
    const toDivide = [];

    for (let i = 0; i < MAX_CELLS; i++) {
      if (!this.alive[i]) continue;

      const ti = this.type[i];
      const bid = this.bodyId[i];
      const body = bid >= 0 ? this._bodyStats[bid] : null;
      const bodyGoal = body ? body.goal : GOAL_NONE;
      this.fields.sampleAndGrad(this.x[i], this.y[i], env);

      // --- Anatomical Body-Plan Morphogenesis (Radial / Bilateral Swimmer / Tentacled Hunter / Segmented Worm) ---
      if (body && body.count >= 4) {
        const rx = this.x[i] - body.cx;
        const ry = this.y[i] - body.cy;
        const baseR = Math.max(2.6, Math.sqrt(body.count) * 1.42);
        const morph = body.hasGenome ? body.morph : MORPH_RADIAL;
        const ax = body.axisX;
        const ay = body.axisY;
        const px = -ay;
        const py = ax;
        // Project relative position onto body anterior-posterior axis (projA) & lateral axis (projP)
        const projA = rx * ax + ry * ay;
        const projP = rx * px + ry * py;

        if (morph === MORPH_BILATERAL || morph === MORPH_SEGMENTED) {
          const elong = morph === MORPH_SEGMENTED ? 2.65 : 1.95;
          const halfLen = baseR * elong * 0.72;
          const halfWid = baseR / Math.sqrt(elong);
          let targetA = projA;
          let targetP = projP;

          if (ti === T_SENSOR || ti === T_FANG || ti === T_LEECH) {
            // Anterior head / sensory & predatory snout
            targetA = halfLen * 0.92;
            targetP = Math.max(-halfWid * 0.65, Math.min(halfWid * 0.65, projP));
          } else if (ti === T_MOTOR) {
            // Posterior flagella / swimming tail
            targetA = -halfLen * 0.92;
            targetP = Math.max(-halfWid * 0.75, Math.min(halfWid * 0.75, projP));
            // Traveling sinusoidal swimming wave for segmented & bilateral organisms!
            const wave = Math.sin(this.tick * 0.20 - projA * 0.45) * (morph === MORPH_SEGMENTED ? 16.0 : 9.0);
            this.fx[i] += px * wave + ax * (bodyGoal === GOAL_PROTECT ? 10.0 : 7.5);
            this.fy[i] += py * wave + ay * (bodyGoal === GOAL_PROTECT ? 10.0 : 7.5);
          } else if (ti === T_NEURON) {
            // Centralized brain / ventral nerve cord along spine
            targetA = morph === MORPH_SEGMENTED ? Math.max(-halfLen * 0.55, Math.min(halfLen * 0.55, projA)) : halfLen * 0.26;
            targetP = 0;
          } else if (ti === T_ARMOR) {
            // Lateral armored epidermis hugging the streamlined ellipse
            const normA = Math.max(-0.95, Math.min(0.95, projA / Math.max(1, halfLen)));
            const envW = halfWid * Math.sqrt(Math.max(0.12, 1 - normA * normA));
            targetP = (projP >= 0 ? 1 : -1) * envW;
          } else {
            // Visceral interior organs (Photo, Digest, Pump, Stem, Spore)
            targetA = Math.max(-halfLen * 0.65, Math.min(halfLen * 0.65, projA));
            targetP = Math.max(-halfWid * 0.55, Math.min(halfWid * 0.55, projP));
          }

          const dA = Math.max(-7.2, Math.min(7.2, (targetA - projA) * 2.6));
          const dP = Math.max(-7.8, Math.min(7.8, (targetP - projP) * 3.2));
          this.fx[i] += ax * dA + px * dP;
          this.fy[i] += ay * dA + py * dP;
        } else {
          // MORPH_RADIAL or MORPH_PREDATOR (tentacled hunter with protruding weapon/sensor limbs!)
          const dist = Math.hypot(rx, ry);
          const isTentacle = morph === MORPH_PREDATOR && (ti === T_FANG || ti === T_LEECH || ti === T_VENOM || ti === T_SENSOR);
          const isRim = ti === T_ARMOR || ti === T_SENSOR || ti === T_MOTOR || ti === T_FANG || ti === T_VENOM || ti === T_LEECH || ti === T_PUMP;
          if (dist > 0.08) {
            const ux = rx / dist;
            const uy = ry / dist;
            if (isTentacle) {
              const err = baseR * 1.32 - dist;
              this.fx[i] += ux * Math.max(-7.5, Math.min(7.5, err * 3.8));
              this.fy[i] += uy * Math.max(-7.5, Math.min(7.5, err * 3.8));
            } else if (isRim) {
              const err = baseR - dist;
              const kShell = ti === T_ARMOR ? 7.2 : 4.5;
              this.fx[i] += ux * Math.max(-8.5, Math.min(8.5, err * kShell));
              this.fy[i] += uy * Math.max(-8.5, Math.min(8.5, err * kShell));
            } else {
              const innerR = baseR * 0.62;
              if (dist > innerR) {
                const pull = Math.min(7.5, (dist - innerR) * 4.2);
                this.fx[i] -= ux * pull;
                this.fy[i] -= uy * pull;
              }
            }
          }
        }
      }

      // --- Retina-Inspired Pheromone Deposition (Foraging Trail pherA vs Alarm/Predator Trail pherB) ---
      if (this.bondCount[i] > 0 && ((this.tick + i) & 3) === 0) {
        const foodBoost = 0.08 + Math.min(0.32, env.n * 0.24);
        if (ti === T_VENOM || ti === T_FANG || ti === T_LEECH || bodyGoal === GOAL_PROTECT) {
          this.fields.depositPheromone(this.x[i], this.y[i], 0, 0.24 * (bodyGoal === GOAL_PROTECT ? 1.4 : 1.0));
        } else if (ti === T_PHOTO || ti === T_DIGEST || ti === T_PUMP || ti === T_SENSOR || bodyGoal === GOAL_REPLICATE) {
          this.fields.depositPheromone(this.x[i], this.y[i], foodBoost * (bodyGoal === GOAL_REPLICATE ? 1.45 : 0.9), 0);
        }
      }

      // --- Dedicated Local Sensor (with Retina 3-Cone Front/Left/Right Pheromone & Tissue Steering!) ---
      if (ti === T_SENSOR) {
        // ONLY Sensor reads local environmental gradients, pheromone cones & neighbor detections!
        const seekGain = bodyGoal === GOAL_REPLICATE ? 1.45 : (bodyGoal === GOAL_PROTECT ? 0.65 : 1.0);
        const evadeGain = bodyGoal === GOAL_PROTECT ? 1.65 : 1.0;

        // 3-cone forward/left/right sampling in pheromone & extracellular tissue fields (Retina sense() pattern)
        const hx = body ? body.axisX : (Math.hypot(this.vx[i], this.vy[i]) > 0.2 ? this.vx[i] / Math.hypot(this.vx[i], this.vy[i]) : 1);
        const hy = body ? body.axisY : (Math.hypot(this.vx[i], this.vy[i]) > 0.2 ? this.vy[i] / Math.hypot(this.vx[i], this.vy[i]) : 0);
        const coneDist = 5.4;
        const cAng = 0.62; // ~35.5 deg
        const cosA = Math.cos(cAng), sinA = Math.sin(cAng);
        const lx = hx * cosA - hy * sinA, ly = hx * sinA + hy * cosA;
        const rx = hx * cosA + hy * sinA, ry = -hx * sinA + hy * cosA;
        const pr = this._pProbe;
        const isHunter = body && body.morph === 2;

        const scoreCone = (dx, dy) => {
          this.fields.samplePheromone(this.x[i] + dx * coneDist, this.y[i] + dy * coneDist, pr);
          const trailAttr = (pr.pa * 0.65 + pr.tis * 0.85 + pr.n * 0.9) * seekGain;
          const alarmPen = isHunter ? (-pr.pb * 0.25 + pr.pa * 0.55) : (-pr.pb * 1.15 * evadeGain);
          return trailAttr + alarmPen - pr.t * 1.4 * evadeGain;
        };
        const sF = scoreCone(hx, hy);
        const sL = scoreCone(lx, ly);
        const sR = scoreCone(rx, ry);
        let pherX = 0, pherY = 0;
        if (sL > sF && sL >= sR) { pherX = lx; pherY = ly; }
        else if (sR > sF && sR > sL) { pherX = rx; pherY = ry; }
        else if (sF > 0.08) { pherX = hx * 0.7; pherY = hy * 0.7; }

        const sx = (env.glx * 2.2 + env.gnx * 2.2) * seekGain - env.gtx * 3.8 * evadeGain + this._senseX[i] * 0.85 * evadeGain + pherX * 1.35;
        const sy = (env.gly * 2.2 + env.gny * 2.2) * seekGain - env.gty * 3.8 * evadeGain + this._senseY[i] * 0.85 * evadeGain + pherY * 1.35;
        const mag = Math.hypot(sx, sy);
        if (mag > 0.015) {
          const inv = 1 / (mag + 0.12);
          this.sigX[i] = sx * inv;
          this.sigY[i] = sy * inv;
          this.sigA[i] = Math.tanh(mag * 2.5 + (env.l + env.n - env.t * 1.6) * 0.6);
        } else {
          this.sigX[i] *= 0.85;
          this.sigY[i] *= 0.85;
          this.sigA[i] = Math.tanh((env.l + env.n - env.t * 2.0 - 0.4) * 0.9);
        }
      } else if (ti === T_NEURON) {
        const nIn = this._inN[i];
        const avgA = nIn > 0 ? this._inA[i] / nIn : 0;
        const avgX = nIn > 0 ? this._inX[i] / nIn : 0;
        const avgY = nIn > 0 ? this._inY[i] / nIn : 0;

        const turn = this.gSynTurn[i] + this.expTurn[i] * 0.25;
        const cs = Math.cos(turn);
        const sn = Math.sin(turn);
        const rx = avgX * cs - avgY * sn;
        const ry = avgX * sn + avgY * cs;

        const gain = this.gSynGain[i];
        const memW = this.gSynMem[i];
        const bias = this.gSynBias[i];

        const eDelta = (this.energy[i] - this.lastEnergy[i]) * 2.5;
        const nextA = Math.tanh(gain * avgA + memW * this.mem[i] + eDelta * 0.6 + bias);
        this.sigX[i] = Math.max(-1, Math.min(1, this.sigX[i] * 0.66 + rx * Math.abs(gain) * 0.52));
        this.sigY[i] = Math.max(-1, Math.min(1, this.sigY[i] * 0.66 + ry * Math.abs(gain) * 0.52));
        this.sigA[i] = nextA;
        this.mem[i] = Math.max(-1, Math.min(1, this.mem[i] * 0.86 + nextA * 0.24));
        this.elig[i] = this.elig[i] * 0.85 + avgA * nextA * 0.35;

        // Fast Collective Online RL Policy Iteration (every 8 ticks, blending cell + whole-body reward & elite weight gossip!)
        if ((this.tick + i) % 8 === 0) {
          const cellReward = this.energy[i] - this.lastEnergy[i];
          const bodyReward = body ? body.bodyReward : 0;
          const reward = cellReward * 0.48 + bodyReward * 0.52;
          const lr = Math.min(0.55, this.gLearnRate[i] * (body && body.neuronCount >= 2 ? 1.35 : 1.15));
          if (Math.abs(reward) > 0.005) {
            const rClip = Math.max(-0.42, Math.min(0.42, reward));
            let nextTurn = this.gSynTurn[i] + lr * rClip * this.expTurn[i] * 4.8;
            if (nextTurn > Math.PI) nextTurn -= Math.PI * 2;
            else if (nextTurn < -Math.PI) nextTurn += Math.PI * 2;
            this.gSynTurn[i] = nextTurn;

            this.gSynGain[i] = Math.max(-2.8, Math.min(2.8, this.gSynGain[i] + lr * rClip * this.elig[i] * 2.6));
            this.gSynBias[i] = Math.max(-0.85, Math.min(0.85, this.gSynBias[i] + lr * rClip * nextA * 1.6));
            this.policyIters[i]++;
            this.totalPolicyIters++;

            if (reward < -0.010) {
              this.expTurn[i] = (Math.random() - 0.5) * 1.5;
            } else {
              this.expTurn[i] *= 0.78;
            }
          }
          // Horizontal synaptic gossip inside multi-neuron brains: younger neurons distill from the highest-iter ganglia
          if (body && body.bestNeuronIdx >= 0 && body.bestNeuronIdx !== i && reward > 0) {
            const elite = body.bestNeuronIdx;
            const alpha = 0.09;
            this.gSynGain[i] += (this.gSynGain[elite] - this.gSynGain[i]) * alpha;
            this.gSynMem[i] += (this.gSynMem[elite] - this.gSynMem[i]) * alpha;
            let dT = this.gSynTurn[elite] - this.gSynTurn[i];
            if (dT > Math.PI) dT -= Math.PI * 2;
            else if (dT < -Math.PI) dT += Math.PI * 2;
            this.gSynTurn[i] += dT * alpha;
          }
          this.lastEnergy[i] = this.energy[i];
        }
      } else {
        this.sigA[i] *= 0.8;
        this.sigX[i] *= 0.8;
        this.sigY[i] *= 0.8;
      }

      // --- Atomic Pump: Transmembrane Nutrient Enrichment + Exocytosis Toxin Expulsion ---
      if (ti === T_PUMP && this.energy[i] > 0.25 && (this.tick + i) % 3 === 0) {
        const bMag = Math.hypot(this._bodyDirX[i], this._bodyDirY[i]);
        if (bMag > 0.05) {
          const inX = this._bodyDirX[i] / bMag;
          const inY = this._bodyDirY[i] / bMag;
          const neuralBoost = this._inN[i] > 0 && this._inA[i] > 0.1 ? 1.55 : 1.0;
          this.fields.pumpTransport(this.x[i], this.y[i], inX, inY, 0.30 * neuralBoost * dt * 3);
          // Exocytosis (胞吐): expel internal toxin droplets outward across the membrane
          if ((env.t > 0.14 || bodyGoal === GOAL_PROTECT) && (this.tick + i) % 15 === 0) {
            this._exocytose(i, VES_TOXIN, -inX, -inY, 0.35 + env.t * 0.5);
          }
          // Surplus nutrient vesicle secretion to feed kin/daughters during replication
          if (this.energy[i] > 2.3 && bodyGoal === GOAL_REPLICATE && (this.tick + i) % 24 === 0) {
            if (this._exocytose(i, VES_NUTRIENT, -inX, -inY, 0.38)) {
              this.energy[i] -= 0.34;
            }
          }
        }
      }

      // --- Fast Neurogenesis, GOAL_PROTECT Membrane Repair & Encephalized Multi-Neuron Brain Growth ---
      if (ti === T_STEM && body && body.count >= 5 && this.energy[i] > 0.52) {
        if (!body.hasGenome && body.count >= 7 && body.neuronCount === 0 && this.energy[i] > 0.68 && (this.tick + i) % 24 === 0) {
          // Pioneering neurogenesis: accelerates transition from drifting protocell -> genome-locked intelligent life!
          this.type[i] = T_NEURON;
          this.hasGenome[i] = 1;
          this.flash[i] = 0.92;
          body.neuronCount++;
          body.hasGenome = 1;
          this.genomesAwakenedTotal++;
        } else if (bodyGoal === GOAL_PROTECT && body.armorCount < Math.ceil(body.count * 0.34) && (this.tick + i) % 18 === 0) {
          this.type[i] = T_ARMOR;
          this.flash[i] = 0.75;
          body.armorCount++;
        } else if (body.hasGenome && body.count >= 8 && body.neuronCount < Math.min(14, Math.floor(body.count / 5) + 1) && (this.tick + i) % 22 === 0) {
          // Grow multi-neuron brain/ganglia up to 14 neurons, expanding coordination & memory scale!
          this.type[i] = T_NEURON;
          this.flash[i] = 0.84;
          body.neuronCount++;
        }
      }

      // --- Atomic Venom Gland: Strictly tactile contact OR neural/protect command + Venom Exocytosis ---
      if (ti === T_VENOM && this.energy[i] > 0.32) {
        const neuralFire = this._inN[i] > 0 && this._inA[i] / this._inN[i] > 0.14;
        if (this._touchForeign[i] || neuralFire || (bodyGoal === GOAL_PROTECT && (this.tick + i) % 20 === 0)) {
          this.fields.secreteVenom(this.x[i], this.y[i], 0.68 * dt, this.lineage[i]);
          this.energy[i] -= 0.032 * dt;
          if ((this.tick + i) % 14 === 0) {
            const ox = body ? (this.x[i] - body.cx) : (Math.random() - 0.5);
            const oy = body ? (this.y[i] - body.cy) : (Math.random() - 0.5);
            this._exocytose(i, VES_VENOM, ox, oy, 0.55);
          }
        }
      }

      // --- Pinocytosis (胞饮/胞吞): Active engulfment of rich local nutrient pockets ---
      if ((ti === T_DIGEST || ti === T_PUMP || bodyGoal === GOAL_REPLICATE) && env.n > 0.24 && (this.tick + i) % 16 === 0) {
        const take = this.fields.consumeNutrient(env.idx, bodyGoal === GOAL_REPLICATE ? 0.24 : 0.16);
        if (take > 0.02) {
          const maxE = ti === T_PUMP ? 4.8 : 2.35;
          this.energy[i] = Math.min(maxE, this.energy[i] + take * 1.38);
          const gMag = Math.hypot(env.gnx, env.gny);
          const ux = gMag > 1e-4 ? env.gnx / gMag : (body ? (this.x[i] - body.cx) : 1);
          const uy = gMag > 1e-4 ? env.gny / gMag : (body ? (this.y[i] - body.cy) : 0);
          const uLen = Math.hypot(ux, uy) || 1;
          this._recordEndocytosis(this.x[i], this.y[i], ux / uLen, uy / uLen, 0);
        }
      }

      // --- Atomic Motor: STRICTLY BLIND! Only thrusts when driven by Sensor/Neuron signals! ---
      let brainDriven = 0;
      if (ti === T_MOTOR && this._inN[i] > 0) {
        const nx = this._inX[i] / this._inN[i];
        const ny = this._inY[i] / this._inN[i];
        const act = 0.52 + 0.85 * Math.abs(this._inA[i] / this._inN[i]);
        const mag = Math.hypot(nx, ny);
        if (mag > 0.03) {
          const thrust = 31.0 * act;
          this.fx[i] += (nx / (mag + 0.08)) * thrust;
          this.fy[i] += (ny / (mag + 0.08)) * thrust;
          brainDriven = 1;
        }
      }

      // --- Motile Gamete Flagellar Swimming (explores locally seeking a foreign gamete) ---
      if (this.isGamete[i] === 1) {
        this.expTurn[i] += (Math.random() - 0.5) * 0.24;
        this.fx[i] += Math.cos(this.expTurn[i]) * 20.0;
        this.fy[i] += Math.sin(this.expTurn[i]) * 20.0;
      }

      this.fx[i] += env.fx * 3.0 + (Math.random() - 0.5) * 1.8;
      this.fy[i] += env.fy * 3.0 + (Math.random() - 0.5) * 1.8;

      const wallMargin = 9.0;
      if (this.x[i] < wallMargin) this.fx[i] += (wallMargin - this.x[i]) * 4.5;
      else if (this.x[i] > W - wallMargin) this.fx[i] -= (this.x[i] - (W - wallMargin)) * 4.5;
      if (this.y[i] < wallMargin) this.fy[i] += (wallMargin - this.y[i]) * 4.5;
      else if (this.y[i] > H - wallMargin) this.fy[i] -= (this.y[i] - (H - wallMargin)) * 4.5;

      const invMass = 1 / this.getCellMass(i);
      const isLaunched = this.launchBoost[i] > 0;
      if (isLaunched) this.launchBoost[i]--;
      const effDrag = isLaunched ? 0.945 : drag;
      const effMaxSpd = isLaunched ? 15.0 : maxSpeed;
      // Anti-freeze force clamp & NaN guard
      let fxi = this.fx[i];
      let fyi = this.fy[i];
      if (!Number.isFinite(fxi)) fxi = 0;
      else if (fxi > 220) fxi = 220;
      else if (fxi < -220) fxi = -220;
      if (!Number.isFinite(fyi)) fyi = 0;
      else if (fyi > 220) fyi = 220;
      else if (fyi < -220) fyi = -220;

      let vx = (this.vx[i] + fxi * invMass * dt) * effDrag;
      let vy = (this.vy[i] + fyi * invMass * dt) * effDrag;
      if (!Number.isFinite(vx)) vx = 0;
      if (!Number.isFinite(vy)) vy = 0;
      const spd2 = vx * vx + vy * vy;
      if (spd2 > effMaxSpd * effMaxSpd) {
        const s = effMaxSpd / Math.sqrt(spd2);
        vx *= s;
        vy *= s;
      }

      this.prevX[i] = this.x[i];
      this.prevY[i] = this.y[i];
      let nx = this.x[i] + vx * dt;
      let ny = this.y[i] + vy * dt;
      if (!Number.isFinite(nx)) nx = W * 0.5;
      if (!Number.isFinite(ny)) ny = H * 0.5;
      if (nx < 2.2) { nx = 2.2; if (vx < 0) vx = -vx * 0.6; }
      else if (nx > W - 2.2) { nx = W - 2.2; if (vx > 0) vx = -vx * 0.6; }
      if (ny < 2.2) { ny = 2.2; if (vy < 0) vy = -vy * 0.6; }
      else if (ny > H - 2.2) { ny = H - 2.2; if (vy > 0) vy = -vy * 0.6; }
      this.vx[i] = vx;
      this.vy[i] = vy;
      this.x[i] = nx;
      this.y[i] = ny;

      // --- Oviparous Egg Incubation & Haploid Gamete Swim ---
      if (this.eggTimer[i] > 0) {
        // Armored yolk egg: 94% toxin/venom shield, ultra-low metabolism; incubates faster in bright warm light!
        const incRate = env.l > 0.42 && env.t < 0.35 ? 2 : 1;
        this.eggTimer[i] = this.eggTimer[i] > incRate ? this.eggTimer[i] - incRate : 0;
        this.energy[i] = Math.max(0.1, this.energy[i] - (0.008 + env.t * 0.025) * dt);
        this.age[i] += 1;
        continue;
      }

      if (this.isGamete[i] === 1) {
        // Motile haploid gamete: swims gently seeking a partner; cannot divide asexually!
        this.energy[i] -= (0.017 + env.t * 0.10) * dt;
        this.age[i] += 1;
        if (this.energy[i] <= 0 || this.age[i] > this.maxAge[i]) {
          this._killCell(i);
        }
        continue;
      }

      // --- Local Thermodynamics ---
      const shading = 1 / (1 + 0.34 * this.density[i]);
      const synergy = 1 + Math.min(0.68, this.heteroBonds[i] * 0.25);
      let photoGain = 0;
      let nutWant = 0.03 * env.n * dt;

      if (ti === T_PHOTO) {
        photoGain = env.l * 0.58 * shading * synergy * dt;
      } else if (ti === T_STEM) {
        // Stem cells have gentle baseline autotrophic trickle so lone seeds can start embryonic assembly
        photoGain = env.l * 0.24 * shading * dt;
        nutWant = 0.14 * env.n * dt;
      } else if (ti === T_DIGEST) {
        nutWant = 0.85 * env.n * dt;
      } else if (ti === T_PUMP) {
        photoGain = env.l * 0.18 * shading * synergy * dt;
        nutWant = 0.18 * env.n * dt;
      } else if (ti === T_SENSOR || ti === T_NEURON) {
        nutWant = 0.08 * env.n * dt;
      }
      const nutGain = this.fields.consumeNutrient(env.idx, nutWant) * 1.26;

      // Environmental Toxin Drain
      const exposure = 1 / (1 + 0.68 * this.bondCount[i]);
      const shieldFrac = ti === T_ARMOR ? 0.94 : Math.min(0.90, this.neighborShield[i] * 0.48);
      const stressDrain = env.t * 0.44 * exposure * (1 - shieldFrac) * dt;

      // Lineage-Immune Bio-Venom Melt
      let venomDrain = 0;
      if (env.v > 0.04) {
        const isOwnVenom = env.vLin === this.lineage[i] || ti === T_VENOM;
        if (!isOwnVenom) {
          const vResist = ti === T_ARMOR ? 0.42 : 0.12;
          venomDrain = env.v * 1.38 * (1 - vResist) * dt;
        }
      }

      let baseRate = 0.060;
      if (ti === T_STEM) baseRate = 0.044;
      else if (ti === T_PUMP) baseRate = 0.032;
      else if (ti === T_ARMOR) baseRate = 0.035;
      else if (ti === T_VENOM) baseRate = 0.042;
      else if (ti === T_NEURON || ti === T_SENSOR) baseRate = 0.036;
      else if (ti === T_MOTOR) baseRate = brainDriven ? 0.042 : 0.052;
      else if (ti === T_FANG) baseRate = 0.050;
      else if (ti === T_LEECH) baseRate = 0.046;
      else if (ti === T_DIGEST) baseRate = 0.054;
      else if (ti === T_SPORE) baseRate = 0.040;
      else if (ti === T_PHOTO) baseRate = 0.064;

      const vascularDiscount = (body && body.hasGenome && body.count >= 16) ? 0.68 : ((body && body.hasGenome && body.count >= 10) ? 0.78 : 1.0);
      const synDiscount = (1 - Math.min(0.32, this.heteroBonds[i] * 0.11)) * vascularDiscount;
      const speedCost = Math.sqrt(spd2) * (brainDriven ? 0.0012 : 0.0022);
      const crowdCost = (body && body.hasGenome ? 0.0022 : 0.0044) * this.density[i];
      const basal = (baseRate * synDiscount + speedCost + crowdCost) * metabScale * dt;

      const maxE = ti === T_PUMP ? 4.8 : 2.35;
      const nextE = this.energy[i] + photoGain + nutGain - stressDrain - venomDrain - basal;
      this.energy[i] = Number.isFinite(nextE) ? Math.min(maxE, nextE) : 0.2;
      this.age[i] += 1;

      // Division Thresholds: Stem & Spore are primary dividers; awakened neural bodies modulate division by Sole Dual Goal!
      let divThresh = 1.62;
      let canDivide = true;
      if (ti === T_STEM) {
        divThresh = this.umbilicalParent[i] >= 0 ? 1.24 : 1.12;
      } else if (ti === T_SPORE) {
        const mode = this.gReproMode[i];
        const neuralBoost = this._inN[i] > 0 && this._inA[i] > 0.2 ? 0.14 : 0;
        if (mode === REPRO_OVIPAROUS) {
          divThresh = 1.08 - neuralBoost;
          canDivide = true;
        } else if (mode === REPRO_SPORE || mode === REPRO_SEXUAL) {
          divThresh = 0.98 - neuralBoost;
          canDivide = true;
        } else {
          // REPRO_VIVIPAROUS needs a spare bond slot for visible umbilical assembly
          divThresh = 1.04 - neuralBoost;
          canDivide = this.bondCount[i] < Math.min(MAX_BONDS, this.gValence[i]);
        }
      } else if (ti === T_PUMP) {
        divThresh = 2.9;
      }

      if (bodyGoal === GOAL_REPLICATE) {
        divThresh = Math.max(0.82, divThresh - 0.16);
      } else if (bodyGoal === GOAL_PROTECT) {
        divThresh += 0.34;
      }

      if (this.energy[i] <= 0 || this.age[i] > this.maxAge[i]) {
        this._killCell(i);
      } else if (canDivide && this.energy[i] >= divThresh && this.aliveCount + toDivide.length < MAX_CELLS - 4) {
        toDivide.push(i);
      }
    }

    for (let k = 0; k < toDivide.length; k++) {
      const parent = toDivide[k];
      if (this.alive[parent]) {
        this._divideCell(parent);
      }
    }

    if (this.config.abiogenesis && this.aliveCount < 100 && (this.tick & 7) === 0) {
      this.spawnPrimordialCell(10 + Math.random() * (W - 20), 10 + Math.random() * (H - 20));
    }
  }

  findNearestCell(wx, wy, maxRadius = 12) {
    let best = -1;
    let bestD2 = maxRadius * maxRadius;
    for (let i = 0; i < MAX_CELLS; i++) {
      if (!this.alive[i]) continue;
      const dx = this.x[i] - wx;
      const dy = this.y[i] - wy;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = i;
      }
    }
    return best;
  }

  getConnectedComponent(startIdx) {
    if (startIdx < 0 || !this.alive[startIdx]) return [];
    const visited = new Set([startIdx]);
    const queue = [startIdx];
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      const base = cur * MAX_BONDS;
      for (let b = 0; b < MAX_BONDS; b++) {
        const peer = this.bondPeer[base + b];
        if (peer >= 0 && this.alive[peer] && !visited.has(peer)) {
          visited.add(peer);
          queue.push(peer);
        }
      }
    }
    return queue;
  }

  exportState() {
    const aliveIds = [];
    const oldToNew = new Int32Array(MAX_CELLS);
    oldToNew.fill(-1);

    for (let i = 0; i < MAX_CELLS; i++) {
      if (this.alive[i]) {
        oldToNew[i] = aliveIds.length;
        aliveIds.push(i);
      }
    }

    const n = aliveIds.length;
    const x = new Float32Array(n);
    const y = new Float32Array(n);
    const vx = new Float32Array(n);
    const vy = new Float32Array(n);
    const energy = new Float32Array(n);
    const age = new Float32Array(n);
    const maxAge = new Float32Array(n);
    const lineage = new Int32Array(n);
    const generation = new Int32Array(n);
    const slot = new Uint8Array(n);
    const type = new Uint8Array(n);

    const gType = new Uint8Array(n * SLOTS);
    const gAdhesion = new Float32Array(n * SLOTS);
    const gDiffProb = new Float32Array(n * SLOTS);

    const gValence = new Uint8Array(n);
    const gBondLen = new Float32Array(n);
    const gKinBias = new Float32Array(n);
    const gAsym = new Float32Array(n);
    const gBudSize = new Uint8Array(n);
    const gReproMode = new Uint8Array(n);
    const gBondKind = new Uint8Array(n);
    const gSense = new Float32Array(n);
    const gHueShift = new Float32Array(n);
    const eggTimer = new Uint16Array(n);
    const isGamete = new Uint8Array(n);
    const hasGenome = new Uint8Array(n);
    const gMorph = new Uint8Array(n);
    const gBodyCap = new Uint8Array(n);

    const gSynGain = new Float32Array(n);
    const gSynMem = new Float32Array(n);
    const gSynTurn = new Float32Array(n);
    const gSynBias = new Float32Array(n);
    const gLearnRate = new Float32Array(n);
    const mem = new Float32Array(n);
    const pi = new Int32Array(n);
    const umb = new Int32Array(n);
    const lch = new Int32Array(n);

    const bonds = [];
    const bondKinds = [];
    const bondCharges = [];

    for (let k = 0; k < n; k++) {
      const oi = aliveIds[k];
      x[k] = this.x[oi];
      y[k] = this.y[oi];
      vx[k] = this.vx[oi];
      vy[k] = this.vy[oi];
      energy[k] = this.energy[oi];
      age[k] = this.age[oi];
      maxAge[k] = this.maxAge[oi];
      lineage[k] = this.lineage[oi];
      generation[k] = this.generation[oi];
      slot[k] = this.slot[oi];
      type[k] = this.type[oi];

      for (let s = 0; s < SLOTS; s++) {
        const dst = k * SLOTS + s;
        const src = oi * SLOTS + s;
        gType[dst] = this.gType[src];
        gAdhesion[dst] = this.gAdhesion[src];
        gDiffProb[dst] = this.gDiffProb[src];
      }

      gValence[k] = this.gValence[oi];
      gBondLen[k] = this.gBondLen[oi];
      gKinBias[k] = this.gKinBias[oi];
      gAsym[k] = this.gAsym[oi];
      gBudSize[k] = this.gBudSize[oi];
      gReproMode[k] = this.gReproMode[oi];
      gBondKind[k] = this.gBondKind[oi];
      gSense[k] = this.gSense[oi];
      gHueShift[k] = this.gHueShift[oi];
      eggTimer[k] = this.eggTimer[oi];
      isGamete[k] = this.isGamete[oi];
      hasGenome[k] = this.hasGenome[oi];
      gMorph[k] = this.gMorph[oi];
      gBodyCap[k] = this.gBodyCap[oi];
      gSynGain[k] = this.gSynGain[oi];
      gSynMem[k] = this.gSynMem[oi];
      gSynTurn[k] = this.gSynTurn[oi];
      gSynBias[k] = this.gSynBias[oi];
      gLearnRate[k] = this.gLearnRate[oi];
      mem[k] = this.mem[oi];
      pi[k] = this.policyIters[oi];

      const up = this.umbilicalParent[oi];
      umb[k] = up >= 0 && this.alive[up] ? oldToNew[up] : -1;
      const lt = this.leechTarget[oi];
      lch[k] = lt >= 0 && this.alive[lt] ? oldToNew[lt] : -1;

      const base = oi * MAX_BONDS;
      for (let b = 0; b < MAX_BONDS; b++) {
        const peer = this.bondPeer[base + b];
        if (peer >= 0 && peer > oi && this.alive[peer]) {
          const np = oldToNew[peer];
          if (np >= 0) {
            bonds.push(k, np);
            bondKinds.push(this.bondKind[base + b]);
            bondCharges.push(this.bondCharge[base + b]);
          }
        }
      }
    }

    return {
      version: 8,
      worldW: this.worldW,
      worldH: this.worldH,
      config: { ...this.config },
      matrix: cloneMatrix(this.matrix),
      tick: this.tick,
      nextLineageId: this.nextLineageId,
      maxGeneration: this.maxGeneration,
      birthsTotal: this.birthsTotal,
      deathsTotal: this.deathsTotal,
      fertilizationsTotal: this.fertilizationsTotal,
      launchesTotal: this.launchesTotal,
      mutationsTotal: this.mutationsTotal,
      coopEventsTotal: this.coopEventsTotal,
      competeEventsTotal: this.competeEventsTotal,
      count: n,
      x, y, vx, vy, energy, age, maxAge, lineage, generation, slot, type,
      gType, gAdhesion, gDiffProb,
      gValence, gBondLen, gKinBias, gAsym, gBudSize, gReproMode, gBondKind, gSense, gHueShift,
      gSynGain, gSynMem, gSynTurn, gSynBias, gLearnRate, mem, pi, umb, lch, eggTimer, isGamete, hasGenome, gMorph, gBodyCap,
      bonds: new Int32Array(bonds),
      bondKinds: new Uint8Array(bondKinds),
      bondCharges: new Float32Array(bondCharges),
      fields: this.fields.exportState(),
    };
  }

  importState(snap) {
    if (!snap || snap.version !== 8 || typeof snap.count !== 'number') return false;
    const n = Math.min(MAX_CELLS, snap.count | 0);

    this.clear();
    this.config = { ...this.config, ...(snap.config || {}) };
    if (Array.isArray(snap.matrix) && snap.matrix.length === NUM_TYPES) {
      this.matrix = cloneMatrix(snap.matrix);
    }
    this.tick = snap.tick || 0;
    this.nextLineageId = snap.nextLineageId || 1;
    this.maxGeneration = snap.maxGeneration || 1;
    this.birthsTotal = snap.birthsTotal || 0;
    this.deathsTotal = snap.deathsTotal || 0;
    this.fertilizationsTotal = snap.fertilizationsTotal || 0;
    this.launchesTotal = snap.launchesTotal || 0;
    this.mutationsTotal = snap.mutationsTotal || 0;
    this.coopEventsTotal = snap.coopEventsTotal || 0;
    this.competeEventsTotal = snap.competeEventsTotal || 0;

    if (snap.fields) {
      this.fields.importState(snap.fields);
      let lSum = 0;
      for (let k = 0; k < 40; k++) lSum += this.fields.light[k];
      if (lSum < 0.01) this.fields.step(0.8, this.config);
    }

    const mapped = new Int32Array(n);
    for (let k = 0; k < n; k++) {
      const i = this._allocCell();
      if (i < 0) break;
      mapped[k] = i;

      this.x[i] = snap.x[k];
      this.y[i] = snap.y[k];
      this.prevX[i] = snap.x[k];
      this.prevY[i] = snap.y[k];
      this.vx[i] = snap.vx[k];
      this.vy[i] = snap.vy[k];
      this.energy[i] = snap.energy[k];
      this.lastEnergy[i] = snap.energy[k];
      this.age[i] = snap.age[k];
      this.maxAge[i] = snap.maxAge[k];
      this.lineage[i] = snap.lineage[k];
      this.generation[i] = snap.generation[k];
      this.slot[i] = snap.slot[k] % SLOTS;
      this.type[i] = snap.type[k] % NUM_TYPES;
      this.flash[i] = 0;
      this.sigA[i] = 0;
      this.sigX[i] = 0;
      this.sigY[i] = 0;
      this.mem[i] = snap.mem ? snap.mem[k] : 0;
      this.elig[i] = 0;
      this.expTurn[i] = (Math.random() - 0.5) * 0.5;
      this.policyIters[i] = snap.pi ? snap.pi[k] : 0;

      for (let s = 0; s < SLOTS; s++) {
        const dst = i * SLOTS + s;
        const src = k * SLOTS + s;
        this.gType[dst] = snap.gType[src] % NUM_TYPES;
        this.gAdhesion[dst] = snap.gAdhesion[src];
        this.gDiffProb[dst] = snap.gDiffProb[src];
      }

      this.pAdhesion[i] = this.gAdhesion[i * SLOTS + this.slot[i]];
      this.pDiffProb[i] = this.gDiffProb[i * SLOTS + this.slot[i]];
      this.gValence[i] = snap.gValence[k];
      this.gBondLen[i] = snap.gBondLen[k];
      this.gKinBias[i] = snap.gKinBias[k];
      this.gAsym[i] = snap.gAsym[k];
      this.gBudSize[i] = snap.gBudSize ? snap.gBudSize[k] : 2;
      this.gReproMode[i] = snap.gReproMode ? (snap.gReproMode[k] % 4) : 0;
      this.gBondKind[i] = snap.gBondKind ? (snap.gBondKind[k] % 4) : 0;
      this.gSense[i] = snap.gSense ? snap.gSense[k] : 0.5;
      this.gHueShift[i] = snap.gHueShift ? snap.gHueShift[k] : 0;
      this.eggTimer[i] = snap.eggTimer ? snap.eggTimer[k] : 0;
      this.isGamete[i] = snap.isGamete ? snap.isGamete[k] : 0;
      this.hasGenome[i] = snap.hasGenome ? snap.hasGenome[k] : (this.type[i] === T_NEURON ? 1 : 0);
      this.gMorph[i] = snap.gMorph ? (snap.gMorph[k] & 3) : 0;
      this.gBodyCap[i] = snap.gBodyCap ? snap.gBodyCap[k] : 8;
      this.gSynGain[i] = snap.gSynGain ? snap.gSynGain[k] : 1.0;
      this.gSynMem[i] = snap.gSynMem ? snap.gSynMem[k] : 0.4;
      this.gSynTurn[i] = snap.gSynTurn ? snap.gSynTurn[k] : 0;
      this.gSynBias[i] = snap.gSynBias ? snap.gSynBias[k] : 0;
      this.gLearnRate[i] = snap.gLearnRate ? snap.gLearnRate[k] : 0.16;
    }

    if (snap.umb) {
      for (let k = 0; k < n; k++) {
        const u = snap.umb[k];
        this.umbilicalParent[mapped[k]] = u >= 0 && u < n ? mapped[u] : -1;
      }
    }
    if (snap.lch) {
      for (let k = 0; k < n; k++) {
        const l = snap.lch[k];
        if (l >= 0 && l < n) {
          this.leechTarget[mapped[k]] = mapped[l];
          this.leechTargetUid[mapped[k]] = this.uid[mapped[l]];
        } else {
          this.leechTarget[mapped[k]] = -1;
          this.leechTargetUid[mapped[k]] = 0;
        }
      }
    }

    const bonds = snap.bonds;
    const bKinds = snap.bondKinds;
    const bCharges = snap.bondCharges;
    if (bonds && bonds.length >= 2) {
      let bi = 0;
      for (let b = 0; b < bonds.length - 1; b += 2, bi++) {
        const a = bonds[b];
        const c = bonds[b + 1];
        if (a >= 0 && a < n && c >= 0 && c < n) {
          const fk = bKinds && bi < bKinds.length ? bKinds[bi] : -1;
          if (this._addBond(mapped[a], mapped[c], fk) && bCharges && bi < bCharges.length) {
            const ch = bCharges[bi];
            this._setPeerBondCharge(mapped[a], mapped[c], ch);
            this._setPeerBondCharge(mapped[c], mapped[a], ch);
          }
        }
      }
    }
    return true;
  }

  getCellHue(i) {
    const baseHue = ATOM_TYPES[this.type[i]].hue;
    const h = baseHue + this.gHueShift[i] * 0.72;
    return ((h % 360) + 360) % 360;
  }

  getCellHueBucket(i) {
    return ((this.getCellHue(i) / 30) | 0) % 12;
  }

  getCellRGB(i, lightMode = false) {
    const ti = this.type[i];
    // Stem cells render as luminous Pearl-White (dark mode) / Cool Slate-Silver (light mode)
    if (ti === T_STEM) {
      return lightMode ? [100, 116, 139] : [238, 244, 255];
    }
    const hue = this.getCellHue(i);
    const bonded = this.bondCount[i] > 0;
    const neuralGlow = (ti === T_NEURON || ti === T_SENSOR) ? Math.abs(this.sigA[i]) * 0.14 : 0;
    const sat = lightMode ? (bonded ? 0.88 : 0.76) : (bonded ? 0.96 : 0.86);
    const lit = lightMode
      ? Math.max(0.35, (bonded ? 0.45 : 0.49) - neuralGlow * 0.4)
      : Math.min(0.78, (bonded ? 0.61 : 0.56) + neuralGlow);
    return hslToRgb(hue, sat, lit);
  }
}

function hslToRgb(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = h / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r1 = 0, g1 = 0, b1 = 0;
  if (hp < 1) { r1 = c; g1 = x; }
  else if (hp < 2) { r1 = x; g1 = c; }
  else if (hp < 3) { g1 = c; b1 = x; }
  else if (hp < 4) { g1 = x; b1 = c; }
  else if (hp < 5) { r1 = x; b1 = c; }
  else { r1 = c; b1 = x; }
  const m = l - c * 0.5;
  return [
    Math.round((r1 + m) * 255),
    Math.round((g1 + m) * 255),
    Math.round((b1 + m) * 255),
  ];
}
