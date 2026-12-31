// Core Emergent Pixel Life Engine
// Strictly individual cells obeying local physics, thermodynamics, adhesion & mutation.
// NO hardcoded organisms, NO hardcoded body plans, NO Creature class.

import { EnvironmentFields } from './fields.js';
import { DEFAULT_CONFIG, DEFAULT_MATRIX, PRESETS, cloneMatrix } from './presets.js';

export const MAX_CELLS = 3600;
export const MAX_BONDS = 4;
export const SLOTS = 3;

const R_MAX = 10.5;        // Max social interaction distance
const R_CORE = 2.15;       // Hard-core pixel spacing
const R_BOND_FORM = 3.15;  // Max distance to spontaneously form an adhesion bond
const R_PRED = 2.75;       // Contact predation distance

export class PixelLifeEngine {
  constructor(config = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.worldW = this.config.worldW;
    this.worldH = this.config.worldH;
    this.matrix = cloneMatrix(DEFAULT_MATRIX);
    this.fields = new EnvironmentFields(this.worldW, this.worldH);

    // Spatial hash grid (bucket size ~ R_MAX)
    this.gridW = Math.ceil(this.worldW / R_MAX);
    this.gridH = Math.ceil(this.worldH / R_MAX);
    this.gridHead = new Int32Array(this.gridW * this.gridH);
    this.gridNext = new Int32Array(MAX_CELLS);

    // Flat Structure-of-Arrays (SoA) cell memory — zero GC per frame
    this.alive = new Uint8Array(MAX_CELLS);
    this.x = new Float32Array(MAX_CELLS);
    this.y = new Float32Array(MAX_CELLS);
    this.vx = new Float32Array(MAX_CELLS);
    this.vy = new Float32Array(MAX_CELLS);
    this.fx = new Float32Array(MAX_CELLS);
    this.fy = new Float32Array(MAX_CELLS);

    this.energy = new Float32Array(MAX_CELLS);
    this.age = new Float32Array(MAX_CELLS);
    this.maxAge = new Float32Array(MAX_CELLS);
    this.lineage = new Int32Array(MAX_CELLS);
    this.generation = new Int32Array(MAX_CELLS);
    this.slot = new Uint8Array(MAX_CELLS); // Active developmental expression slot (0..2)
    this.density = new Float32Array(MAX_CELLS); // Local crowding for light shading
    this.neighborShield = new Float32Array(MAX_CELLS); // Protective buffering from bonded shield cells

    // Cached active expressed phenotype (recomputed from genome[slot] on birth)
    this.pPhoto = new Float32Array(MAX_CELLS);
    this.pMotile = new Float32Array(MAX_CELLS);
    this.pShield = new Float32Array(MAX_CELLS);
    this.pConsume = new Float32Array(MAX_CELLS);
    this.pAdhesion = new Float32Array(MAX_CELLS);
    this.pDiffProb = new Float32Array(MAX_CELLS);

    // 3-slot developmental genome per cell (length = MAX_CELLS * SLOTS)
    this.gPhoto = new Float32Array(MAX_CELLS * SLOTS);
    this.gMotile = new Float32Array(MAX_CELLS * SLOTS);
    this.gShield = new Float32Array(MAX_CELLS * SLOTS);
    this.gConsume = new Float32Array(MAX_CELLS * SLOTS);
    this.gAdhesion = new Float32Array(MAX_CELLS * SLOTS);
    this.gDiffProb = new Float32Array(MAX_CELLS * SLOTS);

    // Genome-wide structural & behavioral traits
    this.gValence = new Uint8Array(MAX_CELLS);    // 1..4 max physical bonds
    this.gBondLen = new Float32Array(MAX_CELLS);  // 2.2..3.3 preferred bond spacing
    this.gKinBias = new Float32Array(MAX_CELLS);  // 0..1 kin vs symbiosis preference
    this.gAsym = new Float32Array(MAX_CELLS);     // -0.5..0.5 evolvable force bias
    this.gBudThresh = new Float32Array(MAX_CELLS); // 1.4..5.5 local crowding/bond threshold triggering self-replicating propagule release!
    this.gSense = new Float32Array(MAX_CELLS);     // 0..1 epigenetic boundary-vs-core morphogenesis sensitivity (enables spontaneous membranes!)
    this.gHueShift = new Float32Array(MAX_CELLS);  // -42..+42 deg heritable lineage pigment gene for rich evolutionary color diversity

    // Symmetric bond adjacency list (up to MAX_BONDS per cell)
    this.bondPeer = new Int32Array(MAX_CELLS * MAX_BONDS);
    this.bondCount = new Uint8Array(MAX_CELLS);

    // Visual pulse feedback (energy transfer / predation flash)
    this.flash = new Float32Array(MAX_CELLS);

    // Subtle motion wake history (previous position for crisp organic trails)
    this.prevX = new Float32Array(MAX_CELLS);
    this.prevY = new Float32Array(MAX_CELLS);

    // Free-list stack for O(1) cell allocation
    this.freeStack = new Int32Array(MAX_CELLS);
    this.freeTop = 0;

    // Reusable sample object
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

  // Start a brand-new world with the given initial environment regime
  loadPreset(presetId) {
    const p = PRESETS[presetId] || PRESETS.vents;
    this._applyPresetParams(p);
    this.clear();
    this.fields.reset(p.fieldPattern);
    this.seedRandomSoup(p.seedCount);
  }

  // Switch external environmental regime while preserving ALL living cells, bonds & evolution progress!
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
    this.flash.fill(0);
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

  // Seed purely random undifferentiated primordial cells (zero prebuilt creatures)
  seedRandomSoup(count = 460) {
    for (let k = 0; k < count; k++) {
      const wx = Math.random() * this.worldW;
      const wy = Math.random() * this.worldH;
      this.spawnPrimordialCell(wx, wy);
    }
  }

  spawnPrimordialCell(wx, wy) {
    const i = this._allocCell();
    if (i < 0) return -1;

    this.x[i] = ((wx % this.worldW) + this.worldW) % this.worldW;
    this.y[i] = ((wy % this.worldH) + this.worldH) % this.worldH;
    this.prevX[i] = this.x[i];
    this.prevY[i] = this.y[i];
    this.vx[i] = (Math.random() - 0.5) * 1.2;
    this.vy[i] = (Math.random() - 0.5) * 1.2;
    this.energy[i] = 0.68 + Math.random() * 0.42;
    this.age[i] = 0;
    this.maxAge[i] = 2800 + Math.random() * 1600;
    this.lineage[i] = this.nextLineageId++;
    this.generation[i] = 1;
    this.slot[i] = 0;
    this.flash[i] = 0.35;

    // Random 3-slot developmental genome on the metabolic simplex
    // Slightly favor sharper random weights (Dirichlet-like via power) so initial soup has varied hues
    for (let s = 0; s < SLOTS; s++) {
      const idx = i * SLOTS + s;
      // Pick random specialization weights
      let w0 = Math.pow(Math.random(), 1.6);
      let w1 = Math.pow(Math.random(), 1.8);
      let w2 = Math.pow(Math.random(), 1.8);
      let w3 = Math.pow(Math.random(), 2.0);
      // Slight gentle boost to slot 0 photo in primordial soup so life gets an initial foothold
      if (s === 0 && Math.random() < 0.45) w0 += 0.6;
      const sum = w0 + w1 + w2 + w3 + 1e-6;
      this.gPhoto[idx] = w0 / sum;
      this.gMotile[idx] = w1 / sum;
      this.gShield[idx] = w2 / sum;
      this.gConsume[idx] = w3 / sum;
      this.gAdhesion[idx] = Math.random();
      this.gDiffProb[idx] = Math.random() * 0.65;
    }

    this.gValence[i] = 2 + ((Math.random() * 3) | 0);
    this.gBondLen[i] = 2.25 + Math.random() * 0.85;
    this.gKinBias[i] = 0.30 + Math.random() * 0.65;
    this.gAsym[i] = (Math.random() - 0.5) * 0.7;
    this.gBudThresh[i] = 1.6 + Math.random() * 3.4;
    this.gSense[i] = Math.random();
    this.gHueShift[i] = (Math.random() - 0.5) * 84;

    this._syncPhenotype(i);
    return i;
  }

  // Clone an entire connected component (emergent assembly) to a new location (sandbox tool)
  cloneCluster(cellIndices, targetX, targetY) {
    if (!cellIndices || cellIndices.length === 0) return [];
    // Compute centroid using first cell as reference (toroidal-safe)
    const refIdx = cellIndices[0];
    const rx = this.x[refIdx];
    const ry = this.y[refIdx];
    const W = this.worldW;
    const H = this.worldH;
    const halfW = W * 0.5;
    const halfH = H * 0.5;

    let sumDx = 0;
    let sumDy = 0;
    const offsets = [];
    for (let k = 0; k < cellIndices.length; k++) {
      const ci = cellIndices[k];
      if (!this.alive[ci]) continue;
      let dx = this.x[ci] - rx;
      let dy = this.y[ci] - ry;
      if (dx > halfW) dx -= W;
      else if (dx < -halfW) dx += W;
      if (dy > halfH) dy -= H;
      else if (dy < -halfH) dy += H;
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
      this.x[ni] = ((targetX + (item.dx - cx)) % W + W) % W;
      this.y[ni] = ((targetY + (item.dy - cy)) % H + H) % H;
      this.prevX[ni] = this.x[ni];
      this.prevY[ni] = this.y[ni];
      this.vx[ni] = this.vx[oi] * 0.5;
      this.vy[ni] = this.vy[oi] * 0.5;
      this.energy[ni] = Math.max(0.75, this.energy[oi]);
      this.age[ni] = 0;
      this.maxAge[ni] = 2800 + Math.random() * 1600;
      this.lineage[ni] = newLineage;
      this.generation[ni] = this.generation[oi];
      this.slot[ni] = this.slot[oi];
      this.flash[ni] = 0.7;

      for (let s = 0; s < SLOTS; s++) {
        const dst = ni * SLOTS + s;
        const src = oi * SLOTS + s;
        this.gPhoto[dst] = this.gPhoto[src];
        this.gMotile[dst] = this.gMotile[src];
        this.gShield[dst] = this.gShield[src];
        this.gConsume[dst] = this.gConsume[src];
        this.gAdhesion[dst] = this.gAdhesion[src];
        this.gDiffProb[dst] = this.gDiffProb[src];
      }
      this.gValence[ni] = this.gValence[oi];
      this.gBondLen[ni] = this.gBondLen[oi];
      this.gKinBias[ni] = this.gKinBias[oi];
      this.gAsym[ni] = this.gAsym[oi];
      this.gBudThresh[ni] = this.gBudThresh[oi];
      this.gSense[ni] = this.gSense[oi];
      this.gHueShift[ni] = this.gHueShift[oi];
      this._syncPhenotype(ni);

      map.set(oi, ni);
      spawned.push(ni);
    }

    // Recreate internal bonds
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
    // Release all bonds symmetrically
    const base = i * MAX_BONDS;
    for (let b = 0; b < MAX_BONDS; b++) {
      const peer = this.bondPeer[base + b];
      if (peer >= 0) {
        this._removeBondOneSide(peer, i);
        this.bondPeer[base + b] = -1;
        this.bondTotal--;
      }
    }
    this.bondCount[i] = 0;

    // Recycle organic matter back into the nutrient field
    const residual = 0.36 + Math.max(0, this.energy[i]) * 0.72;
    this.fields.addNutrient(this.x[i], this.y[i], residual);

    this.alive[i] = 0;
    this.aliveCount--;
    this.deathsTotal++;
    this.freeStack[this.freeTop++] = i;
  }

  _syncPhenotype(i) {
    const idx = i * SLOTS + this.slot[i];
    this.pPhoto[i] = this.gPhoto[idx];
    this.pMotile[i] = this.gMotile[idx];
    this.pShield[i] = this.gShield[idx];
    this.pConsume[i] = this.gConsume[idx];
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

  _divideCell(parent) {
    const child = this._allocCell();
    if (child < 0) return -1;

    const W = this.worldW;
    const H = this.worldH;
    const angle = Math.random() * Math.PI * 2;
    const dist = this.gBondLen[parent] * 0.88;

    this.x[child] = ((this.x[parent] + Math.cos(angle) * dist) % W + W) % W;
    this.y[child] = ((this.y[parent] + Math.sin(angle) * dist) % H + H) % H;
    this.prevX[child] = this.x[parent];
    this.prevY[child] = this.y[parent];
    this.vx[child] = this.vx[parent];
    this.vy[child] = this.vy[parent];

    // Energy split with mild thermodynamic reproduction cost
    const halfE = this.energy[parent] * 0.47;
    this.energy[parent] = halfE;
    this.energy[child] = halfE;

    this.age[child] = 0;
    this.maxAge[child] = 2800 + Math.random() * 1600;
    this.lineage[child] = this.lineage[parent];
    const nextGen = this.generation[parent] + 1;
    this.generation[child] = nextGen;
    if (nextGen > this.maxGeneration) this.maxGeneration = nextGen;
    this.flash[child] = 0.55;
    this.flash[parent] = Math.max(this.flash[parent], 0.3);

    // Mutate genome
    const mut = this.config.mutationRate;
    const mutStd = mut * 0.42;
    for (let s = 0; s < SLOTS; s++) {
      const pIdx = parent * SLOTS + s;
      const cIdx = child * SLOTS + s;
      let w0 = this.gPhoto[pIdx];
      let w1 = this.gMotile[pIdx];
      let w2 = this.gShield[pIdx];
      let w3 = this.gConsume[pIdx];

      if (Math.random() < mut * 1.4) {
        w0 = Math.max(0.01, w0 + (Math.random() - 0.5) * mutStd);
        w1 = Math.max(0.01, w1 + (Math.random() - 0.5) * mutStd);
        w2 = Math.max(0.01, w2 + (Math.random() - 0.5) * mutStd);
        w3 = Math.max(0.01, w3 + (Math.random() - 0.5) * mutStd);
        const sum = w0 + w1 + w2 + w3;
        w0 /= sum;
        w1 /= sum;
        w2 /= sum;
        w3 /= sum;
      }
      this.gPhoto[cIdx] = w0;
      this.gMotile[cIdx] = w1;
      this.gShield[cIdx] = w2;
      this.gConsume[cIdx] = w3;

      let adh = this.gAdhesion[pIdx];
      let dp = this.gDiffProb[pIdx];
      if (Math.random() < mut) adh = Math.max(0, Math.min(1, adh + (Math.random() - 0.5) * mutStd));
      if (Math.random() < mut) dp = Math.max(0, Math.min(0.95, dp + (Math.random() - 0.5) * mutStd));
      this.gAdhesion[cIdx] = adh;
      this.gDiffProb[cIdx] = dp;
    }

    let val = this.gValence[parent];
    if (Math.random() < mut * 0.25) {
      val = Math.max(1, Math.min(MAX_BONDS, val + (Math.random() < 0.5 ? -1 : 1)));
    }
    this.gValence[child] = val;

    let bl = this.gBondLen[parent];
    if (Math.random() < mut * 0.5) bl = Math.max(2.15, Math.min(3.35, bl + (Math.random() - 0.5) * 0.35));
    this.gBondLen[child] = bl;

    let kb = this.gKinBias[parent];
    if (Math.random() < mut * 0.5) kb = Math.max(0, Math.min(1, kb + (Math.random() - 0.5) * 0.25));
    this.gKinBias[child] = kb;

    let asym = this.gAsym[parent];
    if (Math.random() < mut * 0.6) asym = Math.max(-0.6, Math.min(0.6, asym + (Math.random() - 0.5) * 0.28));
    this.gAsym[child] = asym;

    let budT = this.gBudThresh[parent];
    if (Math.random() < mut * 0.6) budT = Math.max(1.2, Math.min(6.0, budT + (Math.random() - 0.5) * 0.9));
    this.gBudThresh[child] = budT;

    let sense = this.gSense[parent];
    if (Math.random() < mut * 0.6) sense = Math.max(0, Math.min(1, sense + (Math.random() - 0.5) * 0.28));
    this.gSense[child] = sense;

    let hueS = this.gHueShift[parent];
    if (Math.random() < mut * 0.85) hueS = Math.max(-48, Math.min(48, hueS + (Math.random() - 0.5) * 16));
    this.gHueShift[child] = hueS;

    // --- Emergent Self-Replication vs Body Growth ---
    // If parent is inside a mature/crowded cluster exceeding its evolved gBudThresh,
    // release daughter as a self-replicating propagule (spore/bud) carrying the FULL
    // developmental genome away from the parent body to grow an identical daughter organism!
    const maturity = this.density[parent] + this.bondCount[parent] * 0.65;
    const isPropagule = maturity >= budT && this.bondCount[parent] >= 2;

    if (isPropagule) {
      // Launch propagule gently outward so the new organism establishes its own territory
      const launchAngle = Math.random() * Math.PI * 2;
      this.x[child] = ((this.x[parent] + Math.cos(launchAngle) * (dist + 1.8)) % W + W) % W;
      this.y[child] = ((this.y[parent] + Math.sin(launchAngle) * (dist + 1.8)) % H + H) % H;
      this.prevX[child] = this.x[parent];
      this.prevY[child] = this.y[parent];
      this.vx[child] = this.vx[parent] + Math.cos(launchAngle) * 5.2;
      this.vy[child] = this.vy[parent] + Math.sin(launchAngle) * 5.2;
      // Propagule resets developmental program to Slot 0 (germline -> full body regrowth!)
      this.slot[child] = 0;
      this._syncPhenotype(child);
      this.flash[child] = 0.85;
    } else {
      // Developmental growth: daughter may differentiate into next gene slot and bond to parent
      const pSlot = this.slot[parent];
      const diffChance = this.pDiffProb[parent];
      this.slot[child] = Math.random() < diffChance ? (pSlot + 1) % SLOTS : pSlot;
      this._syncPhenotype(child);

      const bondAffinity = 0.5 * (this.pAdhesion[parent] + this.pAdhesion[child]);
      if (bondAffinity > 0.30 && Math.random() < Math.min(0.96, bondAffinity * 1.18)) {
        this._addBond(parent, child);
      }
    }

    this.birthsTotal++;
    return child;
  }

  // Main physics + metabolism + evolution step
  step(dt = 0.05) {
    this.tick++;
    const W = this.worldW;
    const H = this.worldH;
    const halfW = W * 0.5;
    const halfH = H * 0.5;
    const gw = this.gridW;
    const gh = this.gridH;

    // 1. Step environment PDE fields
    this.fields.step(dt, this.config);

    // 2. Rebuild spatial hash
    this.gridHead.fill(-1);
    const invCell = 1 / R_MAX;
    for (let i = 0; i < MAX_CELLS; i++) {
      if (!this.alive[i]) continue;
      this.fx[i] = 0;
      this.fy[i] = 0;
      this.density[i] = 0;
      this.neighborShield[i] = 0;
      if (this.flash[i] > 0) this.flash[i] = Math.max(0, this.flash[i] - dt * 1.8);

      let gx = (this.x[i] * invCell) | 0;
      let gy = (this.y[i] * invCell) | 0;
      if (gx >= gw) gx = gw - 1;
      if (gy >= gh) gy = gh - 1;
      const b = gy * gw + gx;
      this.gridNext[i] = this.gridHead[b];
      this.gridHead[b] = i;
    }

    // 3. Pairwise short-range repulsion, asymmetric active forces, spontaneous bonding, predation
    const M = this.matrix;
    const m00 = M[0][0], m01 = M[0][1], m02 = M[0][2], m03 = M[0][3];
    const m10 = M[1][0], m11 = M[1][1], m12 = M[1][2], m13 = M[1][3];
    const m20 = M[2][0], m21 = M[2][1], m22 = M[2][2], m23 = M[2][3];
    const m30 = M[3][0], m31 = M[3][1], m32 = M[3][2], m33 = M[3][3];
    const forceScale = this.config.forceScale * 14.5;
    const rMax2 = R_MAX * R_MAX;
    const rBond2 = R_BOND_FORM * R_BOND_FORM;
    const rPred2 = R_PRED * R_PRED;
    const rCore = R_CORE;
    const invMidRange = 1 / ((R_MAX - rCore) * 0.5);
    const midDist = (R_MAX + rCore) * 0.5;

    for (let gy = 0; gy < gh; gy++) {
      for (let gx = 0; gx < gw; gx++) {
        let i = this.gridHead[gy * gw + gx];
        while (i >= 0) {
          const xi = this.x[i];
          const yi = this.y[i];
          const p0i = this.pPhoto[i];
          const p1i = this.pMotile[i];
          const p2i = this.pShield[i];
          const p3i = this.pConsume[i];
          const asymI = this.gAsym[i];
          const linI = this.lineage[i];

          // Precompute row dot products for cell i against the 4 target roles
          const fTo0 = p0i * m00 + p1i * m10 + p2i * m20 + p3i * m30 + asymI * 0.25;
          const fTo1 = p0i * m01 + p1i * m11 + p2i * m21 + p3i * m31 - asymI * 0.25;
          const fTo2 = p0i * m02 + p1i * m12 + p2i * m22 + p3i * m32;
          const fTo3 = p0i * m03 + p1i * m13 + p2i * m23 + p3i * m33;

          // Scan 3x3 neighbor buckets
          for (let oy = -1; oy <= 1; oy++) {
            const ny = (gy + oy + gh) % gh;
            const rowOff = ny * gw;
            for (let ox = -1; ox <= 1; ox++) {
              const nx = (gx + ox + gw) % gw;
              let j = this.gridHead[rowOff + nx];
              while (j >= 0) {
                if (j !== i) {
                  let dx = this.x[j] - xi;
                  let dy = this.y[j] - yi;
                  if (dx > halfW) dx -= W;
                  else if (dx < -halfW) dx += W;
                  if (dy > halfH) dy -= H;
                  else if (dy < -halfH) dy += H;

                  const d2 = dx * dx + dy * dy;
                  if (d2 > 1e-5 && d2 < rMax2) {
                    const d = Math.sqrt(d2);
                    const invD = 1 / d;
                    const ux = dx * invD;
                    const uy = dy * invD;

                    // Local crowding for photosynthetic shading
                    if (d < 5.6) {
                      this.density[i] += (1 - d / 5.6);
                    }

                    // Hard-core steric repulsion (keeps every pixel distinct & crisp)
                    if (d < rCore) {
                      const rep = ((rCore - d) / rCore) * 42.0;
                      this.fx[i] -= ux * rep;
                      this.fy[i] -= uy * rep;
                    } else {
                      // Smooth triangular active-matter social force
                      const kernel = 1 - Math.abs(d - midDist) * invMidRange;
                      if (kernel > 0) {
                        const affinity =
                          fTo0 * this.pPhoto[j] +
                          fTo1 * this.pMotile[j] +
                          fTo2 * this.pShield[j] +
                          fTo3 * this.pConsume[j];
                        // Motile cells amplify active social thrust
                        const thrustGain = 0.72 + this.pMotile[i] * 0.85;
                        const mag = affinity * kernel * forceScale * thrustGain;
                        this.fx[i] += ux * mag;
                        this.fy[i] += uy * mag;
                      }
                    }

                    // Spontaneous adhesion / symbiotic bonding (check only when i < j)
                    if (i < j && d2 < rBond2) {
                      if (
                        this.bondCount[i] < this.gValence[i] &&
                        this.bondCount[j] < this.gValence[j]
                      ) {
                        const sameLin = linI === this.lineage[j];
                        const kinFactor = sameLin
                          ? 1.0
                          : 0.35 + 0.65 * (1 - this.gKinBias[i]) * (1 - this.gKinBias[j]);
                        const adh = 0.5 * (this.pAdhesion[i] + this.pAdhesion[j]) * kinFactor;
                        if (adh > 0.36 && Math.random() < adh * 0.24) {
                          this._addBond(i, j);
                        }
                      }
                    }

                    // Contact predation (unbonded non-kin)
                    if (d2 < rPred2 && p3i > 0.22 && linI !== this.lineage[j]) {
                      if (!this._areBonded(i, j)) {
                        const attack = Math.pow(p3i, 1.3) * 1.75 * dt;
                        const shieldJ = Math.min(1, Math.pow(this.pShield[j], 1.25) + this.neighborShield[j] * 0.35);
                        const dmg = attack * (1 - 0.86 * shieldJ);
                        const stolen = Math.min(this.energy[j], dmg);
                        if (stolen > 0) {
                          this.energy[j] -= stolen;
                          this.energy[i] = Math.min(2.2, this.energy[i] + stolen * 0.86);
                          this.flash[i] = Math.max(this.flash[i], 0.45);
                          this.flash[j] = Math.max(this.flash[j], 0.6);
                        }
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

    // 4. Bonded elastic springs, soft-body momentum coupling, & symbiotic energy diffusion
    const shareRate = this.config.energyShare * 2.2 * dt;
    const kSpring = 26.0;
    const kDamp = 3.2;

    for (let i = 0; i < MAX_CELLS; i++) {
      if (!this.alive[i] || this.bondCount[i] === 0) continue;
      const base = i * MAX_BONDS;
      for (let b = 0; b < MAX_BONDS; b++) {
        const j = this.bondPeer[base + b];
        if (j < 0 || j <= i) continue; // Process each undirected bond once

        let dx = this.x[j] - this.x[i];
        let dy = this.y[j] - this.y[i];
        if (dx > halfW) dx -= W;
        else if (dx < -halfW) dx += W;
        if (dy > halfH) dy -= H;
        else if (dy < -halfH) dy += H;

        const d = Math.sqrt(dx * dx + dy * dy) + 1e-6;
        const rest = 0.5 * (this.gBondLen[i] + this.gBondLen[j]);

        // Over-stretched bond snaps -> enables natural organism fission/budding
        if (d > rest * 2.55) {
          this._removeBond(i, j);
          continue;
        }

        const ux = dx / d;
        const uy = dy / d;
        const stretch = d - rest;
        const fSpring = stretch * kSpring;

        // Relative velocity damping along & across bond -> coherent multicellular motion
        const rvx = this.vx[j] - this.vx[i];
        const rvy = this.vy[j] - this.vy[i];
        const fx = ux * fSpring + rvx * kDamp;
        const fy = uy * fSpring + rvy * kDamp;

        this.fx[i] += fx;
        this.fy[i] += fy;
        this.fx[j] -= fx;
        this.fy[j] -= fy;

        // Symbiotic energy equalization along the bond
        const dE = (this.energy[i] - this.energy[j]) * shareRate;
        this.energy[i] -= dE;
        this.energy[j] += dE;

        // Bonded shield cells physically buffer adjacent bonded cells against toxin & attack
        this.neighborShield[i] += this.pShield[j];
        this.neighborShield[j] += this.pShield[i];
      }
    }

    // 5. Environment coupling, taxis, metabolism, integration, mitosis, death
    const env = this._env;
    const metabScale = this.config.metabolicCost;
    const drag = Math.exp(-dt * 4.2);
    const maxSpeed = 17.5;
    const divThreshold = 1.32;
    const toDivide = [];

    for (let i = 0; i < MAX_CELLS; i++) {
      if (!this.alive[i]) continue;

      this.fields.sampleAndGrad(this.x[i], this.y[i], env);

      // Convex specialization curves (w^1.32): pure specialists outperform generalists!
      const pEff = Math.pow(this.pPhoto[i], 1.32);
      const mEff = Math.pow(this.pMotile[i], 1.32);
      const sEff = Math.pow(this.pShield[i], 1.32);
      const cEff = Math.pow(this.pConsume[i], 1.32);

      // Phototaxis / Chemotaxis / Hazard avoidance driven by motility
      if (mEff > 0.03) {
        // Steer toward light & nutrients, strongly away from toxin
        const wL = 0.85 + this.pPhoto[i] * 0.55;
        const wN = 0.65 + this.pConsume[i] * 1.2;
        const wT = 2.6;
        const gx = env.glx * wL + env.gnx * wN - env.gtx * wT;
        const gy = env.gly * wL + env.gny * wN - env.gty * wT;
        const gMag = Math.sqrt(gx * gx + gy * gy);
        if (gMag > 1e-4) {
          const thrust = mEff * 21.5;
          const invG = 1 / (gMag + 0.035);
          this.fx[i] += gx * invG * thrust;
          this.fy[i] += gy * invG * thrust;
        }
      }

      // Passive fluid drift + mild thermal Brownian motion
      this.fx[i] += env.fx * 3.0 + (Math.random() - 0.5) * 1.8;
      this.fy[i] += env.fy * 3.0 + (Math.random() - 0.5) * 1.8;

      // Integrate velocity & position
      let vx = (this.vx[i] + this.fx[i] * dt) * drag;
      let vy = (this.vy[i] + this.fy[i] * dt) * drag;
      const spd2 = vx * vx + vy * vy;
      if (spd2 > maxSpeed * maxSpeed) {
        const s = maxSpeed / Math.sqrt(spd2);
        vx *= s;
        vy *= s;
      }
      this.vx[i] = vx;
      this.vy[i] = vy;

      this.prevX[i] = this.x[i];
      this.prevY[i] = this.y[i];
      let nx = this.x[i] + vx * dt;
      let ny = this.y[i] + vy * dt;
      if (nx < 0) nx += W;
      else if (nx >= W) nx -= W;
      if (ny < 0) ny += H;
      else if (ny >= H) ny -= H;
      this.x[i] = nx;
      this.y[i] = ny;

      // --- Epigenetic Morphogenesis (Local Boundary vs Core Sensing -> Spontaneous Membranes!) ---
      // Cells with evolved gSense > 0.45 dynamically express their 3 genome slots based on
      // strictly local neighborhood cues: sheltered interior (slot 0), exposed boundary/toxin (slot 1),
      // or trailing/low-light edge (slot 2). Zero hardcoded shapes — membranes emerge from selection!
      if ((this.tick + i) % 12 === 0 && this.gSense[i] > 0.42 && this.bondCount[i] > 0) {
        let targetSlot = this.slot[i];
        const isInterior = this.bondCount[i] >= 3 || this.density[i] > 2.3;
        const isExposedEdge = this.bondCount[i] <= 2 && (env.t > 0.18 || this.density[i] < 1.5);
        if (isInterior) targetSlot = 0;
        else if (isExposedEdge) targetSlot = 1;
        else if (env.l < 0.45 && this.energy[i] > 0.65) targetSlot = 2;

        if (targetSlot !== this.slot[i]) {
          this.slot[i] = targetSlot;
          this._syncPhenotype(i);
        }
      }

      // --- Thermodynamics ---
      // 1) Photosynthesis (mild crowding shading, compensated when enclosed in protective membrane)
      const shading = 1 / (1 + 0.18 * this.density[i]);
      const photoGain = env.l * pEff * 0.62 * shading * dt;

      // 2) Detritus/Nutrient absorption (consumers & scavengers excel)
      const nutWant = (0.045 + 0.44 * cEff) * env.n * dt;
      const nutGain = this.fields.consumeNutrient(env.idx, nutWant) * 1.18;

      // 3) Environmental stress (protected strongly by bonded membrane & adjacent shield cells!)
      // Membrane enclosure bonus: cells surrounded by >=2 bonds or bonded shield cells gain strong shelter
      const exposure = 1 / (1 + 0.68 * this.bondCount[i]);
      const totalShield = Math.min(0.96, 0.88 * sEff + 0.46 * this.neighborShield[i]);
      const stressDrain = env.t * 0.38 * exposure * (1 - totalShield) * dt;

      // 4) Basal & active maintenance cost (reproduction-driven selection!)
      const speedCost = Math.sqrt(spd2) * 0.0024;
      const crowdCost = 0.004 * this.density[i];
      const basal = (0.068 + 0.017 * mEff + 0.015 * cEff + 0.007 * sEff + speedCost + crowdCost) * metabScale * dt;

      this.energy[i] = Math.min(2.2, this.energy[i] + photoGain + nutGain - stressDrain - basal);
      this.age[i] += 1;

      if (this.energy[i] <= 0 || this.age[i] > this.maxAge[i]) {
        this._killCell(i);
      } else if (this.energy[i] >= divThreshold && this.aliveCount + toDivide.length < MAX_CELLS - 4) {
        toDivide.push(i);
      }
    }

    // Execute divisions after main loop
    for (let k = 0; k < toDivide.length; k++) {
      const parent = toDivide[k];
      if (this.alive[parent] && this.energy[parent] >= divThreshold) {
        this._divideCell(parent);
      }
    }

    // 6. Gentle Abiogenesis Safety Floor (prevents permanent dead world after extreme disasters)
    if (this.config.abiogenesis && this.aliveCount < 90 && (this.tick & 7) === 0) {
      this.spawnPrimordialCell(Math.random() * W, Math.random() * H);
    }
  }

  // Find nearest alive cell to world position (for Inspect / Tap tool)
  findNearestCell(wx, wy, maxRadius = 12) {
    const W = this.worldW;
    const H = this.worldH;
    const halfW = W * 0.5;
    const halfH = H * 0.5;
    let best = -1;
    let bestD2 = maxRadius * maxRadius;

    for (let i = 0; i < MAX_CELLS; i++) {
      if (!this.alive[i]) continue;
      let dx = this.x[i] - wx;
      let dy = this.y[i] - wy;
      if (dx > halfW) dx -= W;
      else if (dx < -halfW) dx += W;
      if (dy > halfH) dy -= H;
      else if (dy < -halfH) dy += H;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = i;
      }
    }
    return best;
  }

  // Collect all cells belonging to the connected bonded assembly containing startIdx (BFS)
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

  // Compact full-state snapshot of all alive cells, genomes, bonds & fields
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

    const gPhoto = new Float32Array(n * SLOTS);
    const gMotile = new Float32Array(n * SLOTS);
    const gShield = new Float32Array(n * SLOTS);
    const gConsume = new Float32Array(n * SLOTS);
    const gAdhesion = new Float32Array(n * SLOTS);
    const gDiffProb = new Float32Array(n * SLOTS);

    const gValence = new Uint8Array(n);
    const gBondLen = new Float32Array(n);
    const gKinBias = new Float32Array(n);
    const gAsym = new Float32Array(n);
    const gBudThresh = new Float32Array(n);
    const gSense = new Float32Array(n);
    const gHueShift = new Float32Array(n);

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
        gPhoto[dst] = this.gPhoto[src];
        gMotile[dst] = this.gMotile[src];
        gShield[dst] = this.gShield[src];
        gConsume[dst] = this.gConsume[src];
        gAdhesion[dst] = this.gAdhesion[src];
        gDiffProb[dst] = this.gDiffProb[src];
      }

      gValence[k] = this.gValence[oi];
      gBondLen[k] = this.gBondLen[oi];
      gKinBias[k] = this.gKinBias[oi];
      gAsym[k] = this.gAsym[oi];
      gBudThresh[k] = this.gBudThresh[oi];
      gSense[k] = this.gSense[oi];
      gHueShift[k] = this.gHueShift[oi];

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
      version: 1,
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
      gPhoto, gMotile, gShield, gConsume, gAdhesion, gDiffProb,
      gValence, gBondLen, gKinBias, gAsym, gBudThresh, gSense, gHueShift,
      bonds: new Int32Array(bonds),
      fields: this.fields.exportState(),
    };
  }

  importState(snap) {
    if (!snap || snap.version !== 1 || typeof snap.count !== 'number') return false;
    const n = Math.min(MAX_CELLS, snap.count | 0);

    this.clear();
    this.config = { ...this.config, ...(snap.config || {}) };
    if (Array.isArray(snap.matrix) && snap.matrix.length === 4) {
      this.matrix = cloneMatrix(snap.matrix);
    }
    this.tick = snap.tick || 0;
    this.nextLineageId = snap.nextLineageId || 1;
    this.maxGeneration = snap.maxGeneration || 1;
    this.birthsTotal = snap.birthsTotal || 0;
    this.deathsTotal = snap.deathsTotal || 0;

    if (snap.fields) {
      this.fields.importState(snap.fields);
      // Warm-start natural light/toxin waves if snapshot omitted them (e.g. compact share links)
      let lSum = 0;
      for (let k = 0; k < 40; k++) lSum += this.fields.light[k];
      if (lSum < 0.01) {
        this.fields.step(0.8, this.config);
      }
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
      this.slot[i] = snap.slot[k];
      this.flash[i] = 0;

      for (let s = 0; s < SLOTS; s++) {
        const dst = i * SLOTS + s;
        const src = k * SLOTS + s;
        this.gPhoto[dst] = snap.gPhoto[src];
        this.gMotile[dst] = snap.gMotile[src];
        this.gShield[dst] = snap.gShield[src];
        this.gConsume[dst] = snap.gConsume[src];
        this.gAdhesion[dst] = snap.gAdhesion[src];
        this.gDiffProb[dst] = snap.gDiffProb[src];
      }

      this.gValence[i] = snap.gValence[k];
      this.gBondLen[i] = snap.gBondLen[k];
      this.gKinBias[i] = snap.gKinBias[k];
      this.gAsym[i] = snap.gAsym[k];
      this.gBudThresh[i] = snap.gBudThresh ? snap.gBudThresh[k] : 3.0;
      this.gSense[i] = snap.gSense ? snap.gSense[k] : 0.5;
      if (snap.gHueShift) {
        this.gHueShift[i] = snap.gHueShift[k];
      } else {
        // Deterministic rich pigment from lineage ID for legacy saves
        const h = (((this.lineage[i] * 2654435761) >>> 0) % 1000) / 1000;
        this.gHueShift[i] = (h - 0.5) * 84;
      }
      this._syncPhenotype(i);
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

  // Compute rich, jewel-like HSL->RGB color from sharpened metabolic role + evolvable lineage pigment.
  // Eliminates muddy desaturated linear blending while preserving readable biological meaning:
  //   Photo -> Emerald / Chartreuse / Warm Gold | Motile -> Sky Cyan / Electric Aqua / Turquoise
  //   Shield -> Royal Indigo / Amethyst / Orchid | Consume -> Coral / Tangerine / Magenta Rose
  getCellRGB(i, lightMode = false) {
    const p = this.pPhoto[i];
    const m = this.pMotile[i];
    const s = this.pShield[i];
    const c = this.pConsume[i];

    // Sharpen role dominance so hybrids glow in rich secondary hues (gold, teal, magenta) instead of grey
    const wp = p * p * 1.15;
    const wm = m * m * 1.35;
    const ws = s * s * 1.35;
    const wc = c * c * 1.45;

    // Circular mean on the 360-deg color wheel:
    // Photo = 140° (emerald), Motile = 198° (cyan), Shield = 266° (amethyst-indigo), Consume = 8° (coral-crimson)
    // Hybrids naturally land on: Photo+Consume -> 56° (solar gold/amber!), Photo+Motile -> 168° (turquoise),
    // Shield+Consume -> 322° (magenta-orchid!), Motile+Shield -> 232° (cobalt sapphire!)
    const vx = wp * -0.7660 + wm * -0.9511 + ws * -0.0698 + wc * 0.9903;
    const vy = wp *  0.6428 + wm * -0.3090 + ws * -0.9976 + wc * 0.1392;

    let hue = Math.atan2(vy, vx) * 57.2957795;
    // Add heritable lineage pigment shift + subtle developmental slot tint so multi-tissue bodies pop!
    hue += this.gHueShift[i] + (this.slot[i] === 1 ? 14 : this.slot[i] === 2 ? -18 : 0);
    hue = ((hue % 360) + 360) % 360;

    // Curated Apple jewel-tone saturation & lightness (vivid yet refined, zero muddy neon slop)
    const bonded = this.bondCount[i] > 0;
    const sat = lightMode ? (bonded ? 0.80 : 0.68) : (bonded ? 0.88 : 0.78);
    const lit = lightMode ? (bonded ? 0.44 : 0.48) : (bonded ? 0.60 : 0.56);

    return hslToRgb(hue, sat, lit);
  }

  getCellHueBucket(i) {
    const p = this.pPhoto[i];
    const m = this.pMotile[i];
    const s = this.pShield[i];
    const c = this.pConsume[i];
    const vx = p * p * -0.88 + m * m * -1.28 + s * s * -0.09 + c * c * 1.43;
    const vy = p * p *  0.74 + m * m * -0.42 + s * s * -1.35 + c * c * 0.20;
    let hue = Math.atan2(vy, vx) * 57.2957795 + this.gHueShift[i] + (this.slot[i] === 1 ? 14 : this.slot[i] === 2 ? -18 : 0);
    hue = ((hue % 360) + 360) % 360;
    return ((hue / 30) | 0) % 12;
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
