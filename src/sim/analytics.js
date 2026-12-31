// Purely read-only observer & telemetry analyzer.
// Discovers emergent multicellular assemblies via graph connected-components (never affects physics!).

import { MAX_BONDS, MAX_CELLS } from './engine.js';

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
      assemblyCount: 0,      // Emergent bodies with >= 4 bonded cells
      symbioticCount: 0,     // Assemblies with >= 2 distinct dominant cell roles (true division of labor!)
      largestBody: 0,
      largestBodyCells: [],
      multicellularRatio: 0, // Fraction of cells living inside bodies of size >= 3
      avgEnergy: 0,
      maxGen: 1,
      roleMix: [0.25, 0.25, 0.25, 0.25],
      topAssemblies: [],     // Top emergent macro-bodies for optional halo visualization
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
    let sumP = 0, sumM = 0, sumS = 0, sumC = 0;
    let assemblyCount = 0;
    let symbioticCount = 0;
    let cellsInMulti = 0;
    let largestSize = 0;
    let largestCells = [];
    const topAssemblies = [];

    const W = engine.worldW;
    const H = engine.worldH;
    const halfW = W * 0.5;
    const halfH = H * 0.5;

    for (let i = 0; i < MAX_CELLS; i++) {
      if (!engine.alive[i]) continue;
      aliveCount++;
      totalEnergy += engine.energy[i];
      sumP += engine.pPhoto[i];
      sumM += engine.pMotile[i];
      sumS += engine.pShield[i];
      sumC += engine.pConsume[i];

      if (visited[i]) continue;

      // BFS to discover connected bonded assembly
      let head = 0;
      let tail = 0;
      queue[tail++] = i;
      visited[i] = 1;

      const rx = engine.x[i];
      const ry = engine.y[i];
      let sumDx = 0;
      let sumDy = 0;
      let maxR2 = 0;
      let roleMask = 0;
      let sumE = 0;

      while (head < tail) {
        const cur = queue[head++];
        sumE += engine.energy[cur];

        // Track dominant role bitmask for division-of-labor detection
        const p = engine.pPhoto[cur];
        const m = engine.pMotile[cur];
        const s = engine.pShield[cur];
        const c = engine.pConsume[cur];
        let dom = 0;
        let domV = p;
        if (m > domV) { dom = 1; domV = m; }
        if (s > domV) { dom = 2; domV = s; }
        if (c > domV) { dom = 3; domV = c; }
        if (domV > 0.36) roleMask |= (1 << dom);

        let dx = engine.x[cur] - rx;
        let dy = engine.y[cur] - ry;
        if (dx > halfW) dx -= W;
        else if (dx < -halfW) dx += W;
        if (dy > halfH) dy -= H;
        else if (dy < -halfH) dy += H;
        sumDx += dx;
        sumDy += dy;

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

      // Count distinct roles in this assembly
      const distinctRoles =
        (roleMask & 1) + ((roleMask >> 1) & 1) + ((roleMask >> 2) & 1) + ((roleMask >> 3) & 1);

      if (size >= 4) {
        assemblyCount++;
        if (distinctRoles >= 2) symbioticCount++;

        const cxOff = sumDx / size;
        const cyOff = sumDy / size;
        // Bounding radius around centroid
        for (let k = 0; k < size; k++) {
          const cur = queue[k];
          let dx = engine.x[cur] - rx;
          let dy = engine.y[cur] - ry;
          if (dx > halfW) dx -= W;
          else if (dx < -halfW) dx += W;
          if (dy > halfH) dy -= H;
          else if (dy < -halfH) dy += H;
          const r2 = (dx - cxOff) ** 2 + (dy - cyOff) ** 2;
          if (r2 > maxR2) maxR2 = r2;
        }

        const cx = ((rx + cxOff) % W + W) % W;
        const cy = ((ry + cyOff) % H + H) % H;
        topAssemblies.push({
          seedCell: i,
          size,
          distinctRoles,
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

    this.latest = {
      aliveCount,
      assemblyCount,
      symbioticCount,
      largestBody: largestSize,
      largestBodyCells: largestCells,
      multicellularRatio: multiRatio,
      avgEnergy: totalEnergy * invAlive,
      maxGen: engine.maxGeneration,
      roleMix: [sumP * invAlive, sumM * invAlive, sumS * invAlive, sumC * invAlive],
      topAssemblies: topAssemblies.slice(0, 18),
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

    let sumP = 0, sumM = 0, sumS = 0, sumC = 0;
    let sumE = 0, sumAdh = 0, sumDiff = 0, sumVal = 0;
    let maxGen = 0, maxAge = 0;
    const lineages = new Set();

    const W = engine.worldW;
    const H = engine.worldH;
    const halfW = W * 0.5;
    const halfH = H * 0.5;
    const rx = engine.x[cells[0]];
    const ry = engine.y[cells[0]];
    let sumDx = 0, sumDy = 0;

    for (let k = 0; k < cells.length; k++) {
      const c = cells[k];
      sumP += engine.pPhoto[c];
      sumM += engine.pMotile[c];
      sumS += engine.pShield[c];
      sumC += engine.pConsume[c];
      sumE += engine.energy[c];
      sumAdh += engine.pAdhesion[c];
      sumDiff += engine.pDiffProb[c];
      sumVal += engine.gValence[c];
      if (engine.generation[c] > maxGen) maxGen = engine.generation[c];
      if (engine.age[c] > maxAge) maxAge = engine.age[c];
      lineages.add(engine.lineage[c]);

      let dx = engine.x[c] - rx;
      let dy = engine.y[c] - ry;
      if (dx > halfW) dx -= W;
      else if (dx < -halfW) dx += W;
      if (dy > halfH) dy -= H;
      else if (dy < -halfH) dy += H;
      sumDx += dx;
      sumDy += dy;
    }

    const n = cells.length;
    const cx = ((rx + sumDx / n) % W + W) % W;
    const cy = ((ry + sumDy / n) % H + H) % H;

    return {
      seedCell: cellIdx,
      cells,
      size: n,
      cx,
      cy,
      totalEnergy: sumE,
      avgEnergy: sumE / n,
      roles: [sumP / n, sumM / n, sumS / n, sumC / n],
      adhesion: sumAdh / n,
      diffProb: sumDiff / n,
      valence: sumVal / n,
      maxGen,
      maxAge,
      chimeric: lineages.size > 1,
      lineageCount: lineages.size,
      lineageId: engine.lineage[cellIdx],
    };
  }
}
