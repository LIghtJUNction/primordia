// Purely read-only observer & telemetry analyzer for the 9-Atomic Cell Biosphere.
// Discovers emergent multicellular assemblies, cell membranes, toothed jaws, & emergent brains.

import {
  BOND_AXON,
  BOND_MUSCLE,
  BOND_SPRING,
  MAX_BONDS,
  MAX_CELLS,
  NUM_TYPES,
  T_ARMOR,
  T_DIGEST,
  T_FANG,
  T_LEECH,
  T_MOTOR,
  T_NEURON,
  T_PUMP,
  T_SENSOR,
  T_SPORE,
  T_STEM,
  T_VENOM,
} from './engine.js?v=12';

export class EcosystemAnalyzer {
  constructor(historyLimit = 72) {
    this.historyLimit = historyLimit;
    this.visited = new Uint8Array(MAX_CELLS);
    this.queue = new Int32Array(MAX_CELLS);

    this.history = {
      cells: [],
      assemblies: [],
      maxBody: [],
      multicellularRatio: [],
    };

    this.latest = {
      aliveCount: 0,
      assemblyCount: 0,
      symbioticCount: 0,
      brainCount: 0,         // Emergent organisms with active neural/sensory circuits!
      largestBody: 0,
      largestBodyCells: [],
      multicellularRatio: 0,
      avgEnergy: 0,
      maxGen: 1,
      typeCounts: new Array(NUM_TYPES).fill(0),
      typeMix: new Array(NUM_TYPES).fill(0),
      reproMix: [0.25, 0.25, 0.25, 0.25], // Viviparous / Oviparous / Spore / Sexual
      bondKindMix: [0.25, 0.25, 0.25, 0.25], // Struct / Muscle / Catapult / Axon
      bondKindCounts: [0, 0, 0, 0],
      launches: 0,
      coopActive: 0,
      competeActive: 0,
      mutationsTotal: 0,
      topClades: [],
      eggCount: 0,
      gameteCount: 0,
      fertilizations: 0,
      topAssemblies: [],
    };
  }

  reset() {
    this.history.cells.length = 0;
    this.history.assemblies.length = 0;
    this.history.maxBody.length = 0;
    this.history.multicellularRatio.length = 0;
  }

  exportHistory() {
    return {
      cells: this.history.cells.slice(),
      assemblies: this.history.assemblies.slice(),
      maxBody: this.history.maxBody.slice(),
      multicellularRatio: this.history.multicellularRatio.slice(),
    };
  }

  importHistory(h) {
    if (!h) return;
    this.history.cells = Array.isArray(h.cells) ? h.cells.slice(-this.historyLimit) : [];
    this.history.assemblies = Array.isArray(h.assemblies) ? h.assemblies.slice(-this.historyLimit) : [];
    this.history.maxBody = Array.isArray(h.maxBody) ? h.maxBody.slice(-this.historyLimit) : [];
    this.history.multicellularRatio = Array.isArray(h.multicellularRatio)
      ? h.multicellularRatio.slice(-this.historyLimit)
      : [];
  }

  analyze(engine) {
    const visited = this.visited;
    const queue = this.queue;
    visited.fill(0);

    let aliveCount = 0;
    let totalEnergy = 0;
    const typeCounts = new Array(NUM_TYPES).fill(0);
    const reproCounts = [0, 0, 0, 0];
    const bondKindCounts = [0, 0, 0, 0];
    let totalBondsCounted = 0;
    let coopActive = 0;
    let competeActive = 0;
    const cladeMap = new Map();
    let eggCount = 0;
    let gameteCount = 0;
    let assemblyCount = 0;
    let symbioticCount = 0;
    let brainCount = 0;
    let cellsInMulti = 0;
    let largestSize = 0;
    let largestCells = [];
    const topAssemblies = [];

    for (let i = 0; i < MAX_CELLS; i++) {
      if (!engine.alive[i]) continue;
      aliveCount++;
      totalEnergy += engine.energy[i];
      typeCounts[engine.type[i]]++;
      reproCounts[engine.gReproMode[i] & 3]++;
      if (engine.eggTimer[i] > 0) eggCount++;
      if (engine.isGamete[i] === 1) gameteCount++;

      // Count active inter-organism cooperation & competition links
      if (engine.coopTarget[i] >= 0 && engine.coopAge[i] >= 3) {
        const pt = engine.coopTarget[i];
        if (engine.alive[pt] && engine.uid[pt] === engine.coopTargetUid[i]) coopActive++;
      }
      if (engine.type[i] === T_LEECH && engine.leechTarget[i] >= 0 && engine.leechAge[i] >= 3) {
        const ht = engine.leechTarget[i];
        if (engine.alive[ht] && engine.uid[ht] === engine.leechTargetUid[i]) competeActive++;
      } else if (engine.type[i] === T_FANG && engine.fangClamp[i] >= 0) {
        const ht = engine.fangClamp[i];
        if (engine.alive[ht] && engine.uid[ht] === engine.fangClampUid[i]) competeActive++;
      }

      // Tally macro-clade dominance (cells in bonded multicellular lineages)
      if (engine.bondCount[i] > 0) {
        const lid = engine.lineage[i];
        let rec = cladeMap.get(lid);
        if (!rec) {
          rec = { lineageId: lid, cells: 0, hue: engine.getCellHue(i), repro: engine.gReproMode[i] & 3, bond: engine.gBondKind[i] & 3, muts: engine.mutCount[i] };
          cladeMap.set(lid, rec);
        }
        rec.cells++;
        if (engine.mutCount[i] > rec.muts) rec.muts = engine.mutCount[i];
      }

      // Tally functional bond kinds (each undirected bond counted once)
      const bBase = i * MAX_BONDS;
      for (let b = 0; b < MAX_BONDS; b++) {
        const peer = engine.bondPeer[bBase + b];
        if (peer >= 0 && peer > i && engine.alive[peer]) {
          bondKindCounts[engine.bondKind[bBase + b] & 3]++;
          totalBondsCounted++;
        }
      }

      if (visited[i]) continue;

      let head = 0;
      let tail = 0;
      queue[tail++] = i;
      visited[i] = 1;

      let sumX = 0;
      let sumY = 0;
      let sumE = 0;
      let typeMask = 0;
      let neuronN = 0;
      let sensorN = 0;
      let motorN = 0;

      while (head < tail) {
        const cur = queue[head++];
        sumE += engine.energy[cur];
        sumX += engine.x[cur];
        sumY += engine.y[cur];

        const t = engine.type[cur];
        typeMask |= 1 << t;
        if (t === T_NEURON) neuronN++;
        else if (t === T_SENSOR) sensorN++;
        else if (t === T_MOTOR) motorN++;

        const base = cur * MAX_BONDS;
        for (let b = 0; b < MAX_BONDS; b++) {
          const peer = engine.bondPeer[base + b];
          if (peer >= 0 && engine.alive[peer] && !visited[peer]) {
            visited[peer] = 1;
            queue[tail++] = peer;
          }
        }
      }

      const size = tail;
      if (size >= 3) cellsInMulti += size;

      // Count distinct atomic cell types in this organism
      let distinctTypes = 0;
      for (let t = 0; t < NUM_TYPES; t++) {
        if ((typeMask >> t) & 1) distinctTypes++;
      }

      const hasBrain = size >= 4 && neuronN >= 1 && (sensorN >= 1 || motorN >= 1);

      if (size >= 4) {
        assemblyCount++;
        if (distinctTypes >= 2) symbioticCount++;
        if (hasBrain) brainCount++;

        const cx = sumX / size;
        const cy = sumY / size;
        let maxR2 = 0;
        for (let k = 0; k < size; k++) {
          const cur = queue[k];
          const r2 = (engine.x[cur] - cx) ** 2 + (engine.y[cur] - cy) ** 2;
          if (r2 > maxR2) maxR2 = r2;
        }

        topAssemblies.push({
          seedCell: i,
          size,
          distinctTypes,
          hasBrain,
          cx,
          cy,
          radius: Math.sqrt(maxR2) + 2.4,
          energy: sumE,
          generation: engine.generation[i],
        });
      }

      if (size > largestSize) {
        largestSize = size;
        largestCells = Array.from(queue.subarray(0, size));
      }
    }

    topAssemblies.sort((a, b) => b.size - a.size);

    const invAlive = aliveCount > 0 ? 1 / aliveCount : 0;
    const multiRatio = aliveCount > 0 ? cellsInMulti / aliveCount : 0;
    const typeMix = typeCounts.map((c) => c * invAlive);

    const topClades = Array.from(cladeMap.values())
      .filter((c) => c.cells >= 4)
      .sort((a, b) => b.cells - a.cells)
      .slice(0, 3)
      .map((c) => ({ ...c, share: aliveCount > 0 ? c.cells / aliveCount : 0 }));

    this.latest = {
      aliveCount,
      assemblyCount,
      symbioticCount,
      brainCount,
      largestBody: largestSize,
      largestBodyCells: largestCells,
      multicellularRatio: multiRatio,
      avgEnergy: totalEnergy * invAlive,
      maxGen: engine.maxGeneration,
      typeCounts,
      typeMix,
      reproMix: reproCounts.map((c) => c * invAlive),
      bondKindCounts,
      bondKindMix: totalBondsCounted > 0
        ? bondKindCounts.map((c) => c / totalBondsCounted)
        : [1, 0, 0, 0],
      launches: engine.launchesTotal || 0,
      coopActive,
      competeActive,
      mutationsTotal: engine.mutationsTotal || 0,
      topClades,
      eggCount,
      gameteCount,
      fertilizations: engine.fertilizationsTotal || 0,
      topAssemblies: topAssemblies.slice(0, 22),
    };

    const h = this.history;
    h.cells.push(aliveCount);
    h.assemblies.push(assemblyCount);
    h.maxBody.push(largestSize);
    h.multicellularRatio.push(multiRatio);
    if (h.cells.length > this.historyLimit) {
      h.cells.shift();
      h.assemblies.shift();
      h.maxBody.shift();
      h.multicellularRatio.shift();
    }

    return this.latest;
  }

  inspectAssembly(engine, cellIdx) {
    const cells = engine.getConnectedComponent(cellIdx);
    if (cells.length === 0) return null;

    const counts = new Array(NUM_TYPES).fill(0);
    let sumE = 0, sumAdh = 0, sumDiff = 0, sumSig = 0;
    let sumX = 0, sumY = 0;
    let maxGen = 0, maxAge = 0, totalPolicyIters = 0;
    let assemblingEmbryos = 0;
    const lineages = new Set();

    for (let k = 0; k < cells.length; k++) {
      const c = cells[k];
      counts[engine.type[c]]++;
      sumE += engine.energy[c];
      sumAdh += engine.pAdhesion[c];
      sumDiff += engine.pDiffProb[c];
      sumSig += Math.abs(engine.sigA[c]);
      totalPolicyIters += engine.policyIters[c];
      sumX += engine.x[c];
      sumY += engine.y[c];
      if (engine.generation[c] > maxGen) maxGen = engine.generation[c];
      if (engine.age[c] > maxAge) maxAge = engine.age[c];
      if (engine.umbilicalParent[c] >= 0) assemblingEmbryos++;
      lineages.add(engine.lineage[c]);
    }

    const cellSet = new Set(cells);
    const bondKindCounts = [0, 0, 0, 0];
    const parasitizingLinks = []; // { leech, host } — this organism parasitizes a foreign host
    const parasitizedByLinks = []; // { leech, host } — a foreign parasite drains this organism
    const cooperatingLinks = []; // { a, b } — inter-organism mutualism bridges
    let maxMutCount = 0;

    for (let k = 0; k < cells.length; k++) {
      const c = cells[k];
      if (engine.mutCount[c] > maxMutCount) maxMutCount = engine.mutCount[c];
      const bBase = c * MAX_BONDS;
      for (let b = 0; b < MAX_BONDS; b++) {
        const peer = engine.bondPeer[bBase + b];
        if (peer >= 0 && peer > c && cellSet.has(peer)) {
          bondKindCounts[engine.bondKind[bBase + b] & 3]++;
        }
      }
      if (engine.coopTarget[c] >= 0 && engine.coopAge[c] >= 3) {
        const pt = engine.coopTarget[c];
        if (engine.alive[pt] && engine.uid[pt] === engine.coopTargetUid[c] && !cellSet.has(pt)) {
          const dx = engine.x[pt] - engine.x[c];
          const dy = engine.y[pt] - engine.y[c];
          if (dx * dx + dy * dy <= 52) cooperatingLinks.push({ a: c, b: pt });
        }
      }
      if (engine.type[c] === T_LEECH && engine.leechTarget[c] >= 0 && engine.leechAge[c] >= 3) {
        const tgt = engine.leechTarget[c];
        if (engine.alive[tgt] && engine.uid[tgt] === engine.leechTargetUid[c] && !cellSet.has(tgt)) {
          const dx = engine.x[tgt] - engine.x[c];
          const dy = engine.y[tgt] - engine.y[c];
          if (dx * dx + dy * dy <= 85) {
            parasitizingLinks.push({ leech: c, host: tgt });
          }
        }
      }
    }
    for (let i = 0; i < MAX_CELLS; i++) {
      if (!engine.alive[i] || cellSet.has(i)) continue;
      if (engine.coopTarget[i] >= 0 && engine.coopAge[i] >= 3) {
        const pt = engine.coopTarget[i];
        if (cellSet.has(pt) && engine.uid[pt] === engine.coopTargetUid[i]) {
          const dx = engine.x[pt] - engine.x[i];
          const dy = engine.y[pt] - engine.y[i];
          if (dx * dx + dy * dy <= 52) cooperatingLinks.push({ a: pt, b: i });
        }
      }
      if (engine.type[i] !== T_LEECH || engine.leechTarget[i] < 0 || engine.leechAge[i] < 3) continue;
      const tgt = engine.leechTarget[i];
      if (cellSet.has(tgt) && engine.uid[tgt] === engine.leechTargetUid[i]) {
        const dx = engine.x[tgt] - engine.x[i];
        const dy = engine.y[tgt] - engine.y[i];
        if (dx * dx + dy * dy <= 85) {
          parasitizedByLinks.push({ leech: i, host: tgt });
        }
      }
    }

    const n = cells.length;
    const distinctTypes = counts.filter((c) => c > 0).length;
    const hasMembrane = counts[T_ARMOR] >= 2;
    const hasPump = counts[T_PUMP] >= 1;
    const hasVenom = counts[T_VENOM] >= 1;
    const hasJaw = counts[T_FANG] >= 1 && (counts[T_DIGEST] >= 1 || counts[T_LEECH] >= 1);
    const hasLeech = counts[T_LEECH] >= 1;
    const hasBrain = counts[T_NEURON] >= 1 && (counts[T_SENSOR] >= 1 || counts[T_MOTOR] >= 1 || counts[T_FANG] >= 1 || counts[T_VENOM] >= 1);
    const hasStem = counts[T_STEM] >= 1;
    const hasSpore = counts[T_SPORE] >= 1;

    return {
      seedCell: cellIdx,
      cells,
      size: n,
      cx: sumX / n,
      cy: sumY / n,
      totalEnergy: sumE,
      avgEnergy: sumE / n,
      counts,
      ratios: counts.map((c) => c / n),
      distinctTypes,
      adhesion: sumAdh / n,
      diffProb: sumDiff / n,
      neuralActivity: sumSig / n,
      policyIters: totalPolicyIters,
      hasMembrane,
      hasPump,
      hasVenom,
      hasJaw,
      hasLeech,
      parasitizingLinks,
      parasitizedByLinks,
      cooperatingLinks,
      maxMutCount,
      bondKindCounts,
      hasMuscle: bondKindCounts[BOND_MUSCLE] > 0,
      hasCatapult: bondKindCounts[BOND_SPRING] > 0,
      hasAxon: bondKindCounts[BOND_AXON] > 0,
      hasBrain,
      hasStem,
      hasSpore,
      reproMode: engine.gReproMode[cellIdx] & 3,
      isEgg: engine.eggTimer[cellIdx] > 0,
      isGamete: engine.isGamete[cellIdx] === 1,
      assemblingEmbryos,
      maxGen,
      maxAge,
      chimeric: lineages.size > 1,
      lineageCount: lineages.size,
      lineageId: engine.lineage[cellIdx],
    };
  }
}
