// Continuous 2D Bounded Environmental Fields with Semi-Permeable Cell-Wall Micro-Environment Isolation,
// Transmembrane Nutrient Enrichment / Toxin Expulsion, and Lineage-Tagged Bio-Venom!

export class EnvironmentFields {
  constructor(worldW, worldH, gw = 128, gh = 88) {
    this.worldW = worldW;
    this.worldH = worldH;
    this.gw = gw;
    this.gh = gh;
    this.size = gw * gh;
    this.cellW = worldW / gw;
    this.cellH = worldH / gh;

    this.light = new Float32Array(this.size);
    this.nutrient = new Float32Array(this.size);
    this.toxin = new Float32Array(this.size);
    this.flowX = new Float32Array(this.size);
    this.flowY = new Float32Array(this.size);

    // Semi-permeable cell wall diffusion barrier mask (stamped each tick by Wall cells!)
    this.wall = new Float32Array(this.size);

    // Bio-venom field secreted by Venom glands (lineage-tagged so kin are immune, trapped foreigners melt!)
    this.venom = new Float32Array(this.size);
    this.venomLin = new Int32Array(this.size);

    this.userLight = new Float32Array(this.size);
    this.userToxin = new Float32Array(this.size);

    // Retina-inspired dual-channel Pheromones (pherA = foraging/kin trail, pherB = alarm/predator trail)
    // + slow-condensing Extracellular Fibril/Tissue Web (tissue)
    this.pherA = new Float32Array(this.size);
    this.pherB = new Float32Array(this.size);
    this.tissue = new Float32Array(this.size);

    this._tmpA = new Float32Array(this.size);
    this._tmpB = new Float32Array(this.size);
    this._tmpV = new Float32Array(this.size);
    this._tmpPA = new Float32Array(this.size);
    this._tmpPB = new Float32Array(this.size);
    this._tmpTis = new Float32Array(this.size);

    this.time = 0;
    this.pattern = 'vents';
    this.reset('vents');
  }

  reset(pattern = 'vents') {
    this.pattern = pattern;
    this.time = Math.random() * 100;
    this.userLight.fill(0);
    this.userToxin.fill(0);
    this.flowX.fill(0);
    this.flowY.fill(0);
    this.wall.fill(0);
    this.venom.fill(0);
    this.venomLin.fill(0);
    this.pherA.fill(0);
    this.pherB.fill(0);
    this.tissue.fill(0);

    for (let y = 0; y < this.gh; y++) {
      for (let x = 0; x < this.gw; x++) {
        const idx = y * this.gw + x;
        const nx = (x / this.gw) * Math.PI * 2;
        const ny = (y / this.gh) * Math.PI * 2;
        const n = 0.26 + 0.18 * Math.sin(nx * 1.7 + 0.7) * Math.cos(ny * 1.5 - 0.4);
        this.nutrient[idx] = pattern === 'cambrian' ? n * 1.75 : n;
      }
    }
    this.step(0.016, { solarFlux: 1.0, solarDrift: 0.4, stressLevel: 0.4 });
  }

  setPattern(pattern = 'vents') {
    this.pattern = pattern;
  }

  clearWallMask() {
    this.wall.fill(0);
  }

  stampWall(wx, wy) {
    const idx = this._gridIndex(wx, wy);
    this.wall[idx] = Math.min(1.0, this.wall[idx] + 0.85);
  }

  depositPheromone(wx, wy, amtA, amtB) {
    const idx = this._gridIndex(wx, wy);
    if (amtA > 0) this.pherA[idx] = Math.min(8.0, this.pherA[idx] + amtA);
    if (amtB > 0) this.pherB[idx] = Math.min(8.0, this.pherB[idx] + amtB);
  }

  samplePheromone(wx, wy, out) {
    const idx = this._gridIndex(wx, wy);
    out.pa = this.pherA[idx];
    out.pb = this.pherB[idx];
    out.tis = this.tissue[idx];
    out.n = this.nutrient[idx];
    out.t = this.toxin[idx];
  }

  secreteVenom(wx, wy, amount, lineageId) {
    const idx = this._gridIndex(wx, wy);
    const prev = this.venom[idx];
    const next = Math.min(2.4, prev + amount);
    this.venom[idx] = next;
    // Stronger secretion claims the local venom chemical signature
    if (amount >= prev * 0.35 || this.venomLin[idx] === 0) {
      this.venomLin[idx] = lineageId;
    }
  }

  // Active transmembrane transport: pulls external nutrient across wall into interior & expels toxin outward!
  pumpTransport(wx, wy, inX, inY, amount) {
    const step = 4.6;
    const outIdx = this._gridIndex(wx - inX * step, wy - inY * step);
    const inIdx = this._gridIndex(wx + inX * step, wy + inY * step);
    if (outIdx === inIdx) return;

    // 1) Enrich nutrient inside micro-environment (concentrating up to 3.8!)
    const availN = this.nutrient[outIdx];
    const movedN = Math.min(availN, amount * 1.25);
    if (movedN > 0) {
      this.nutrient[outIdx] -= movedN;
      this.nutrient[inIdx] = Math.min(3.8, this.nutrient[inIdx] + movedN * 1.15);
    }

    // 2) Expel environmental toxin outward across the wall!
    const inTox = this.toxin[inIdx];
    const expel = Math.min(inTox, amount * 0.85);
    if (expel > 0) {
      this.toxin[inIdx] -= expel;
      this.userToxin[outIdx] = Math.min(1.5, this.userToxin[outIdx] + expel * 0.55);
    }
  }

  step(dt, config) {
    const { gw, gh, light, nutrient, toxin, venom, wall, userLight, userToxin, flowX, flowY } = this;
    const drift = config.solarDrift ?? 0.45;
    const solarFlux = config.solarFlux ?? 1.0;
    const stressLevel = config.stressLevel ?? 0.42;
    this.time += dt * (0.22 + drift * 0.95);
    const t = this.time;

    const userDecay = Math.exp(-dt * 0.045);
    const flowDecay = Math.exp(-dt * 1.4);

    for (let y = 0; y < gh; y++) {
      const fy = (y / gh) * Math.PI * 2;
      const rowOff = y * gw;
      for (let x = 0; x < gw; x++) {
        const fx = (x / gw) * Math.PI * 2;
        const idx = rowOff + x;

        let targetL = 0.5;
        let targetT = 0.1;

        if (this.pattern === 'tides') {
          const wave1 = Math.sin(fx * 1.15 - t * 0.85 + Math.sin(fy + t * 0.22) * 0.55);
          const wave2 = Math.cos(fy * 1.1 + t * 0.35) * 0.25;
          targetL = Math.max(0.04, wave1 * 0.52 + 0.48 + wave2);
          const dark = Math.max(0, -wave1 - 0.14);
          targetT = dark * 0.85 + 0.05;
        } else if (this.pattern === 'radiation') {
          const oasis =
            0.50 +
            0.35 * Math.sin(fx * 1.8 + t * 0.32) * Math.cos(fy * 1.7 - t * 0.27) +
            0.22 * Math.cos(fx - fy + t * 0.45);
          targetL = Math.max(0.08, oasis);
          const hazard =
            0.44 +
            0.42 * Math.sin(fx * 1.9 - t * 0.52 + 1.8) * Math.sin(fy * 1.8 + t * 0.41) +
            0.24 * Math.sin(fx + fy * 1.7 - t * 0.65);
          targetT = Math.max(0, hazard);
        } else if (this.pattern === 'cambrian') {
          const l1 = 0.44 + 0.35 * Math.sin(fx * 1.8 - t * 0.5) * Math.cos(fy * 1.2 + t * 0.3);
          const l2 = 0.18 * Math.sin(fx * 2.7 + fy * 1.9 + t * 0.7);
          targetL = Math.max(0.05, l1 + l2);
          const h1 = Math.sin(fx * 1.9 + t * 0.48) * Math.cos(fy * 1.7 + t * 0.36);
          targetT = Math.max(0, h1 * 0.65 + 0.12);
        } else {
          const p1 = Math.sin(fx * 1.1 + t * 0.35) * Math.cos(fy * 1.0 - t * 0.25);
          const p2 = Math.sin(fx * 1.8 - fy + t * 0.28) * 0.34;
          targetL = Math.max(0.08, 0.56 + 0.36 * p1 + p2 * 0.4);
          const h = Math.cos(fx * 1.8 + t * 0.31 + 1.2) * Math.sin(fy * 1.7 - t * 0.22);
          targetT = Math.max(0, h * 0.62 - 0.05);
        }

        userLight[idx] *= userDecay;
        userToxin[idx] *= userDecay;
        flowX[idx] *= flowDecay;
        flowY[idx] *= flowDecay;

        const desiredL = Math.max(0, Math.min(1.8, targetL * solarFlux + userLight[idx]));
        // Cell wall isolates interior from ambient external toxin infiltration!
        const wallBlock = 1 - wall[idx] * 0.78;
        const desiredT = Math.max(0, Math.min(1.6, targetT * stressLevel * wallBlock + userToxin[idx]));

        light[idx] += (desiredL - light[idx]) * Math.min(1, dt * 1.6);
        toxin[idx] += (desiredT - toxin[idx]) * Math.min(1, dt * 1.4);
      }
    }

    // Wall-impeded diffusion for Nutrients (traps enriched nutrients inside closed Cell Walls!)
    const tmpN = this._tmpA;
    const diffN = Math.min(0.20, dt * 0.85);
    const decayN = Math.exp(-dt * 0.028);
    // Wall-impeded diffusion for Bio-Venom (traps lethal venom inside closed Cell Wall traps!)
    const tmpV = this._tmpV;
    const diffV = Math.min(0.18, dt * 0.75);
    const decayV = Math.exp(-dt * 0.22);

    for (let y = 0; y < gh; y++) {
      const ym = (y > 0 ? y - 1 : 0) * gw;
      const y0 = y * gw;
      const yp = (y < gh - 1 ? y + 1 : gh - 1) * gw;
      for (let x = 0; x < gw; x++) {
        const xm = x > 0 ? x - 1 : 0;
        const xp = x < gw - 1 ? x + 1 : gw - 1;
        const idx = y0 + x;
        const wC = wall[idx];

        const iL = y0 + xm, iR = y0 + xp, iU = ym + x, iD = yp + x;
        // Permeability across cell wall drops to 0.08 -> real semi-permeable micro-environment!
        const pL = 1 - 0.92 * Math.max(wC, wall[iL]);
        const pR = 1 - 0.92 * Math.max(wC, wall[iR]);
        const pU = 1 - 0.92 * Math.max(wC, wall[iU]);
        const pD = 1 - 0.92 * Math.max(wC, wall[iD]);

        const cN = nutrient[idx];
        const fluxN =
          (nutrient[iL] - cN) * pL +
          (nutrient[iR] - cN) * pR +
          (nutrient[iU] - cN) * pU +
          (nutrient[iD] - cN) * pD;
        tmpN[idx] = Math.min(3.8, Math.max(0, (cN + fluxN * 0.25 * diffN) * decayN));

        const cV = venom[idx];
        const fluxV =
          (venom[iL] - cV) * pL +
          (venom[iR] - cV) * pR +
          (venom[iU] - cV) * pU +
          (venom[iD] - cV) * pD;
        const nextV = Math.min(2.4, Math.max(0, (cV + fluxV * 0.25 * diffV) * decayV));
        tmpV[idx] = nextV;
        if (nextV < 0.02) this.venomLin[idx] = 0;
      }
    }
    nutrient.set(tmpN);
    venom.set(tmpV);

    // Diffusion for user-painted toxins
    const tmpT = this._tmpB;
    const diffT = Math.min(0.18, dt * 0.7);
    for (let y = 0; y < gh; y++) {
      const ym = (y > 0 ? y - 1 : 0) * gw;
      const y0 = y * gw;
      const yp = (y < gh - 1 ? y + 1 : gh - 1) * gw;
      for (let x = 0; x < gw; x++) {
        const xm = x > 0 ? x - 1 : 0;
        const xp = x < gw - 1 ? x + 1 : gw - 1;
        const idx = y0 + x;
        const c = userToxin[idx];
        const avg = 0.25 * (userToxin[y0 + xm] + userToxin[y0 + xp] + userToxin[ym + x] + userToxin[yp + x]);
        tmpT[idx] = c + (avg - c) * diffT;
      }
    }
    userToxin.set(tmpT);

    // Retina-inspired Pheromone Diffusion/Evaporation & Extracellular Tissue/Fibril Web Condensation
    const { pherA, pherB, tissue } = this;
    const tmpPA = this._tmpPA;
    const tmpPB = this._tmpPB;
    const tmpTis = this._tmpTis;
    const diffP = Math.min(0.22, dt * 1.45);
    const evapA = Math.exp(-dt * 0.24);
    const evapB = Math.exp(-dt * 0.34);
    const diffTis = Math.min(0.08, dt * 0.32);

    for (let y = 0; y < gh; y++) {
      const ym = (y > 0 ? y - 1 : 0) * gw;
      const y0 = y * gw;
      const yp = (y < gh - 1 ? y + 1 : gh - 1) * gw;
      for (let x = 0; x < gw; x++) {
        const xm = x > 0 ? x - 1 : 0;
        const xp = x < gw - 1 ? x + 1 : gw - 1;
        const idx = y0 + x;
        const iL = y0 + xm, iR = y0 + xp, iU = ym + x, iD = yp + x;

        const cA = pherA[idx];
        const lapA = (pherA[iL] + pherA[iR] + pherA[iU] + pherA[iD]) * 0.25 - cA;
        const nA = Math.min(8.0, Math.max(0, (cA + lapA * diffP) * evapA));
        tmpPA[idx] = nA;

        const cB = pherB[idx];
        const lapB = (pherB[iL] + pherB[iR] + pherB[iU] + pherB[iD]) * 0.25 - cB;
        const nB = Math.min(8.0, Math.max(0, (cB + lapB * diffP) * evapB));
        tmpPB[idx] = nB;

        // Extracellular fibril tissue condenses along active pheromone highways & resorbs when abandoned
        const cTis = tissue[idx];
        const lapTis = (tissue[iL] + tissue[iR] + tissue[iU] + tissue[iD]) * 0.25 - cTis;
        const pTot = nA + nB;
        const pAct = pTot > 0.18 ? Math.min(1.0, (pTot - 0.18) * 0.65) : 0;
        const grow = (0.045 + 0.095 * Math.min(1.2, nutrient[idx])) * pAct * dt * 2.2;
        const resorb = (0.018 + 0.028 * (1 - pAct)) * dt * 1.6;
        tmpTis[idx] = Math.max(0, Math.min(1.0, cTis + lapTis * diffTis + grow * (1 - cTis) - resorb * cTis));
      }
    }
    pherA.set(tmpPA);
    pherB.set(tmpPB);
    tissue.set(tmpTis);
  }

  _gridIndex(wx, wy) {
    let gx = Math.floor((wx / this.worldW) * this.gw);
    let gy = Math.floor((wy / this.worldH) * this.gh);
    if (gx < 0) gx = 0;
    else if (gx >= this.gw) gx = this.gw - 1;
    if (gy < 0) gy = 0;
    else if (gy >= this.gh) gy = this.gh - 1;
    return gy * this.gw + gx;
  }

  sampleAndGrad(wx, wy, out) {
    const { gw, gh, light, nutrient, toxin, venom, venomLin, flowX, flowY } = this;
    const u = Math.max(0, Math.min(gw - 1.001, (wx / this.worldW) * gw));
    const v = Math.max(0, Math.min(gh - 1.001, (wy / this.worldH) * gh));
    const x0 = u | 0;
    const y0 = v | 0;
    const x1 = x0 + 1 < gw ? x0 + 1 : x0;
    const y1 = y0 + 1 < gh ? y0 + 1 : y0;
    const xm = x0 > 0 ? x0 - 1 : 0;
    const ym = y0 > 0 ? y0 - 1 : 0;

    const fx = u - x0;
    const fy = v - y0;
    const r0 = y0 * gw;
    const r1 = y1 * gw;
    const rm = ym * gw;

    const i00 = r0 + x0;
    const i10 = r0 + x1;
    const i01 = r1 + x0;
    const i11 = r1 + x1;

    const w00 = (1 - fx) * (1 - fy);
    const w10 = fx * (1 - fy);
    const w01 = (1 - fx) * fy;
    const w11 = fx * fy;

    out.l = light[i00] * w00 + light[i10] * w10 + light[i01] * w01 + light[i11] * w11;
    out.n = nutrient[i00] * w00 + nutrient[i10] * w10 + nutrient[i01] * w01 + nutrient[i11] * w11;
    out.t = toxin[i00] * w00 + toxin[i10] * w10 + toxin[i01] * w01 + toxin[i11] * w11;
    out.v = venom[i00] * w00 + venom[i10] * w10 + venom[i01] * w01 + venom[i11] * w11;
    out.vLin = venomLin[i00];
    out.fx = flowX[i00] * w00 + flowX[i10] * w10 + flowX[i01] * w01 + flowX[i11] * w11;
    out.fy = flowY[i00] * w00 + flowY[i10] * w10 + flowY[i01] * w01 + flowY[i11] * w11;

    out.glx = (light[i10] - light[r0 + xm]) * 0.5;
    out.gly = (light[i01] - light[rm + x0]) * 0.5;
    out.gnx = (nutrient[i10] - nutrient[r0 + xm]) * 0.5;
    out.gny = (nutrient[i01] - nutrient[rm + x0]) * 0.5;
    out.gtx = (toxin[i10] - toxin[r0 + xm]) * 0.5;
    out.gty = (toxin[i01] - toxin[rm + x0]) * 0.5;
    out.idx = i00;
  }

  addNutrient(wx, wy, amount) {
    const idx = this._gridIndex(wx, wy);
    this.nutrient[idx] = Math.min(3.8, this.nutrient[idx] + amount);
  }

  consumeNutrient(idx, amount) {
    const avail = this.nutrient[idx];
    const taken = avail < amount ? avail : amount;
    this.nutrient[idx] = avail - taken;
    return taken;
  }

  paintResource(wx, wy, radiusWorld, lightAmt, nutrientAmt) {
    this._paintCircle(wx, wy, radiusWorld, (idx, falloff) => {
      if (lightAmt) this.userLight[idx] = Math.min(1.4, this.userLight[idx] + lightAmt * falloff);
      if (nutrientAmt) this.nutrient[idx] = Math.min(3.8, this.nutrient[idx] + nutrientAmt * falloff);
      this.userToxin[idx] = Math.max(0, this.userToxin[idx] - 0.2 * falloff);
    });
  }

  paintToxin(wx, wy, radiusWorld, amount) {
    this._paintCircle(wx, wy, radiusWorld, (idx, falloff) => {
      this.userToxin[idx] = Math.min(1.5, this.userToxin[idx] + amount * falloff);
    });
  }

  paintSwirl(wx, wy, radiusWorld, vx, vy) {
    this._paintCircle(wx, wy, radiusWorld, (idx, falloff) => {
      this.flowX[idx] = Math.max(-18, Math.min(18, this.flowX[idx] + vx * falloff));
      this.flowY[idx] = Math.max(-18, Math.min(18, this.flowY[idx] + vy * falloff));
    });
  }

  _paintCircle(wx, wy, radiusWorld, fn) {
    const { gw, gh, worldW, worldH } = this;
    const cx = (wx / worldW) * gw;
    const cy = (wy / worldH) * gh;
    const rx = Math.ceil((radiusWorld / worldW) * gw);
    const ry = Math.ceil((radiusWorld / worldH) * gh);
    const r2 = radiusWorld * radiusWorld;

    const minY = Math.max(0, Math.floor(cy) - ry);
    const maxY = Math.min(gh - 1, Math.floor(cy) + ry);
    const minX = Math.max(0, Math.floor(cx) - rx);
    const maxX = Math.min(gw - 1, Math.floor(cx) + rx);

    for (let gy = minY; gy <= maxY; gy++) {
      const dwy = (gy - cy) * (worldH / gh);
      for (let gx = minX; gx <= maxX; gx++) {
        const dwx = (gx - cx) * (worldW / gw);
        const dist2 = dwx * dwx + dwy * dwy;
        if (dist2 <= r2) {
          const falloff = 1 - Math.sqrt(dist2) / radiusWorld;
          fn(gy * gw + gx, falloff * falloff);
        }
      }
    }
  }

  exportState() {
    return {
      gw: this.gw,
      gh: this.gh,
      time: this.time,
      pattern: this.pattern,
      light: new Float32Array(this.light),
      nutrient: new Float32Array(this.nutrient),
      toxin: new Float32Array(this.toxin),
      venom: new Float32Array(this.venom),
      userLight: new Float32Array(this.userLight),
      userToxin: new Float32Array(this.userToxin),
      pherA: new Float32Array(this.pherA),
      pherB: new Float32Array(this.pherB),
      tissue: new Float32Array(this.tissue),
    };
  }

  importState(snap) {
    if (!snap || !snap.light || !snap.gw || !snap.gh) return false;
    this.time = Number.isFinite(snap.time) ? snap.time : 0;
    this.pattern = snap.pattern || 'vents';
    const copyOrResample = (src, dst) => {
      if (!src) { dst.fill(0); return; }
      if (snap.gw === this.gw && snap.gh === this.gh) {
        dst.set(src);
        return;
      }
      for (let y = 0; y < this.gh; y++) {
        const sy = Math.min(snap.gh - 1, Math.floor((y / this.gh) * snap.gh));
        for (let x = 0; x < this.gw; x++) {
          const sx = Math.min(snap.gw - 1, Math.floor((x / this.gw) * snap.gw));
          dst[y * this.gw + x] = src[sy * snap.gw + sx];
        }
      }
    };
    copyOrResample(snap.light, this.light);
    copyOrResample(snap.nutrient, this.nutrient);
    copyOrResample(snap.toxin, this.toxin);
    copyOrResample(snap.venom, this.venom);
    copyOrResample(snap.userLight, this.userLight);
    copyOrResample(snap.userToxin, this.userToxin);
    copyOrResample(snap.pherA, this.pherA);
    copyOrResample(snap.pherB, this.pherB);
    copyOrResample(snap.tissue, this.tissue);
    this.venomLin.fill(0);
    this.flowX.fill(0);
    this.flowY.fill(0);
    this.wall.fill(0);
    return true;
  }
}
