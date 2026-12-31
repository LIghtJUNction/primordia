// Core Emergent Pixel Life Engine — 10 Atomic Cell Primitives
// Includes: Closed Armor Membranes, Switchable Cut/Relink Fang Jaws, Direct Bite-Latch Leech Siphons,
// Digestive Guts, Energy Vaults, Visible Umbilical Embryo Assembly, and Emergent Bioelectric Brains.
// Bounded real habitat dish — ZERO hardcoded organisms, ZERO teleported offspring.

import { EnvironmentFields } from './fields.js';
import { ATOM_TYPES, DEFAULT_CONFIG, DEFAULT_MATRIX, PRESETS, cloneMatrix } from './presets.js';

export const MAX_CELLS = 3600;
export const MAX_BONDS = 4;
export const SLOTS = 4;
export const NUM_TYPES = 10;

export const T_PHOTO = 0;
export const T_ARMOR = 1;
export const T_FANG = 2;
export const T_LEECH = 3;
export const T_DIGEST = 4;
export const T_VAULT = 5;
export const T_MOTOR = 6;
export const T_SENSOR = 7;
export const T_NEURON = 8;
export const T_SPORE = 9;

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

    // Spatial hash grid
    this.gridW = Math.ceil(this.worldW / R_MAX);
    this.gridH = Math.ceil(this.worldH / R_MAX);
    this.gridHead = new Int32Array(this.gridW * this.gridH);
    this.gridNext = new Int32Array(MAX_CELLS);

    // Flat Structure-of-Arrays (SoA) cell memory
    this.alive = new Uint8Array(MAX_CELLS);
    this.x = new Float32Array(MAX_CELLS);
    this.y = new Float32Array(MAX_CELLS);
    this.prevX = new Float32Array(MAX_CELLS);
    this.prevY = new Float32Array(MAX_CELLS);
    this.vx = new Float32Array(MAX_CELLS);
    this.vy = new Float32Array(MAX_CELLS);
    this.fx = new Float32Array(MAX_CELLS);
    this.fy = new Float32Array(MAX_CELLS);

    this.energy = new Float32Array(MAX_CELLS);
    this.age = new Float32Array(MAX_CELLS);
    this.maxAge = new Float32Array(MAX_CELLS);
    this.lineage = new Int32Array(MAX_CELLS);
    this.generation = new Int32Array(MAX_CELLS);
    this.slot = new Uint8Array(MAX_CELLS);
    this.density = new Float32Array(MAX_CELLS);
    this.neighborShield = new Float32Array(MAX_CELLS);
    this.heteroBonds = new Uint8Array(MAX_CELLS);

    // Visible umbilical embryo cord (child -> parent Spore index, -1 if none)
    this.umbilicalParent = new Int32Array(MAX_CELLS);
    // Active Leech bite-latch siphon target (Leech -> victim cell index, -1 if unlatched)
    this.leechTarget = new Int32Array(MAX_CELLS);
    // Switchable Fang jaw state: mode 0 = Cut/Sever, mode 1 = Clamp/Relink; fangClamp = clamped target (-1 if none)
    this.fangMode = new Uint8Array(MAX_CELLS);
    this.fangClamp = new Int32Array(MAX_CELLS);

    // Cached expressed phenotype
    this.type = new Uint8Array(MAX_CELLS);
    this.pAdhesion = new Float32Array(MAX_CELLS);
    this.pDiffProb = new Float32Array(MAX_CELLS);

    // 4-slot developmental genome per cell
    this.gType = new Uint8Array(MAX_CELLS * SLOTS);
    this.gAdhesion = new Float32Array(MAX_CELLS * SLOTS);
    this.gDiffProb = new Float32Array(MAX_CELLS * SLOTS);

    // Genome-wide structural, reproductive & pigment traits
    this.gValence = new Uint8Array(MAX_CELLS);
    this.gBondLen = new Float32Array(MAX_CELLS);
    this.gKinBias = new Float32Array(MAX_CELLS);
    this.gAsym = new Float32Array(MAX_CELLS);
    this.gBudSize = new Uint8Array(MAX_CELLS);
    this.gSense = new Float32Array(MAX_CELLS);
    this.gHueShift = new Float32Array(MAX_CELLS);

    // Evolvable Synaptic Weights (for emergent Neuron brains!)
    this.gSynGain = new Float32Array(MAX_CELLS);
    this.gSynMem = new Float32Array(MAX_CELLS);
    this.gSynTurn = new Float32Array(MAX_CELLS);
    this.gSynBias = new Float32Array(MAX_CELLS);

    // Live Bioelectric Neural State
    this.sigA = new Float32Array(MAX_CELLS);
    this.sigX = new Float32Array(MAX_CELLS);
    this.sigY = new Float32Array(MAX_CELLS);
    this.mem = new Float32Array(MAX_CELLS);

    // Per-tick synaptic & sensory scratch
    this._inA = new Float32Array(MAX_CELLS);
    this._inX = new Float32Array(MAX_CELLS);
    this._inY = new Float32Array(MAX_CELLS);
    this._inN = new Uint8Array(MAX_CELLS);
    this._senseX = new Float32Array(MAX_CELLS);
    this._senseY = new Float32Array(MAX_CELLS);

    // Symmetric physical bond graph
    this.bondPeer = new Int32Array(MAX_CELLS * MAX_BONDS);
    this.bondCount = new Uint8Array(MAX_CELLS);

    // Visual flash feedback
    this.flash = new Float32Array(MAX_CELLS);

    this.freeStack = new Int32Array(MAX_CELLS);
    this.freeTop = 0;

    this._env = { l: 0, n: 0, t: 0, fx: 0, fy: 0, glx: 0, gly: 0, gnx: 0, gny: 0, gtx: 0, gty: 0, idx: 0 };

    this.aliveCount = 0;
    this.bondTotal = 0;
    this.tick = 0;
    this.nextLineageId = 1;
    this.maxGeneration = 1;
    this.birthsTotal = 0;
    this.deathsTotal = 0;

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
    this.bondPeer.fill(-1);
    this.bondCount.fill(0);
    this.umbilicalParent.fill(-1);
    this.leechTarget.fill(-1);
    this.fangMode.fill(0);
    this.fangClamp.fill(-1);
    this.flash.fill(0);
    this.sigA.fill(0);
    this.sigX.fill(0);
    this.sigY.fill(0);
    this.mem.fill(0);
    for (let i = 0; i < MAX_CELLS; i++) {
      this.freeStack[i] = MAX_CELLS - 1 - i;
    }
    this.freeTop = MAX_CELLS;
    this.aliveCount = 0;
    this.bondTotal = 0;
    this.tick = 0;
    this.nextLineageId = 1;
    this.maxGeneration = 1;
    this.birthsTotal = 0;
    this.deathsTotal = 0;
  }

  seedRandomSoup(count = 540) {
    const pad = 10;
    for (let k = 0; k < count; k++) {
      this.spawnPrimordialCell(
        pad + Math.random() * (this.worldW - pad * 2),
        pad + Math.random() * (this.worldH - pad * 2)
      );
    }
  }

  spawnPrimordialCell(wx, wy, forcedType = -1) {
    const i = this._allocCell();
    if (i < 0) return -1;

    this.x[i] = Math.max(3, Math.min(this.worldW - 3, wx));
    this.y[i] = Math.max(3, Math.min(this.worldH - 3, wy));
    this.prevX[i] = this.x[i];
    this.prevY[i] = this.y[i];
    this.vx[i] = (Math.random() - 0.5) * 1.4;
    this.vy[i] = (Math.random() - 0.5) * 1.4;
    this.energy[i] = 0.78 + Math.random() * 0.44;
    this.age[i] = 0;
    this.maxAge[i] = 2800 + Math.random() * 1800;
    this.lineage[i] = this.nextLineageId++;
    this.generation[i] = 1;
    this.slot[i] = 0;
    this.umbilicalParent[i] = -1;
    this.leechTarget[i] = -1;
    this.fangMode[i] = 0;
    this.fangClamp[i] = -1;
    this.flash[i] = 0.35;
    this.sigA[i] = 0;
    this.sigX[i] = 0;
    this.sigY[i] = 0;
    this.mem[i] = 0;

    // Distinct 4-slot developmental genome across all 10 atomic primitives
    const used = new Set();
    for (let s = 0; s < SLOTS; s++) {
      const idx = i * SLOTS + s;
      let t;
      if (s === 0 && forcedType >= 0) {
        t = forcedType;
      } else if (s === 0 && Math.random() < 0.28) {
        t = Math.random() < 0.58 ? T_PHOTO : (Math.random() < 0.5 ? T_DIGEST : T_VAULT);
      } else {
        for (let tries = 0; tries < 5; tries++) {
          t = (Math.random() * NUM_TYPES) | 0;
          if (!used.has(t)) break;
        }
      }
      used.add(t);
      this.gType[idx] = t;
      this.gAdhesion[idx] = 0.36 + Math.random() * 0.64;
      this.gDiffProb[idx] = 0.38 + Math.random() * 0.52;
    }

    this.gValence[i] = 2 + ((Math.random() * 3) | 0);
    this.gBondLen[i] = 2.25 + Math.random() * 0.75;
    this.gKinBias[i] = 0.30 + Math.random() * 0.65;
    this.gAsym[i] = (Math.random() - 0.5) * 0.65;
    this.gBudSize[i] = 2 + ((Math.random() * 2) | 0);
    this.gSense[i] = Math.random();
    this.gHueShift[i] = (Math.random() - 0.5) * 40;

    this.gSynGain[i] = (Math.random() - 0.25) * 2.6;
    this.gSynMem[i] = (Math.random() - 0.4) * 1.6;
    this.gSynTurn[i] = (Math.random() - 0.5) * Math.PI * 1.2;
    this.gSynBias[i] = (Math.random() - 0.5) * 0.7;

    this._syncPhenotype(i);
    return i;
  }

  cloneCluster(cellIndices, targetX, targetY) {
    if (!cellIndices || cellIndices.length === 0) return [];
    const refIdx = cellIndices[0];
    const rx = this.x[refIdx];
    const ry = this.y[refIdx];
    const W = this.worldW;
    const H = this.worldH;

    let sumDx = 0;
    let sumDy = 0;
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
      this.age[ni] = 0;
      this.maxAge[ni] = 2800 + Math.random() * 1800;
      this.lineage[ni] = newLineage;
      this.generation[ni] = this.generation[oi];
      this.slot[ni] = this.slot[oi];
      this.umbilicalParent[ni] = -1;
      this.leechTarget[ni] = -1;
      this.fangMode[ni] = 0;
      this.fangClamp[ni] = -1;
      this.flash[ni] = 0.7;
      this.sigA[ni] = this.sigA[oi];
      this.sigX[ni] = this.sigX[oi];
      this.sigY[ni] = this.sigY[oi];
      this.mem[ni] = this.mem[oi];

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
      this.gSense[ni] = this.gSense[oi];
      this.gHueShift[ni] = this.gHueShift[oi];
      this.gSynGain[ni] = this.gSynGain[oi];
      this.gSynMem[ni] = this.gSynMem[oi];
      this.gSynTurn[ni] = this.gSynTurn[oi];
      this.gSynBias[ni] = this.gSynBias[oi];
      this._syncPhenotype(ni);

      map.set(oi, ni);
      spawned.push(ni);
    }

    for (const [oi, ni] of map.entries()) {
      const base = oi * MAX_BONDS;
      for (let b = 0; b < MAX_BONDS; b++) {
        const peer = this.bondPeer[base + b];
        if (peer >= 0 && peer > oi && map.has(peer)) {
          this._addBond(ni, map.get(peer));
        }
      }
    }
    return spawned;
  }

  _allocCell() {
    if (this.freeTop <= 0) return -1;
    const i = this.freeStack[--this.freeTop];
    this.alive[i] = 1;
    this.bondCount[i] = 0;
    this.umbilicalParent[i] = -1;
    this.leechTarget[i] = -1;
    this.fangMode[i] = 0;
    this.fangClamp[i] = -1;
    const base = i * MAX_BONDS;
    this.bondPeer[base] = -1;
    this.bondPeer[base + 1] = -1;
    this.bondPeer[base + 2] = -1;
    this.bondPeer[base + 3] = -1;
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
    this.fangClamp[i] = -1;

    const residual = 0.38 + Math.max(0, this.energy[i]) * 0.76;
    this.fields.addNutrient(this.x[i], this.y[i], residual);

    this.alive[i] = 0;
    this.aliveCount--;
    this.deathsTotal++;
    this.freeStack[this.freeTop++] = i;
  }

  _syncPhenotype(i) {
    const idx = i * SLOTS + this.slot[i];
    const nextT = this.gType[idx];
    if (this.type[i] !== nextT) {
      if (this.type[i] === T_LEECH) this.leechTarget[i] = -1;
      if (this.type[i] === T_FANG) this.fangClamp[i] = -1;
    }
    this.type[i] = nextT;
    this.pAdhesion[i] = this.gAdhesion[idx];
    this.pDiffProb[i] = this.gDiffProb[idx];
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

  _addBond(a, b) {
    if (a === b) return false;
    if (this.bondCount[a] >= this.gValence[a] || this.bondCount[b] >= this.gValence[b]) return false;
    if (this.bondCount[a] >= MAX_BONDS || this.bondCount[b] >= MAX_BONDS) return false;
    if (this._areBonded(a, b)) return false;

    const baseA = a * MAX_BONDS;
    const baseB = b * MAX_BONDS;
    let slotA = -1;
    let slotB = -1;
    for (let k = 0; k < MAX_BONDS; k++) {
      if (slotA < 0 && this.bondPeer[baseA + k] < 0) slotA = k;
      if (slotB < 0 && this.bondPeer[baseB + k] < 0) slotB = k;
    }
    if (slotA < 0 || slotB < 0) return false;
    this.bondPeer[baseA + slotA] = b;
    this.bondPeer[baseB + slotB] = a;
    this.bondCount[a]++;
    this.bondCount[b]++;
    this.bondTotal++;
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
        this.bondCount[owner]--;
        return true;
      }
    }
    return false;
  }

  // Visible Pixel-by-Pixel Physical Assembly (ZERO teleportation!)
  _divideCell(parent) {
    const child = this._allocCell();
    if (child < 0) return -1;

    const W = this.worldW;
    const H = this.worldH;
    const pType = this.type[parent];

    let outX = 0;
    let outY = 0;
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
      const give = Math.min(0.92, this.energy[parent] * 0.55);
      this.energy[parent] -= give * 0.94;
      this.energy[child] = give;
    } else {
      const halfE = this.energy[parent] * 0.48;
      this.energy[parent] = halfE;
      this.energy[child] = halfE;
    }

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

    // Copy & mutate 4-slot genome
    const mut = this.config.mutationRate;
    const mutStd = mut * 0.42;
    for (let s = 0; s < SLOTS; s++) {
      const pIdx = parent * SLOTS + s;
      const cIdx = child * SLOTS + s;
      let t = this.gType[pIdx];
      if (Math.random() < mut * 0.32) {
        t = (Math.random() * NUM_TYPES) | 0;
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

    let sense = this.gSense[parent];
    if (Math.random() < mut * 0.5) sense = Math.max(0, Math.min(1, sense + (Math.random() - 0.5) * 0.26));
    this.gSense[child] = sense;

    let hueS = this.gHueShift[parent];
    if (Math.random() < mut * 0.7) hueS = Math.max(-22, Math.min(22, hueS + (Math.random() - 0.5) * 9));
    this.gHueShift[child] = hueS;

    let sg = this.gSynGain[parent];
    let sm = this.gSynMem[parent];
    let st = this.gSynTurn[parent];
    let sb = this.gSynBias[parent];
    if (Math.random() < mut * 0.65) sg = Math.max(-2.6, Math.min(2.6, sg + (Math.random() - 0.5) * 0.7));
    if (Math.random() < mut * 0.65) sm = Math.max(-1.4, Math.min(1.4, sm + (Math.random() - 0.5) * 0.5));
    if (Math.random() < mut * 0.65) {
      st += (Math.random() - 0.5) * 0.9;
      if (st > Math.PI) st -= Math.PI * 2;
      else if (st < -Math.PI) st += Math.PI * 2;
    }
    if (Math.random() < mut * 0.65) sb = Math.max(-0.85, Math.min(0.85, sb + (Math.random() - 0.5) * 0.35));
    this.gSynGain[child] = sg;
    this.gSynMem[child] = sm;
    this.gSynTurn[child] = st;
    this.gSynBias[child] = sb;

    if (pType === T_SPORE) {
      this.slot[child] = 0;
      this._syncPhenotype(child);
      if (this._addBond(parent, child)) {
        this.umbilicalParent[child] = parent;
      }
    } else {
      const pSlot = this.slot[parent];
      const diffChance = this.pDiffProb[parent];
      this.slot[child] = Math.random() < diffChance ? (pSlot + 1) % SLOTS : pSlot;
      this._syncPhenotype(child);

      let bondAffinity = 0.5 * (this.pAdhesion[parent] + this.pAdhesion[child]);
      const ct = this.type[child];
      if (ct === T_ARMOR || ct === T_NEURON || ct === T_VAULT || ct === T_DIGEST || ct === T_LEECH) {
        bondAffinity = Math.min(0.98, bondAffinity + 0.14);
      }
      if (this.umbilicalParent[parent] >= 0 || (bondAffinity > 0.28 && Math.random() < Math.min(0.96, bondAffinity * 1.18))) {
        this._addBond(parent, child);
      }
    }

    this.birthsTotal++;
    return child;
  }

  step(dt = 0.05) {
    this.tick++;
    const W = this.worldW;
    const H = this.worldH;
    const gw = this.gridW;
    const gh = this.gridH;

    // 1. Step bounded environment PDE fields
    this.fields.step(dt, this.config);

    // 2. Rebuild spatial hash & reset per-tick accumulators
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
      if (this.flash[i] > 0) this.flash[i] = Math.max(0, this.flash[i] - dt * 1.9);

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

    // 3. Pairwise repulsion, 10x10 forces, Leech biting, Switchable Fang Cut/Relink, Digest & Sensor vision
    const M = this.matrix;
    const forceScale = this.config.forceScale * 14.5;
    const rMax2 = R_MAX * R_MAX;
    const rBond2 = R_BOND_FORM * R_BOND_FORM;
    const rBite2 = R_BITE * R_BITE;
    const rCore = R_CORE;
    const invMidRange = 1 / ((R_MAX - rCore) * 0.5);
    const midDist = (R_MAX + rCore) * 0.5;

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
          const thrustGain = ti === T_MOTOR ? 1.38 : (isFang || isLeech) ? 1.20 : 0.84;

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

                    // Sensor vision: detects Fangs/Leeches (danger) & energy-rich prey (opportunity)
                    if (isSensor && linI !== this.lineage[j]) {
                      const weight = 1 - d / R_MAX;
                      if (tj === T_FANG || tj === T_LEECH) {
                        this._senseX[i] -= ux * weight * 1.65;
                        this._senseY[i] -= uy * weight * 1.65;
                      } else if (tj === T_PHOTO || tj === T_VAULT || tj === T_SPORE) {
                        this._senseX[i] += ux * weight * 0.72;
                        this._senseY[i] += uy * weight * 0.72;
                      }
                    }

                    // Steric core repulsion
                    if (d < rCore) {
                      const rep = ((rCore - d) / rCore) * 42.0;
                      this.fx[i] -= ux * rep;
                      this.fy[i] -= uy * rep;
                    } else {
                      const kernel = 1 - Math.abs(d - midDist) * invMidRange;
                      if (kernel > 0) {
                        const affinity = rowM[tj] + asymI * 0.18;
                        const mag = affinity * kernel * forceScale * thrustGain;
                        this.fx[i] += ux * mag;
                        this.fy[i] += uy * mag;
                      }
                    }

                    // Spontaneous adhesion / membrane sealing / jaw & neural wiring
                    if (i < j && d2 < rBond2) {
                      if (this.bondCount[i] < this.gValence[i] && this.bondCount[j] < this.gValence[j]) {
                        const sameLin = linI === this.lineage[j];
                        const kinFactor = sameLin
                          ? 1.0
                          : 0.28 + 0.72 * (1 - this.gKinBias[i]) * (1 - this.gKinBias[j]);
                        let structBonus = 0;
                        if (ti === T_ARMOR && tj === T_ARMOR) structBonus = 0.30;
                        else if ((isFang && (tj === T_DIGEST || tj === T_LEECH)) || (tj === T_FANG && (isDigest || isLeech))) {
                          structBonus = 0.24;
                        } else if ((ti === T_NEURON || tj === T_NEURON) && (ti === T_SENSOR || tj === T_SENSOR || ti === T_MOTOR || tj === T_MOTOR || ti === T_FANG || tj === T_FANG || ti === tj)) {
                          structBonus = 0.20;
                        }
                        const adh = (0.5 * (this.pAdhesion[i] + this.pAdhesion[j]) + structBonus) * kinFactor;
                        if (adh > 0.35 && Math.random() < adh * 0.26) {
                          this._addBond(i, j);
                        }
                      }
                    }

                    // --- Atomic Leech Bite-Latch Siphon ---
                    // Directly bites onto any unbonded non-kin organism & latches to drain its energy!
                    if (isLeech && this.leechTarget[i] < 0 && d2 < rBite2 && linI !== this.lineage[j] && !this._areBonded(i, j)) {
                      this.leechTarget[i] = j;
                      this.flash[i] = Math.max(this.flash[i], 0.55);
                      this.flash[j] = Math.max(this.flash[j], 0.55);
                    }

                    // --- Atomic Switchable Fang (Mode 0 = Cut/Sever | Mode 1 = Clamp/Relink) ---
                    if (isFang && d2 < rBite2) {
                      if (this.fangMode[i] === 1) {
                        // CLAMP / RE-LINK MODE:
                        // 1) Reconnect detached kin limbs immediately!
                        if (linI === this.lineage[j] && !this._areBonded(i, j)) {
                          if (this._addBond(i, j)) {
                            this.flash[i] = 0.7;
                            this.flash[j] = 0.7;
                          }
                        } else if (linI !== this.lineage[j] && this.fangClamp[i] < 0 && !this._areBonded(i, j)) {
                          // 2) Clamp onto non-kin prey to hold it still for Leech/Digest!
                          this.fangClamp[i] = j;
                          this.flash[i] = 0.65;
                          this.flash[j] = 0.55;
                        }
                      } else if (linI !== this.lineage[j] && !this._areBonded(i, j)) {
                        // CUT / SEVER MODE:
                        // Pierces 68% of Armor, tears nutrients loose, cuts enemy bonds AND cuts Leech parasites off!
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
                        // Sever Leech parasite latch if j is a parasite biting someone!
                        if (tj === T_LEECH && this.leechTarget[j] >= 0) {
                          this.leechTarget[j] = -1;
                          this.flash[i] = 0.85;
                        }
                        // Cut one of victim's physical bonds (dismemberment!)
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

                    // --- Atomic Digest Contact Absorption (soft non-kin) ---
                    if (isDigest && d2 < rBite2 && linI !== this.lineage[j] && !this._areBonded(i, j)) {
                      const def = tj === T_ARMOR ? 0.94 : Math.min(0.84, this.neighborShield[j] * 0.44);
                      const dmg = 1.45 * dt * (1 - def);
                      const eaten = Math.min(this.energy[j], dmg);
                      if (eaten > 0) {
                        this.energy[j] -= eaten;
                        this.energy[i] = Math.min(2.4, this.energy[i] + eaten * 0.90);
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

    // 4. Bonded Springs, Umbilical Assembly, Heterotypic Synergy, Armor Buffering & Neural Conduction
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

        const dx = this.x[j] - this.x[i];
        const dy = this.y[j] - this.y[i];
        const d = Math.sqrt(dx * dx + dy * dy) + 1e-6;
        const rest = 0.5 * (this.gBondLen[i] + this.gBondLen[j]);

        if (d > rest * 2.65) {
          this._removeBond(i, j);
          continue;
        }

        // Visible umbilical embryo release once embryo has assembled >= gBudSize internal bonds!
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
        const fSpring = (d - rest) * kSpring;
        const rvx = this.vx[j] - this.vx[i];
        const rvy = this.vy[j] - this.vy[i];
        const fx = ux * fSpring + rvx * kDamp;
        const fy = uy * fSpring + rvy * kDamp;

        this.fx[i] += fx;
        this.fy[i] += fy;
        this.fx[j] -= fx;
        this.fy[j] -= fy;

        const tj = this.type[j];

        if (tj === T_ARMOR) this.neighborShield[i] += 1.0;
        if (ti === T_ARMOR) this.neighborShield[j] += 1.0;
        if (ti !== tj) {
          this.heteroBonds[i]++;
          this.heteroBonds[j]++;
        }

        // Heterotypic energy sharing + Vault pumping + Leech inflow distribution
        const hasVault = ti === T_VAULT || tj === T_VAULT;
        const heteroBoost = ti !== tj ? 1.48 : 0.82;
        const rate = baseShare * (hasVault ? 2.2 : 1.0) * heteroBoost;
        const fillI = ti === T_VAULT ? this.energy[i] * 0.42 : this.energy[i];
        const fillJ = tj === T_VAULT ? this.energy[j] * 0.42 : this.energy[j];
        let dE = (fillI - fillJ) * rate;

        if (jIsEmbryoOfI && this.energy[i] > 0.55) dE += 0.28 * dt;
        else if (iIsEmbryoOfJ && this.energy[j] > 0.55) dE -= 0.28 * dt;
        else if (tj === T_SPORE && this.energy[i] > 0.82) dE += 0.12 * dt;
        else if (ti === T_SPORE && this.energy[j] > 0.82) dE -= 0.12 * dt;

        this.energy[i] -= dE;
        this.energy[j] += dE;

        // Bioelectric neural conduction
        if (ti === T_SENSOR || ti === T_NEURON) {
          this._inA[j] += this.sigA[i];
          this._inX[j] += this.sigX[i];
          this._inY[j] += this.sigY[i];
          this._inN[j]++;
        }
        if (tj === T_SENSOR || tj === T_NEURON) {
          this._inA[i] += this.sigA[j];
          this._inX[i] += this.sigX[j];
          this._inY[i] += this.sigY[j];
          this._inN[i]++;
        }
      }
    }

    // 4b. Active Leech Siphon Tethers & Fang Mechanical Clamps (direct bite-latch mechanics!)
    for (let i = 0; i < MAX_CELLS; i++) {
      if (!this.alive[i]) continue;

      // Active Leech Siphon Drain
      if (this.type[i] === T_LEECH && this.leechTarget[i] >= 0) {
        const tgt = this.leechTarget[i];
        if (!this.alive[tgt] || this.lineage[tgt] === this.lineage[i]) {
          this.leechTarget[i] = -1;
        } else {
          const dx = this.x[tgt] - this.x[i];
          const dy = this.y[tgt] - this.y[i];
          const d = Math.sqrt(dx * dx + dy * dy) + 1e-6;
          // Detach if ripped away or commanded by negative neural pulse
          const neuralRelease = this._inN[i] > 0 && this._inA[i] / this._inN[i] < -0.58;
          if (d > 7.6 || neuralRelease) {
            this.leechTarget[i] = -1;
          } else {
            // Elastic bite tether — Leech physically rides/drags its host!
            const ux = dx / d;
            const uy = dy / d;
            const fLatch = (d - 2.2) * 30.0;
            const fx = ux * fLatch + (this.vx[tgt] - this.vx[i]) * 2.8;
            const fy = uy * fLatch + (this.vy[tgt] - this.vy[i]) * 2.8;
            this.fx[i] += fx;
            this.fy[i] += fy;
            this.fx[tgt] -= fx * 0.7;
            this.fy[tgt] -= fy * 0.7;

            // Direct energy siphon straight out of victim's internal pool!
            const def = this.type[tgt] === T_ARMOR
              ? 0.62
              : Math.min(0.45, this.neighborShield[tgt] * 0.22);
            const drain = Math.min(this.energy[tgt], 2.45 * dt * (1 - def));
            if (drain > 0) {
              this.energy[tgt] -= drain;
              this.energy[i] = Math.min(2.4, this.energy[i] + drain * 0.92);
              if ((this.tick + i) % 8 === 0) {
                this.flash[i] = Math.max(this.flash[i], 0.38);
                this.flash[tgt] = Math.max(this.flash[tgt], 0.42);
              }
            }
          }
        }
      }

      // Active Switchable Fang Clamp & Neural Mode Switching
      if (this.type[i] === T_FANG) {
        if (this._inN[i] > 0) {
          const avgA = this._inA[i] / this._inN[i];
          if (avgA > 0.12) this.fangMode[i] = 1;       // Neural excitation -> CLAMP / RE-LINK mode!
          else if (avgA < -0.12) this.fangMode[i] = 0; // Neural inhibition -> CUT / RELEASE mode!
          // Emergency neural self-cut: drop a weak/trapped bond if strongly inhibited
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
        } else if ((this.tick + i) % 24 === 0) {
          // Pre-neural reflex: alternate Clamp (to grab prey/repair) vs Cut (to tear/release)
          this.fangMode[i] = this.energy[i] < 0.78 ? 1 : 0;
        }

        if (this.fangClamp[i] >= 0) {
          const tgt = this.fangClamp[i];
          if (this.fangMode[i] === 0 || !this.alive[tgt]) {
            this.fangClamp[i] = -1; // Released / cut!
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

    // 5. Atomic Metabolism, Emergent Brains, Motor Control, Morphogenesis & Division
    const env = this._env;
    const metabScale = this.config.metabolicCost;
    const drag = Math.exp(-dt * 4.2);
    const maxSpeed = 18.5;
    const toDivide = [];

    for (let i = 0; i < MAX_CELLS; i++) {
      if (!this.alive[i]) continue;

      const ti = this.type[i];
      this.fields.sampleAndGrad(this.x[i], this.y[i], env);

      if (ti === T_SENSOR) {
        const sx = env.glx * 2.2 + env.gnx * 2.0 - env.gtx * 3.8 + this._senseX[i] * 0.75;
        const sy = env.gly * 2.2 + env.gny * 2.0 - env.gty * 3.8 + this._senseY[i] * 0.75;
        const mag = Math.hypot(sx, sy);
        if (mag > 0.015) {
          const inv = 1 / (mag + 0.12);
          this.sigX[i] = sx * inv;
          this.sigY[i] = sy * inv;
          this.sigA[i] = Math.tanh(mag * 2.4 + (env.l + env.n - env.t * 1.5) * 0.6);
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

        const turn = this.gSynTurn[i];
        const cs = Math.cos(turn);
        const sn = Math.sin(turn);
        const rx = avgX * cs - avgY * sn;
        const ry = avgX * sn + avgY * cs;

        const gain = this.gSynGain[i];
        const memW = this.gSynMem[i];
        const bias = this.gSynBias[i];

        const nextA = Math.tanh(gain * avgA + memW * this.mem[i] + bias);
        this.sigX[i] = Math.max(-1, Math.min(1, this.sigX[i] * 0.68 + rx * Math.abs(gain) * 0.48));
        this.sigY[i] = Math.max(-1, Math.min(1, this.sigY[i] * 0.68 + ry * Math.abs(gain) * 0.48));
        this.sigA[i] = nextA;
        this.mem[i] = Math.max(-1, Math.min(1, this.mem[i] * 0.86 + nextA * 0.24));

        if (Math.abs(nextA) > 0.55 && (this.tick + i) % 10 === 0) {
          this.flash[i] = Math.max(this.flash[i], 0.32);
        }
      } else {
        this.sigA[i] *= 0.8;
        this.sigX[i] *= 0.8;
        this.sigY[i] *= 0.8;
      }

      let brainDriven = 0;
      if (ti === T_MOTOR) {
        if (this._inN[i] > 0) {
          const nx = this._inX[i] / this._inN[i];
          const ny = this._inY[i] / this._inN[i];
          const act = 0.48 + 0.75 * Math.abs(this._inA[i] / this._inN[i]);
          const mag = Math.hypot(nx, ny);
          if (mag > 0.04) {
            const thrust = 27.5 * act;
            this.fx[i] += (nx / (mag + 0.08)) * thrust;
            this.fy[i] += (ny / (mag + 0.08)) * thrust;
            brainDriven = 1;
          }
        } else {
          const gx = env.glx * 0.9 + env.gnx * 0.8 - env.gtx * 2.2;
          const gy = env.gly * 0.9 + env.gny * 0.8 - env.gty * 2.2;
          const gMag = Math.hypot(gx, gy);
          if (gMag > 1e-4) {
            this.fx[i] += (gx / (gMag + 0.04)) * 12.5;
            this.fy[i] += (gy / (gMag + 0.04)) * 12.5;
          }
        }
      }

      this.fx[i] += env.fx * 3.0 + (Math.random() - 0.5) * 1.8;
      this.fy[i] += env.fy * 3.0 + (Math.random() - 0.5) * 1.8;

      // Soft bounded habitat wall cushion
      const wallMargin = 9.0;
      if (this.x[i] < wallMargin) this.fx[i] += (wallMargin - this.x[i]) * 4.5;
      else if (this.x[i] > W - wallMargin) this.fx[i] -= (this.x[i] - (W - wallMargin)) * 4.5;
      if (this.y[i] < wallMargin) this.fy[i] += (wallMargin - this.y[i]) * 4.5;
      else if (this.y[i] > H - wallMargin) this.fy[i] -= (this.y[i] - (H - wallMargin)) * 4.5;

      let vx = (this.vx[i] + this.fx[i] * dt) * drag;
      let vy = (this.vy[i] + this.fy[i] * dt) * drag;
      const spd2 = vx * vx + vy * vy;
      if (spd2 > maxSpeed * maxSpeed) {
        const s = maxSpeed / Math.sqrt(spd2);
        vx *= s;
        vy *= s;
      }

      this.prevX[i] = this.x[i];
      this.prevY[i] = this.y[i];
      let nx = this.x[i] + vx * dt;
      let ny = this.y[i] + vy * dt;
      if (nx < 2.2) { nx = 2.2; if (vx < 0) vx = -vx * 0.6; }
      else if (nx > W - 2.2) { nx = W - 2.2; if (vx > 0) vx = -vx * 0.6; }
      if (ny < 2.2) { ny = 2.2; if (vy < 0) vy = -vy * 0.6; }
      else if (ny > H - 2.2) { ny = H - 2.2; if (vy > 0) vy = -vy * 0.6; }
      this.vx[i] = vx;
      this.vy[i] = vy;
      this.x[i] = nx;
      this.y[i] = ny;

      // Epigenetic 4-slot morphogenesis
      if ((this.tick + i) % 12 === 0 && this.gSense[i] > 0.38 && this.bondCount[i] > 0 && this.umbilicalParent[i] < 0) {
        let targetSlot = this.slot[i];
        const isInterior = this.bondCount[i] >= 3 || this.density[i] > 2.35;
        const isExposedStress = this.bondCount[i] <= 2 && env.t > 0.14;
        const isGradientFront = this.bondCount[i] <= 2 && (env.l > 0.58 || env.n > 0.45);

        if (isInterior) targetSlot = 0;
        else if (isExposedStress) targetSlot = 1;
        else if (isGradientFront) targetSlot = 2;
        else if (this.energy[i] > 0.72) targetSlot = 3;

        if (targetSlot !== this.slot[i]) {
          this.slot[i] = targetSlot;
          this._syncPhenotype(i);
        }
      }

      // Heterotypic division-of-labor thermodynamics
      const shading = 1 / (1 + 0.34 * this.density[i]);
      const synergy = 1 + Math.min(0.65, this.heteroBonds[i] * 0.24);
      let photoGain = 0;
      let nutWant = 0.03 * env.n * dt;

      if (ti === T_PHOTO) {
        photoGain = env.l * 0.56 * shading * synergy * dt;
      } else if (ti === T_DIGEST) {
        nutWant = 0.68 * env.n * dt;
      } else if (ti === T_VAULT) {
        photoGain = env.l * 0.22 * shading * synergy * dt;
        nutWant = 0.16 * env.n * dt;
      } else if (ti === T_SENSOR || ti === T_NEURON) {
        nutWant = 0.08 * env.n * dt;
      }
      const nutGain = this.fields.consumeNutrient(env.idx, nutWant) * 1.24;

      const exposure = 1 / (1 + 0.68 * this.bondCount[i]);
      const shieldFrac = ti === T_ARMOR
        ? 0.94
        : Math.min(0.90, this.neighborShield[i] * 0.48);
      const stressDrain = env.t * 0.44 * exposure * (1 - shieldFrac) * dt;

      let baseRate = 0.064;
      if (ti === T_VAULT) baseRate = 0.032;
      else if (ti === T_ARMOR) baseRate = 0.036;
      else if (ti === T_NEURON || ti === T_SENSOR) baseRate = 0.038;
      else if (ti === T_MOTOR) baseRate = brainDriven ? 0.046 : 0.056;
      else if (ti === T_FANG) baseRate = 0.052;
      else if (ti === T_LEECH) baseRate = 0.048;
      else if (ti === T_DIGEST) baseRate = 0.058;
      else if (ti === T_SPORE) baseRate = 0.042;
      else if (ti === T_PHOTO) baseRate = 0.066;

      const synDiscount = 1 - Math.min(0.32, this.heteroBonds[i] * 0.11);
      const speedCost = Math.sqrt(spd2) * (brainDriven ? 0.0012 : 0.0022);
      const crowdCost = 0.0045 * this.density[i];
      const basal = (baseRate * synDiscount + speedCost + crowdCost) * metabScale * dt;

      const maxE = ti === T_VAULT ? 4.8 : 2.35;
      this.energy[i] = Math.min(maxE, this.energy[i] + photoGain + nutGain - stressDrain - basal);
      this.age[i] += 1;

      let divThresh = 1.32;
      let canDivide = true;
      if (ti === T_SPORE) {
        const neuralBoost = this._inN[i] > 0 && this._inA[i] > 0.2 ? 0.14 : 0;
        divThresh = 1.08 - neuralBoost;
        canDivide = this.bondCount[i] < Math.min(MAX_BONDS, this.gValence[i]);
      } else if (ti === T_VAULT) {
        divThresh = 2.65;
      } else if (this.umbilicalParent[i] >= 0) {
        divThresh = 0.96;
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

    const gType = new Uint8Array(n * SLOTS);
    const gAdhesion = new Float32Array(n * SLOTS);
    const gDiffProb = new Float32Array(n * SLOTS);

    const gValence = new Uint8Array(n);
    const gBondLen = new Float32Array(n);
    const gKinBias = new Float32Array(n);
    const gAsym = new Float32Array(n);
    const gBudSize = new Uint8Array(n);
    const gSense = new Float32Array(n);
    const gHueShift = new Float32Array(n);

    const gSynGain = new Float32Array(n);
    const gSynMem = new Float32Array(n);
    const gSynTurn = new Float32Array(n);
    const gSynBias = new Float32Array(n);
    const mem = new Float32Array(n);
    const umb = new Int32Array(n);
    const lch = new Int32Array(n);

    const bonds = [];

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
      gSense[k] = this.gSense[oi];
      gHueShift[k] = this.gHueShift[oi];
      gSynGain[k] = this.gSynGain[oi];
      gSynMem[k] = this.gSynMem[oi];
      gSynTurn[k] = this.gSynTurn[oi];
      gSynBias[k] = this.gSynBias[oi];
      mem[k] = this.mem[oi];

      const up = this.umbilicalParent[oi];
      umb[k] = up >= 0 && this.alive[up] ? oldToNew[up] : -1;
      const lt = this.leechTarget[oi];
      lch[k] = lt >= 0 && this.alive[lt] ? oldToNew[lt] : -1;

      const base = oi * MAX_BONDS;
      for (let b = 0; b < MAX_BONDS; b++) {
        const peer = this.bondPeer[base + b];
        if (peer >= 0 && peer > oi && this.alive[peer]) {
          const np = oldToNew[peer];
          if (np >= 0) bonds.push(k, np);
        }
      }
    }

    return {
      version: 5,
      worldW: this.worldW,
      worldH: this.worldH,
      config: { ...this.config },
      matrix: cloneMatrix(this.matrix),
      tick: this.tick,
      nextLineageId: this.nextLineageId,
      maxGeneration: this.maxGeneration,
      birthsTotal: this.birthsTotal,
      deathsTotal: this.deathsTotal,
      count: n,
      x, y, vx, vy, energy, age, maxAge, lineage, generation, slot,
      gType, gAdhesion, gDiffProb,
      gValence, gBondLen, gKinBias, gAsym, gBudSize, gSense, gHueShift,
      gSynGain, gSynMem, gSynTurn, gSynBias, mem, umb, lch,
      bonds: new Int32Array(bonds),
      fields: this.fields.exportState(),
    };
  }

  importState(snap) {
    if (!snap || snap.version !== 5 || typeof snap.count !== 'number') return false;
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
      this.age[i] = snap.age[k];
      this.maxAge[i] = snap.maxAge[k];
      this.lineage[i] = snap.lineage[k];
      this.generation[i] = snap.generation[k];
      this.slot[i] = snap.slot[k] % SLOTS;
      this.flash[i] = 0;
      this.sigA[i] = 0;
      this.sigX[i] = 0;
      this.sigY[i] = 0;
      this.mem[i] = snap.mem ? snap.mem[k] : 0;

      for (let s = 0; s < SLOTS; s++) {
        const dst = i * SLOTS + s;
        const src = k * SLOTS + s;
        this.gType[dst] = snap.gType[src] % NUM_TYPES;
        this.gAdhesion[dst] = snap.gAdhesion[src];
        this.gDiffProb[dst] = snap.gDiffProb[src];
      }

      this.gValence[i] = snap.gValence[k];
      this.gBondLen[i] = snap.gBondLen[k];
      this.gKinBias[i] = snap.gKinBias[k];
      this.gAsym[i] = snap.gAsym[k];
      this.gBudSize[i] = snap.gBudSize ? snap.gBudSize[k] : 2;
      this.gSense[i] = snap.gSense ? snap.gSense[k] : 0.5;
      this.gHueShift[i] = snap.gHueShift ? snap.gHueShift[k] : 0;
      this.gSynGain[i] = snap.gSynGain ? snap.gSynGain[k] : 1.0;
      this.gSynMem[i] = snap.gSynMem ? snap.gSynMem[k] : 0.4;
      this.gSynTurn[i] = snap.gSynTurn ? snap.gSynTurn[k] : 0;
      this.gSynBias[i] = snap.gSynBias ? snap.gSynBias[k] : 0;
      this._syncPhenotype(i);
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
        this.leechTarget[mapped[k]] = l >= 0 && l < n ? mapped[l] : -1;
      }
    }

    const bonds = snap.bonds;
    if (bonds && bonds.length >= 2) {
      for (let b = 0; b < bonds.length - 1; b += 2) {
        const a = bonds[b];
        const c = bonds[b + 1];
        if (a >= 0 && a < n && c >= 0 && c < n) {
          this._addBond(mapped[a], mapped[c]);
        }
      }
    }
    return true;
  }

  getCellHue(i) {
    const baseHue = ATOM_TYPES[this.type[i]].hue;
    const h = baseHue + this.gHueShift[i] * 0.85;
    return ((h % 360) + 360) % 360;
  }

  getCellHueBucket(i) {
    return ((this.getCellHue(i) / 30) | 0) % 12;
  }

  getCellRGB(i, lightMode = false) {
    const hue = this.getCellHue(i);
    const bonded = this.bondCount[i] > 0;
    const ti = this.type[i];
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
