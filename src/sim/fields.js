// Continuous 2D toroidal environmental fields:
// Light (solar energy), Nutrient (recycled organic matter), Toxin (environmental stress),
// and subtle fluid velocity currents.

export class EnvironmentFields {
  constructor(worldW, worldH, gw = 90, gh = 56) {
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

    // User-painted persistent modifiers (decay slowly back to natural baseline)
    this.userLight = new Float32Array(this.size);
    this.userToxin = new Float32Array(this.size);

    // Scratch buffers for diffusion
    this._tmpA = new Float32Array(this.size);
    this._tmpB = new Float32Array(this.size);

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

    // Seed initial gentle organic nutrients
    for (let y = 0; y < this.gh; y++) {
      for (let x = 0; x < this.gw; x++) {
        const idx = y * this.gw + x;
        const nx = (x / this.gw) * Math.PI * 2;
        const ny = (y / this.gh) * Math.PI * 2;
        const n = 0.25 + 0.18 * Math.sin(nx * 2 + 0.7) * Math.cos(ny * 2 - 0.4);
        this.nutrient[idx] = pattern === 'cambrian' ? n * 1.65 : n;
      }
    }
    this.step(0.016, { solarFlux: 1.0, solarDrift: 0.4, stressLevel: 0.4 });
  }

  // Smoothly switch external climate regime without wiping existing organic nutrients
  setPattern(pattern = 'vents') {
    this.pattern = pattern;
  }

  step(dt, config) {
    const { gw, gh, light, nutrient, toxin, userLight, userToxin, flowX, flowY } = this;
    const drift = config.solarDrift ?? 0.45;
    const solarFlux = config.solarFlux ?? 1.0;
    const stressLevel = config.stressLevel ?? 0.42;
    this.time += dt * (0.22 + drift * 0.95);
    const t = this.time;

    // 1. Update natural Light & Toxin targets + decay user paint & flows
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
          // Sweeping diagonal sunlight bands with moving dark troughs
          const wave1 = Math.sin(fx * 1.0 - t * 0.85 + Math.sin(fy + t * 0.2) * 0.55);
          const wave2 = Math.cos(fy * 1.0 + t * 0.35) * 0.25;
          targetL = Math.max(0.04, (wave1 * 0.52 + 0.48 + wave2));
          // Toxin lingers in the dark trough opposite the light band
          const dark = Math.max(0, -wave1 - 0.15);
          targetT = dark * 0.85 + 0.05;
        } else if (this.pattern === 'radiation') {
          // Bright oases surrounded by wandering high-stress fronts
          const oasis =
            0.5 +
            0.35 * Math.sin(fx * 2.0 + t * 0.32) * Math.cos(fy * 2.0 - t * 0.27) +
            0.22 * Math.cos(fx - fy + t * 0.45);
          targetL = Math.max(0.08, oasis);
          const hazard =
            0.42 +
            0.42 * Math.sin(fx * 2.0 - t * 0.52 + 1.8) * Math.sin(fy * 2.0 + t * 0.41) +
            0.25 * Math.sin(fx + fy * 2.0 - t * 0.65);
          targetT = Math.max(0, hazard);
        } else if (this.pattern === 'cambrian') {
          // Patchy dimmer light, moderate roving hazard pockets
          const l1 = 0.42 + 0.35 * Math.sin(fx * 2.0 - t * 0.5) * Math.cos(fy * 1.0 + t * 0.3);
          const l2 = 0.18 * Math.sin(fx * 3.0 + fy * 2.0 + t * 0.7);
          targetL = Math.max(0.05, l1 + l2);
          const h1 = Math.sin(fx * 2.0 + t * 0.48) * Math.cos(fy * 2.0 + t * 0.36);
          targetT = Math.max(0, h1 * 0.65 + 0.12);
        } else {
          // 'vents': Warm organic moving pools + gentle hazard pockets
          const p1 = Math.sin(fx * 1.0 + t * 0.35) * Math.cos(fy * 1.0 - t * 0.25);
          const p2 = Math.sin(fx * 2.0 - fy + t * 0.28) * 0.35;
          targetL = Math.max(0.08, 0.56 + 0.36 * p1 + p2 * 0.4);
          const h = Math.cos(fx * 2.0 + t * 0.31 + 1.2) * Math.sin(fy * 2.0 - t * 0.22);
          targetT = Math.max(0, h * 0.62 - 0.05);
        }

        userLight[idx] *= userDecay;
        userToxin[idx] *= userDecay;
        flowX[idx] *= flowDecay;
        flowY[idx] *= flowDecay;

        const desiredL = Math.max(0, Math.min(1.8, targetL * solarFlux + userLight[idx]));
        const desiredT = Math.max(0, Math.min(1.6, targetT * stressLevel + userToxin[idx]));

        light[idx] += (desiredL - light[idx]) * Math.min(1, dt * 1.6);
        toxin[idx] += (desiredT - toxin[idx]) * Math.min(1, dt * 1.4);
      }
    }

    // 2. Diffuse nutrients & gentle decay (conservation-friendly slow dissipation)
    const tmp = this._tmpA;
    const diffN = Math.min(0.22, dt * 0.9);
    const decayN = Math.exp(-dt * 0.032);
    for (let y = 0; y < gh; y++) {
      const ym = ((y - 1 + gh) % gh) * gw;
      const y0 = y * gw;
      const yp = ((y + 1) % gh) * gw;
      for (let x = 0; x < gw; x++) {
        const xm = (x - 1 + gw) % gw;
        const xp = (x + 1) % gw;
        const c = nutrient[y0 + x];
        const avg = 0.25 * (nutrient[y0 + xm] + nutrient[y0 + xp] + nutrient[ym + x] + nutrient[yp + x]);
        tmp[y0 + x] = Math.min(2.2, (c + (avg - c) * diffN) * decayN);
      }
    }
    nutrient.set(tmp);

    // 3. Mild diffusion of user-painted toxins for organic spread
    const tmpT = this._tmpB;
    const diffT = Math.min(0.18, dt * 0.7);
    for (let y = 0; y < gh; y++) {
      const ym = ((y - 1 + gh) % gh) * gw;
      const y0 = y * gw;
      const yp = ((y + 1) % gh) * gw;
      for (let x = 0; x < gw; x++) {
        const xm = (x - 1 + gw) % gw;
        const xp = (x + 1) % gw;
        const c = userToxin[y0 + x];
        const avg = 0.25 * (userToxin[y0 + xm] + userToxin[y0 + xp] + userToxin[ym + x] + userToxin[yp + x]);
        tmpT[y0 + x] = c + (avg - c) * diffT;
      }
    }
    userToxin.set(tmpT);
  }

  // Fast index lookup with wrap
  _gridIndex(wx, wy) {
    const gx = Math.floor((wx / this.worldW) * this.gw);
    const gy = Math.floor((wy / this.worldH) * this.gh);
    const x = ((gx % this.gw) + this.gw) % this.gw;
    const y = ((gy % this.gh) + this.gh) % this.gh;
    return y * this.gw + x;
  }

  // Bilinear sample + central-difference gradient packed into an out object (zero alloc)
  sampleAndGrad(wx, wy, out) {
    const { gw, gh, light, nutrient, toxin, flowX, flowY } = this;
    const u = ((wx / this.worldW) * gw % gw + gw) % gw;
    const v = ((wy / this.worldH) * gh % gh + gh) % gh;
    const x0 = u | 0;
    const y0 = v | 0;
    const x1 = (x0 + 1) % gw;
    const y1 = (y0 + 1) % gh;
    const xm = (x0 - 1 + gw) % gw;
    const ym = (y0 - 1 + gh) % gh;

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
    out.fx = flowX[i00] * w00 + flowX[i10] * w10 + flowX[i01] * w01 + flowX[i11] * w11;
    out.fy = flowY[i00] * w00 + flowY[i10] * w10 + flowY[i01] * w01 + flowY[i11] * w11;

    // Central difference gradients at (x0, y0)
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
    this.nutrient[idx] = Math.min(2.4, this.nutrient[idx] + amount);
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
      if (nutrientAmt) this.nutrient[idx] = Math.min(2.4, this.nutrient[idx] + nutrientAmt * falloff);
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
    const r2 = (radiusWorld * radiusWorld);

    for (let dy = -ry; dy <= ry; dy++) {
      const gy = ((Math.floor(cy) + dy) % gh + gh) % gh;
      const dwy = dy * (worldH / gh);
      for (let dx = -rx; dx <= rx; dx++) {
        const gx = ((Math.floor(cx) + dx) % gw + gw) % gw;
        const dwx = dx * (worldW / gw);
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
      userLight: new Float32Array(this.userLight),
      userToxin: new Float32Array(this.userToxin),
    };
  }

  importState(snap) {
    if (!snap || snap.gw !== this.gw || snap.gh !== this.gh) return false;
    this.time = Number.isFinite(snap.time) ? snap.time : 0;
    this.pattern = snap.pattern || 'vents';
    this.light.set(snap.light);
    this.nutrient.set(snap.nutrient);
    this.toxin.set(snap.toxin);
    this.userLight.set(snap.userLight);
    this.userToxin.set(snap.userToxin);
    this.flowX.fill(0);
    this.flowY.fill(0);
    return true;
  }
}
