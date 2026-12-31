// Crisp Pixel-First Bounded Biosphere Renderer (ZERO repeating wallpaper tiling!)
// Features: studio petri-dish boundary frame, 12-hue bioluminescence, color-tinted bonds,
// live bioelectric neural sparks, visible umbilical embryo cords, and Retina organism microscope.

import {
  BOND_AXON,
  BOND_MUSCLE,
  BOND_SPRING,
  MAX_BONDS,
  MAX_CELLS,
  T_FANG,
  T_LEECH,
  T_NEURON,
  T_SENSOR,
  VES_TOXIN,
  VES_VENOM,
  VES_NUTRIENT,
  GOAL_REPLICATE,
  GOAL_PROTECT,
  MORPH_BILATERAL,
  MORPH_SEGMENTED,
} from '../sim/engine.js?v=13';

export class PixelRenderer {
  constructor(canvas, engine) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.engine = engine;

    // Offscreen environmental field buffer
    this.fieldCanvas = document.createElement('canvas');
    this.fieldCanvas.width = engine.fields.gw;
    this.fieldCanvas.height = engine.fields.gh;
    this.fieldCtx = this.fieldCanvas.getContext('2d');
    this.fieldImg = this.fieldCtx.createImageData(engine.fields.gw, engine.fields.gh);

    // 12-hue full-spectrum bioluminescent glow sprites & tinted bond palettes
    this.glowSprites = { dark: [], light: [] };
    this.bondColors = { dark: [], light: [] };
    for (let b = 0; b < 12; b++) {
      const deg = b * 30 + 15;
      const [dr, dg, db] = hueToRgb(deg, 0.94, 0.62);
      const [lr, lg, lb] = hueToRgb(deg, 0.80, 0.46);
      this.glowSprites.dark.push(this._makeGlowSprite(dr, dg, db, 0.15));
      this.glowSprites.light.push(this._makeGlowSprite(lr, lg, lb, 0.10));
      this.bondColors.dark.push(`rgba(${dr},${dg},${db},0.62)`);
      this.bondColors.light.push(`rgba(${lr},${lg},${lb},0.50)`);
    }

    // Bounded camera state
    this.camX = engine.worldW * 0.5;
    this.camY = engine.worldH * 0.5;
    this.targetCamX = this.camX;
    this.targetCamY = this.camY;
    this.zoom = 1.0;
    this.targetZoom = 1.0;

    this.options = {
      showFields: true,
      showBonds: true,
      showHalos: false,
      lightMode: false,
    };

    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.vpW = window.innerWidth;
    this.vpH = window.innerHeight;
    this.baseScale = 1;
    this.animTime = 0;

    this.pointer = { active: false, sx: 0, sy: 0, radiusWorld: 22, tool: 'inspect' };

    this.resize();
  }

  _makeGlowSprite(r, g, b, peakAlpha) {
    const size = 48;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    const half = size * 0.5;
    const grad = gctx.createRadialGradient(half, half, 1, half, half, half);
    grad.addColorStop(0, `rgba(${r},${g},${b},${peakAlpha})`);
    grad.addColorStop(0.45, `rgba(${r},${g},${b},${peakAlpha * 0.36})`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, size, size);
    return c;
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.vpW = window.innerWidth;
    this.vpH = window.innerHeight;
    this.canvas.width = Math.round(this.vpW * this.dpr);
    this.canvas.height = Math.round(this.vpH * this.dpr);
    this.canvas.style.width = `${this.vpW}px`;
    this.canvas.style.height = `${this.vpH}px`;

    // Balanced default scale: fits comfortably with lush detail; zooming out cleanly reveals the full bounded dish!
    const areaScale = Math.sqrt((this.vpW * this.vpH) / (this.engine.worldW * this.engine.worldH));
    this.baseScale = Math.max(1.35, areaScale * 0.96);
  }

  getScale() {
    return this.baseScale * this.zoom;
  }

  screenToWorld(sx, sy) {
    const scale = this.getScale();
    return {
      x: this.camX + (sx - this.vpW * 0.5) / scale,
      y: this.camY + (sy - this.vpH * 0.5) / scale,
    };
  }

  _clampCamera() {
    const W = this.engine.worldW;
    const H = this.engine.worldH;
    const padX = Math.max(30, W * 0.14);
    const padY = Math.max(30, H * 0.14);
    this.targetCamX = Math.max(-padX, Math.min(W + padX, this.targetCamX));
    this.targetCamY = Math.max(-padY, Math.min(H + padY, this.targetCamY));
    this.camX = Math.max(-padX, Math.min(W + padX, this.camX));
    this.camY = Math.max(-padY, Math.min(H + padY, this.camY));
  }

  panByScreen(dsx, dsy) {
    const scale = this.getScale();
    this.targetCamX -= dsx / scale;
    this.targetCamY -= dsy / scale;
    this.camX = this.targetCamX;
    this.camY = this.targetCamY;
    this._clampCamera();
  }

  zoomAt(factor, sx, sy) {
    const before = this.screenToWorld(sx, sy);
    this.targetZoom = Math.max(0.45, Math.min(9.5, this.targetZoom * factor));
    this.zoom = this.targetZoom;
    const scale = this.getScale();
    this.targetCamX = before.x - (sx - this.vpW * 0.5) / scale;
    this.targetCamY = before.y - (sy - this.vpH * 0.5) / scale;
    this.camX = this.targetCamX;
    this.camY = this.targetCamY;
    this._clampCamera();
  }

  stepZoom(factor) {
    this.targetZoom = Math.max(0.45, Math.min(9.5, this.targetZoom * factor));
  }

  focusWorld(wx, wy, desiredZoom = null) {
    this.targetCamX = wx;
    this.targetCamY = wy;
    if (desiredZoom !== null) {
      this.targetZoom = Math.max(0.45, Math.min(9.5, desiredZoom));
    }
  }

  resetCamera() {
    this.targetCamX = this.engine.worldW * 0.5;
    this.targetCamY = this.engine.worldH * 0.5;
    this.targetZoom = 1.0;
  }

  exportCamera() {
    return {
      camX: this.targetCamX,
      camY: this.targetCamY,
      zoom: this.targetZoom,
      options: { ...this.options },
    };
  }

  importCamera(cam) {
    if (!cam) return;
    if (Number.isFinite(cam.camX)) this.camX = this.targetCamX = cam.camX;
    if (Number.isFinite(cam.camY)) this.camY = this.targetCamY = cam.camY;
    if (Number.isFinite(cam.zoom)) this.zoom = this.targetZoom = Math.max(0.45, Math.min(9.5, cam.zoom));
    if (cam.options) this.options = { ...this.options, ...cam.options };
    this._clampCamera();
  }

  _updateCameraSmooth() {
    this.camX += (this.targetCamX - this.camX) * 0.14;
    this.camY += (this.targetCamY - this.camY) * 0.14;
    this.zoom += (this.targetZoom - this.zoom) * 0.16;
  }

  _updateFieldTexture() {
    const { fields } = this.engine;
    const { gw, gh, light, nutrient, toxin, venom, pherA, pherB, tissue } = fields;
    if (this.fieldCanvas.width !== gw || this.fieldCanvas.height !== gh) {
      this.fieldCanvas.width = gw;
      this.fieldCanvas.height = gh;
      this.fieldImg = this.fieldCtx.createImageData(gw, gh);
    }
    const data = this.fieldImg.data;
    const lightMode = this.options.lightMode;

    // Retina-inspired optical relief height-field & Beer-Lambert wet-specimen / bioluminescent darkfield shading!
    for (let y = 0; y < gh; y++) {
      const ym = (y > 0 ? y - 1 : 0) * gw;
      const y0 = y * gw;
      const yp = (y < gh - 1 ? y + 1 : gh - 1) * gw;
      for (let x = 0; x < gw; x++) {
        const xm = x > 0 ? x - 1 : 0;
        const xp = x < gw - 1 ? x + 1 : gw - 1;
        const i = y0 + x;

        const l = Math.min(1.45, light[i]);
        const n = Math.min(2.2, nutrient[i]);
        const t = Math.min(1.35, toxin[i]);
        const v = Math.min(1.8, venom ? venom[i] : 0);
        const pa = pherA ? pherA[i] : 0;
        const pb = pherB ? pherB[i] : 0;
        const tis = tissue ? tissue[i] : 0;

        // Height-field relief (oblique directional light from top-left like Retina's photograph shader)
        const hC = 0.34 * Math.log(1 + pa + pb) + tis * 0.95 + n * 0.16;
        const iTL = ym + xm, iBR = yp + xp, iTR = ym + xp, iBL = yp + xm;
        const hTL = 0.34 * Math.log(1 + (pherA ? pherA[iTL] + pherB[iTL] : 0)) + (tissue ? tissue[iTL] * 0.95 : 0);
        const hBR = 0.34 * Math.log(1 + (pherA ? pherA[iBR] + pherB[iBR] : 0)) + (tissue ? tissue[iBR] * 0.95 : 0);
        const hTR = 0.34 * Math.log(1 + (pherA ? pherA[iTR] + pherB[iTR] : 0)) + (tissue ? tissue[iTR] * 0.95 : 0);
        const hBL = 0.34 * Math.log(1 + (pherA ? pherA[iBL] + pherB[iBL] : 0)) + (tissue ? tissue[iBL] * 0.95 : 0);
        const high = hBR - hTL;
        const ridge = hC - 0.25 * (hTL + hBR + hTR + hBL);
        const relief = Math.max(-0.22, Math.min(0.28, high * 0.42 + ridge * 0.55));
        const sheen = hC > 0.18 && relief > 0.02 ? Math.min(1.0, relief * 3.8) : 0;

        let r, g, b;
        if (lightMode) {
          // Retina warm backlit agar plate + Beer-Lambert exponential transmittance (carbon ink + iron-oxide red + wet amber sheen)
          const bgR = 250 + l * 5 - n * 6;
          const bgG = 243 + l * 4 - n * 2;
          const bgB = 224 + l * 2 - t * 14;
          const soot = 0.32 * Math.log(1 + pa) + 0.72 * tis + 0.12 * n;
          const iron = 0.38 * Math.log(1 + pb) + 0.45 * v + 0.28 * t;
          const dR = 1.05 * soot + 0.42 * iron;
          const dG = 1.08 * soot + 1.48 * iron;
          const dB = 0.98 * soot + 1.95 * iron;
          r = 12 + (bgR - 12) * Math.exp(-dR) + relief * 115 + sheen * 42;
          g = 10 + (bgG - 10) * Math.exp(-dG) + relief * 88 + sheen * 32;
          b = 11 + (bgB - 11) * Math.exp(-dB) + relief * 58 + sheen * 18;
        } else {
          // Deep-sea bioluminescent darkfield microscopy: glowing cyan-emerald foraging highways + crimson-amber alarm veins + 3D pearlescent fibril web!
          const pAVis = Math.log(1 + pa * 1.4);
          const pBVis = Math.log(1 + pb * 1.5);
          r = 4 + l * 13 + t * 28 + v * 28 + pBVis * 58 + tis * 28 + relief * 95 + sheen * 68;
          g = 7 + l * 15 + n * 15 + v * 42 + pAVis * 48 + pBVis * 22 + tis * 44 + relief * 110 + sheen * 56;
          b = 14 + l * 14 + n * 18 + t * 18 + pAVis * 62 + pBVis * 18 + tis * 56 + relief * 90 + sheen * 34;
        }

        const o = i * 4;
        data[o] = r < 0 ? 0 : r > 255 ? 255 : r | 0;
        data[o + 1] = g < 0 ? 0 : g > 255 ? 255 : g | 0;
        data[o + 2] = b < 0 ? 0 : b > 255 ? 255 : b | 0;
        data[o + 3] = 255;
      }
    }
    this.fieldCtx.putImageData(this.fieldImg, 0, 0);
  }

  render(analyzer, selectedInfo = null) {
    this._updateCameraSmooth();
    this.animTime += 0.025;

    const ctx = this.ctx;
    const eng = this.engine;
    const W = eng.worldW;
    const H = eng.worldH;
    const scale = this.getScale();
    const lightMode = this.options.lightMode;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. Quiet Studio Void outside the bounded biosphere dish
    ctx.fillStyle = lightMode ? '#E8EBF0' : '#04060A';
    ctx.fillRect(0, 0, this.vpW, this.vpH);

    const vpCX = this.vpW * 0.5;
    const vpCY = this.vpH * 0.5;
    const camX = this.camX;
    const camY = this.camY;

    // Habitat screen rect (SINGLE real bounded world — zero repetition!)
    const wx0 = vpCX + (0 - camX) * scale;
    const wy0 = vpCY + (0 - camY) * scale;
    const ww = W * scale;
    const wh = H * scale;
    const dishR = Math.min(20, Math.max(6, scale * 4.5));

    // Clip cleanly inside the rounded habitat dish
    ctx.save();
    roundedRectPath(ctx, wx0, wy0, ww, wh, dishR);
    ctx.clip();

    // 2. Environmental Fields Substrate
    if (this.options.showFields) {
      this._updateFieldTexture();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'low';
      ctx.drawImage(this.fieldCanvas, wx0, wy0, ww, wh);
    } else {
      ctx.fillStyle = lightMode ? '#F4F5F8' : '#07090F';
      ctx.fillRect(wx0, wy0, ww, wh);
    }

    // Subtle scientific calibration grid when zoomed in
    if (this.zoom > 1.55) {
      const gridAlpha = Math.min(0.065, (this.zoom - 1.55) * 0.022);
      ctx.strokeStyle = lightMode
        ? `rgba(15, 23, 42, ${gridAlpha})`
        : `rgba(255, 255, 255, ${gridAlpha})`;
      ctx.lineWidth = 1;
      const step = 12 * scale;
      const startX = wx0 + Math.max(0, Math.floor((0 - wx0) / step)) * step;
      const startY = wy0 + Math.max(0, Math.floor((0 - wy0) / step)) * step;
      const endX = Math.min(this.vpW, wx0 + ww);
      const endY = Math.min(this.vpH, wy0 + wh);
      ctx.beginPath();
      for (let x = startX; x < endX; x += step) {
        const px = Math.round(x) + 0.5;
        ctx.moveTo(px, Math.max(0, wy0));
        ctx.lineTo(px, endY);
      }
      for (let y = startY; y < endY; y += step) {
        const py = Math.round(y) + 0.5;
        ctx.moveTo(Math.max(0, wx0), py);
        ctx.lineTo(endX, py);
      }
      ctx.stroke();
    }

    const margin = 24;

    // 3. Tight, clean 12-Hue Bioluminescent Aura (zero muddy haze overlap in dense colonies)
    const sprites = lightMode ? this.glowSprites.light : this.glowSprites.dark;
    const auraSize = Math.max(8, scale * 3.0);
    const halfAura = auraSize * 0.5;

    for (let i = 0; i < MAX_CELLS; i++) {
      if (!eng.alive[i] || eng.bondCount[i] === 0) continue;
      const sx = vpCX + (eng.x[i] - camX) * scale;
      const sy = vpCY + (eng.y[i] - camY) * scale;
      if (sx < -halfAura || sx > this.vpW + halfAura || sy < -halfAura || sy > this.vpH + halfAura) continue;
      ctx.drawImage(sprites[eng.getCellHueBucket(i)], sx - halfAura, sy - halfAura, auraSize, auraSize);
    }

    // 3.5 Zero-Glitch Sovereign Cell-Membrane Bilayer Hulls (Andrew Convex Hull + slot-reuse & span guards!)
    if (eng._bodyStats && eng._bodyStats.length > 0) {
      for (let bIdx = 0; bIdx < eng._bodyStats.length; bIdx++) {
        const b = eng._bodyStats[bIdx];
        if (b.count < 4) continue;

        // Strictly validate live membership (eliminates dead-cell / reused-slot cross-map flashes!)
        const mems = b.members;
        let lcx = 0, lcy = 0, validN = 0;
        for (let m = 0; m < mems.length; m++) {
          const ci = mems[m];
          if (eng.alive[ci] && eng.bodyId[ci] === b.id) {
            lcx += eng.x[ci];
            lcy += eng.y[ci];
            validN++;
          }
        }
        if (validN < 3) continue;
        lcx /= validN;
        lcy /= validN;

        const maxMemWorld = Math.max(10.5, Math.sqrt(validN) * 4.4);
        const maxMemWorld2 = maxMemWorld * maxMemWorld;
        const scx = vpCX + (lcx - camX) * scale;
        const scy = vpCY + (lcy - camY) * scale;
        const sr = maxMemWorld * scale;
        if (scx < -sr - margin || scx > this.vpW + sr + margin || scy < -sr - margin || scy > this.vpH + sr + margin) continue;

        const pts = [];
        for (let m = 0; m < mems.length; m++) {
          const ci = mems[m];
          if (!eng.alive[ci] || eng.bodyId[ci] !== b.id) continue;
          const dx = eng.x[ci] - lcx;
          const dy = eng.y[ci] - lcy;
          if (dx * dx + dy * dy > maxMemWorld2) continue;
          pts.push({ x: vpCX + (eng.x[ci] - camX) * scale, y: vpCY + (eng.y[ci] - camY) * scale });
        }
        if (pts.length < 3) continue;

        // Andrew's Monotone Chain Convex Hull (zero self-intersection, zero radial star spikes)
        pts.sort((a, c) => (a.x !== c.x ? a.x - c.x : a.y - c.y));
        const lower = [];
        for (let k = 0; k < pts.length; k++) {
          const p = pts[k];
          while (lower.length >= 2) {
            const o = lower[lower.length - 2];
            const a = lower[lower.length - 1];
            if ((a.x - o.x) * (p.y - o.y) - (a.y - o.y) * (p.x - o.x) <= 0) lower.pop();
            else break;
          }
          lower.push(p);
        }
        const upper = [];
        for (let k = pts.length - 1; k >= 0; k--) {
          const p = pts[k];
          while (upper.length >= 2) {
            const o = upper[upper.length - 2];
            const a = upper[upper.length - 1];
            if ((a.x - o.x) * (p.y - o.y) - (a.y - o.y) * (p.x - o.x) <= 0) upper.pop();
            else break;
          }
          upper.push(p);
        }
        lower.pop();
        upper.pop();
        const hull = lower.concat(upper);
        if (hull.length < 3) continue;

        // Max-edge circuit breaker: never draw a stretched polygon across torn/distant fragments
        const maxEdgePx2 = Math.pow(maxMemWorld * 1.45 * scale, 2);
        let hullBroken = false;
        const pad = Math.max(2.2, scale * 1.12);
        const padded = new Array(hull.length);
        for (let k = 0; k < hull.length; k++) {
          const cur = hull[k];
          const nxt = hull[(k + 1) % hull.length];
          const ex = nxt.x - cur.x;
          const ey = nxt.y - cur.y;
          if (ex * ex + ey * ey > maxEdgePx2) { hullBroken = true; break; }
          const vx = cur.x - scx;
          const vy = cur.y - scy;
          const vl = Math.hypot(vx, vy) || 1;
          padded[k] = { x: cur.x + (vx / vl) * pad, y: cur.y + (vy / vl) * pad };
        }
        if (hullBroken) continue;

        ctx.beginPath();
        const nH = padded.length;
        ctx.moveTo((padded[nH - 1].x + padded[0].x) * 0.5, (padded[nH - 1].y + padded[0].y) * 0.5);
        for (let k = 0; k < nH; k++) {
          const cur = padded[k];
          const nxt = padded[(k + 1) % nH];
          ctx.quadraticCurveTo(cur.x, cur.y, (cur.x + nxt.x) * 0.5, (cur.y + nxt.y) * 0.5);
        }
        ctx.closePath();

        if (b.goal === GOAL_PROTECT) {
          ctx.fillStyle = lightMode ? 'rgba(245, 158, 11, 0.08)' : 'rgba(251, 146, 60, 0.09)';
          ctx.strokeStyle = lightMode ? 'rgba(217, 119, 6, 0.64)' : 'rgba(251, 191, 36, 0.66)';
        } else if (b.goal === GOAL_REPLICATE) {
          ctx.fillStyle = lightMode ? 'rgba(16, 185, 129, 0.07)' : 'rgba(52, 211, 153, 0.08)';
          ctx.strokeStyle = lightMode ? 'rgba(5, 150, 105, 0.58)' : 'rgba(52, 211, 153, 0.62)';
        } else {
          ctx.fillStyle = lightMode ? 'rgba(71, 85, 105, 0.06)' : 'rgba(148, 163, 184, 0.07)';
          ctx.strokeStyle = lightMode ? 'rgba(100, 116, 139, 0.42)' : 'rgba(148, 163, 184, 0.40)';
        }
        ctx.fill();
        ctx.lineWidth = Math.max(1.1, Math.min(2.4, scale * 0.28));
        ctx.stroke();

        // Intracellular Neural-Ganglia Bus: illuminates multi-neuron brains (>= 2 neurons) scaling with collective intelligence!
        if (b.hasGenome && b.neuronCount >= 2 && scale >= 1.25) {
          const nPts = [];
          for (let m = 0; m < mems.length; m++) {
            const ci = mems[m];
            if (eng.alive[ci] && eng.bodyId[ci] === b.id && eng.type[ci] === T_NEURON) {
              nPts.push(ci);
            }
          }
          if (nPts.length >= 2) {
            const glowA = Math.min(0.88, 0.34 + nPts.length * 0.08);
            ctx.strokeStyle = lightMode
              ? `rgba(124, 58, 237, ${glowA.toFixed(2)})`
              : `rgba(216, 180, 254, ${glowA.toFixed(2)})`;
            ctx.lineWidth = Math.max(0.9, Math.min(2.0, scale * 0.22));
            ctx.beginPath();
            for (let k = 0; k < nPts.length - 1; k++) {
              const a = nPts[k], c = nPts[k + 1];
              const dx = eng.x[c] - eng.x[a], dy = eng.y[c] - eng.y[a];
              if (dx * dx + dy * dy > maxMemWorld2 * 1.8) continue;
              ctx.moveTo(vpCX + (eng.x[a] - camX) * scale, vpCY + (eng.y[a] - camY) * scale);
              ctx.lineTo(vpCX + (eng.x[c] - camX) * scale, vpCY + (eng.y[c] - camY) * scale);
            }
            ctx.stroke();
          }
        }

        // Subtle anterior polarity indicator on complex elongated/bilateral multi-neuron animals
        if (b.hasGenome && b.neuronCount >= 2 && (b.morph === MORPH_BILATERAL || b.morph === MORPH_SEGMENTED) && scale >= 1.5) {
          const tipX = scx + b.axisX * (Math.min(maxMemWorld * 0.72, b.radius) * scale);
          const tipY = scy + b.axisY * (Math.min(maxMemWorld * 0.72, b.radius) * scale);
          const w = Math.max(2.2, scale * 0.52);
          ctx.strokeStyle = lightMode ? 'rgba(124, 58, 237, 0.55)' : 'rgba(196, 181, 253, 0.62)';
          ctx.lineWidth = Math.max(1.0, scale * 0.2);
          ctx.beginPath();
          ctx.moveTo(tipX - b.axisX * w - b.axisY * w * 0.7, tipY - b.axisY * w + b.axisX * w * 0.7);
          ctx.lineTo(tipX, tipY);
          ctx.lineTo(tipX - b.axisX * w + b.axisY * w * 0.7, tipY - b.axisY * w - b.axisX * w * 0.7);
          ctx.stroke();
        }
      }
    }

    // 4. Optional Emergent Macro-Body Contour Halos
    if (this.options.showHalos && analyzer?.latest?.topAssemblies) {
      const bodies = analyzer.latest.topAssemblies;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      for (let k = 0; k < bodies.length; k++) {
        const b = bodies[k];
        const sx = vpCX + (b.cx - camX) * scale;
        const sy = vpCY + (b.cy - camY) * scale;
        const sr = b.radius * scale;
        if (sx < -sr || sx > this.vpW + sr || sy < -sr || sy > this.vpH + sr) continue;
        ctx.strokeStyle = b.hasBrain
          ? (lightMode ? 'rgba(191, 90, 242, 0.55)' : 'rgba(218, 130, 255, 0.52)')
          : (lightMode ? 'rgba(15, 23, 42, 0.22)' : 'rgba(255, 255, 255, 0.22)');
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    // 5. Kinetic Motion Trails for fast swimming / predatory cells
    ctx.lineWidth = Math.max(1, scale * 0.42);
    ctx.lineCap = 'square';
    for (let i = 0; i < MAX_CELLS; i++) {
      if (!eng.alive[i]) continue;
      const spd2 = eng.vx[i] * eng.vx[i] + eng.vy[i] * eng.vy[i];
      if (spd2 < 14) continue;
      const sx = vpCX + (eng.x[i] - camX) * scale;
      const sy = vpCY + (eng.y[i] - camY) * scale;
      if (sx < -margin || sx > this.vpW + margin || sy < -margin || sy > this.vpH + margin) continue;
      const rgb = eng.getCellRGB(i, lightMode);
      const alpha = Math.min(0.32, (Math.sqrt(spd2) - 3.5) * 0.032);
      ctx.strokeStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - eng.vx[i] * 0.16 * scale, sy - eng.vy[i] * 0.16 * scale);
      ctx.stroke();
    }

    // 6. Functional Bond Filaments (Collagen, Contractile Muscle, Coiled Catapult Spring, High-Speed Axon, Umbilical)
    if (this.options.showBonds) {
      ctx.lineWidth = Math.max(1.1, Math.min(2.3, scale * 0.25));
      const buckets = Array.from({ length: 12 }, () => []);
      const muscleRelaxed = [];
      const muscleFlexed = [];
      const springSegs = []; // [x1, y1, x2, y2, charge]
      const axonSegs = [];
      const energyPulses = [];
      const neuralSparks = [];
      const umbilicalSegs = [];
      const phase = this.animTime % 1;
      const neuralPhase = (this.animTime * 2.4) % 1;

      for (let i = 0; i < MAX_CELLS; i++) {
        if (!eng.alive[i] || eng.bondCount[i] === 0) continue;
        const sxi = vpCX + (eng.x[i] - camX) * scale;
        const syi = vpCY + (eng.y[i] - camY) * scale;
        if (sxi < -margin || sxi > this.vpW + margin || syi < -margin || syi > this.vpH + margin) continue;

        const base = i * MAX_BONDS;
        const segs = buckets[eng.getCellHueBucket(i)];
        const ti = eng.type[i];

        for (let b = 0; b < MAX_BONDS; b++) {
          const j = eng.bondPeer[base + b];
          if (j < 0 || j <= i || !eng.alive[j]) continue;

          // Ironclad distance guard: NEVER draw any line longer than 10 world units!
          const bdxw = eng.x[j] - eng.x[i];
          const bdyw = eng.y[j] - eng.y[i];
          if (bdxw * bdxw + bdyw * bdyw > 100) continue;

          const sxj = vpCX + (eng.x[j] - camX) * scale;
          const syj = vpCY + (eng.y[j] - camY) * scale;
          const isUmbilical = eng.umbilicalParent[i] === j || eng.umbilicalParent[j] === i;
          const kind = eng.bondKind[base + b];

          if (isUmbilical) {
            umbilicalSegs.push(sxi, syi, sxj, syj);
          } else if (kind === BOND_MUSCLE) {
            const drv = eng.bondCharge[base + b];
            if (drv > 0.20) muscleFlexed.push(sxi, syi, sxj, syj);
            else muscleRelaxed.push(sxi, syi, sxj, syj);
          } else if (kind === BOND_SPRING) {
            springSegs.push(sxi, syi, sxj, syj, eng.bondCharge[base + b]);
          } else if (kind === BOND_AXON) {
            axonSegs.push(sxi, syi, sxj, syj);
          } else {
            segs.push(sxi, syi, sxj, syj);
          }

          // Subtle micro-pulses ONLY when zoomed in close (prevents zoomed-out flickering noise!)
          const tj = eng.type[j];
          if (scale >= 4.2) {
            if (kind === BOND_AXON && (Math.abs(eng.sigA[i]) > 0.18 || Math.abs(eng.sigA[j]) > 0.18)) {
              neuralSparks.push(
                sxi + (sxj - sxi) * neuralPhase,
                syi + (syj - syi) * neuralPhase
              );
            } else if ((ti === T_SENSOR || ti === T_NEURON) && Math.abs(eng.sigA[i]) > 0.35) {
              neuralSparks.push(
                sxi + (sxj - sxi) * neuralPhase,
                syi + (syj - syi) * neuralPhase
              );
            } else if ((tj === T_SENSOR || tj === T_NEURON) && Math.abs(eng.sigA[j]) > 0.35) {
              neuralSparks.push(
                sxj + (sxi - sxj) * neuralPhase,
                syj + (syi - syj) * neuralPhase
              );
            } else {
              const eDiff = eng.energy[i] - eng.energy[j];
              if (Math.abs(eDiff) > 0.18) {
                const t = eDiff > 0 ? phase : 1 - phase;
                energyPulses.push(sxi + (sxj - sxi) * t, syi + (syj - syi) * t);
              }
            }
          }
        }
      }

      const palette = lightMode ? this.bondColors.light : this.bondColors.dark;
      for (let b = 0; b < 12; b++) {
        const segs = buckets[b];
        if (segs.length === 0) continue;
        ctx.strokeStyle = palette[b];
        ctx.beginPath();
        for (let k = 0; k < segs.length; k += 4) {
          ctx.moveTo(segs[k], segs[k + 1]);
          ctx.lineTo(segs[k + 2], segs[k + 3]);
        }
        ctx.stroke();
      }

      // Contractile Muscle Fibers (warm coral-amber, visibly thicker when flexed!)
      if (muscleRelaxed.length > 0) {
        ctx.strokeStyle = lightMode ? 'rgba(234, 88, 12, 0.72)' : 'rgba(255, 138, 76, 0.74)';
        ctx.lineWidth = Math.max(1.5, Math.min(2.8, scale * 0.32));
        ctx.beginPath();
        for (let k = 0; k < muscleRelaxed.length; k += 4) {
          ctx.moveTo(muscleRelaxed[k], muscleRelaxed[k + 1]);
          ctx.lineTo(muscleRelaxed[k + 2], muscleRelaxed[k + 3]);
        }
        ctx.stroke();
      }
      if (muscleFlexed.length > 0) {
        ctx.strokeStyle = lightMode ? 'rgba(220, 38, 38, 0.88)' : 'rgba(255, 174, 82, 0.94)';
        ctx.lineWidth = Math.max(2.1, Math.min(3.8, scale * 0.44));
        ctx.beginPath();
        for (let k = 0; k < muscleFlexed.length; k += 4) {
          ctx.moveTo(muscleFlexed[k], muscleFlexed[k + 1]);
          ctx.lineTo(muscleFlexed[k + 2], muscleFlexed[k + 3]);
        }
        ctx.stroke();
      }

      // High-Speed Bioelectric Axons (sleek luminous violet neural wires)
      if (axonSegs.length > 0) {
        ctx.strokeStyle = lightMode ? 'rgba(147, 51, 234, 0.78)' : 'rgba(192, 132, 252, 0.82)';
        ctx.lineWidth = Math.max(1.1, Math.min(2.1, scale * 0.23));
        ctx.beginPath();
        for (let k = 0; k < axonSegs.length; k += 4) {
          ctx.moveTo(axonSegs[k], axonSegs[k + 1]);
          ctx.lineTo(axonSegs[k + 2], axonSegs[k + 3]);
        }
        ctx.stroke();
      }

      // Elastic Catapult Launchers (electric cyan -> charged gold coiled zig-zag spring!)
      if (springSegs.length > 0) {
        const useCoil = scale >= 2.8;
        ctx.lineWidth = Math.max(1.2, Math.min(2.3, scale * 0.25));
        for (let k = 0; k < springSegs.length; k += 5) {
          const x1 = springSegs[k], y1 = springSegs[k + 1];
          const x2 = springSegs[k + 2], y2 = springSegs[k + 3];
          const ch = springSegs[k + 4];
          ctx.strokeStyle = ch > 0.58
            ? (lightMode ? 'rgba(217, 119, 6, 0.94)' : 'rgba(253, 224, 71, 0.95)')
            : (lightMode ? 'rgba(2, 132, 199, 0.82)' : 'rgba(56, 189, 248, 0.86)');
          ctx.beginPath();
          if (useCoil) {
            const dx = x2 - x1;
            const dy = y2 - y1;
            const len = Math.hypot(dx, dy);
            if (len > 3) {
              const amp = Math.min(3.4, scale * (0.28 + ch * 0.16));
              const nx = (-dy / len) * amp;
              const ny = (dx / len) * amp;
              ctx.moveTo(x1, y1);
              ctx.lineTo(x1 + dx * 0.25 + nx, y1 + dy * 0.25 + ny);
              ctx.lineTo(x1 + dx * 0.50 - nx, y1 + dy * 0.50 - ny);
              ctx.lineTo(x1 + dx * 0.75 + nx, y1 + dy * 0.75 + ny);
              ctx.lineTo(x2, y2);
            } else {
              ctx.moveTo(x1, y1);
              ctx.lineTo(x2, y2);
            }
          } else {
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
          }
          ctx.stroke();
        }
      }

      // Exocytosed Vesicles (胞吐囊泡) & Endocytosis Engulfment Arcs (胞吞弧)
      if (eng.vesicles && eng.vesicles.length > 0) {
        const vRad = Math.max(1.6, Math.min(3.8, scale * 0.42));
        for (let k = 0; k < eng.vesicles.length; k++) {
          const v = eng.vesicles[k];
          const sx = vpCX + (v.x - camX) * scale;
          const sy = vpCY + (v.y - camY) * scale;
          if (sx < -margin || sx > this.vpW + margin || sy < -margin || sy > this.vpH + margin) continue;
          const alpha = Math.max(0.25, Math.min(0.92, v.life / Math.max(1, v.maxLife)));
          if (v.kind === VES_NUTRIENT) {
            ctx.fillStyle = lightMode ? `rgba(16, 185, 129, ${alpha.toFixed(2)})` : `rgba(110, 231, 183, ${alpha.toFixed(2)})`;
            ctx.strokeStyle = lightMode ? `rgba(5, 150, 105, ${(alpha * 0.9).toFixed(2)})` : `rgba(209, 250, 229, ${(alpha * 0.85).toFixed(2)})`;
          } else if (v.kind === VES_VENOM) {
            ctx.fillStyle = lightMode ? `rgba(225, 29, 72, ${alpha.toFixed(2)})` : `rgba(251, 113, 133, ${alpha.toFixed(2)})`;
            ctx.strokeStyle = lightMode ? `rgba(159, 18, 57, ${(alpha * 0.9).toFixed(2)})` : `rgba(254, 205, 211, ${(alpha * 0.85).toFixed(2)})`;
          } else {
            ctx.fillStyle = lightMode ? `rgba(147, 51, 234, ${alpha.toFixed(2)})` : `rgba(192, 132, 252, ${alpha.toFixed(2)})`;
            ctx.strokeStyle = lightMode ? `rgba(107, 33, 168, ${(alpha * 0.9).toFixed(2)})` : `rgba(233, 213, 255, ${(alpha * 0.85).toFixed(2)})`;
          }
          ctx.beginPath();
          ctx.arc(sx, sy, vRad, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 0.85;
          ctx.stroke();
        }
      }

      if (eng.endocytosisEvents && eng.endocytosisEvents.length > 0) {
        ctx.lineWidth = Math.max(1.1, Math.min(2.2, scale * 0.24));
        for (let k = 0; k < eng.endocytosisEvents.length; k++) {
          const ev = eng.endocytosisEvents[k];
          const sx = vpCX + (ev.x - camX) * scale;
          const sy = vpCY + (ev.y - camY) * scale;
          if (sx < -margin || sx > this.vpW + margin || sy < -margin || sy > this.vpH + margin) continue;
          const prog = 1 - ev.life / 14;
          const alpha = (1 - prog) * 0.88;
          const ang = Math.atan2(ev.uy, ev.ux);
          const rad = Math.max(2.5, (1.85 - prog * 1.05) * scale);
          ctx.strokeStyle = ev.kind === 1
            ? (lightMode ? `rgba(234, 88, 12, ${alpha.toFixed(2)})` : `rgba(251, 146, 60, ${alpha.toFixed(2)})`)
            : (lightMode ? `rgba(16, 185, 129, ${alpha.toFixed(2)})` : `rgba(52, 211, 153, ${alpha.toFixed(2)})`);
          ctx.beginPath();
          ctx.arc(sx, sy, rad, ang - 0.85, ang + 0.85);
          ctx.stroke();
        }
      }

      // Localized Catapult Recoil Snap Chevrons (shows momentum launch bursting both ends apart!)
      if (eng.launchPops && eng.launchPops.length > 0) {
        ctx.lineWidth = Math.max(1.2, Math.min(2.2, scale * 0.26));
        for (let p = 0; p < eng.launchPops.length; p++) {
          const pop = eng.launchPops[p];
          const sx = vpCX + (pop.x - camX) * scale;
          const sy = vpCY + (pop.y - camY) * scale;
          if (sx < -margin || sx > this.vpW + margin || sy < -margin || sy > this.vpH + margin) continue;
          const prog = 1 - pop.life / 10;
          const alpha = (1 - prog) * 0.85;
          const sep = (0.8 + prog * 2.8) * scale;
          const wing = Math.max(2.4, Math.min(6.0, scale * 0.55));
          const ux = pop.ux, uy = pop.uy;
          const nx = -uy * wing, ny = ux * wing;
          ctx.strokeStyle = lightMode
            ? `rgba(217, 119, 6, ${alpha.toFixed(2)})`
            : `rgba(253, 224, 71, ${alpha.toFixed(2)})`;
          ctx.beginPath();
          // Twin opposing recoil chevrons along +u and -u
          const px1 = sx + ux * sep, py1 = sy + uy * sep;
          ctx.moveTo(px1 - ux * wing * 0.7 + nx, py1 - uy * wing * 0.7 + ny);
          ctx.lineTo(px1, py1);
          ctx.lineTo(px1 - ux * wing * 0.7 - nx, py1 - uy * wing * 0.7 - ny);
          const px2 = sx - ux * sep, py2 = sy - uy * sep;
          ctx.moveTo(px2 + ux * wing * 0.7 + nx, py2 + uy * wing * 0.7 + ny);
          ctx.lineTo(px2, py2);
          ctx.lineTo(px2 + ux * wing * 0.7 - nx, py2 + uy * wing * 0.7 - ny);
          ctx.stroke();
        }
      }

      ctx.lineWidth = Math.max(1.1, Math.min(2.3, scale * 0.25));

      // Subtle refined umbilical assembly cords (steady, zero harsh flashing)
      if (umbilicalSegs.length > 0) {
        ctx.strokeStyle = lightMode ? 'rgba(219, 39, 119, 0.56)' : 'rgba(255, 133, 208, 0.58)';
        ctx.setLineDash([2, 2]);
        ctx.beginPath();
        for (let k = 0; k < umbilicalSegs.length; k += 4) {
          ctx.moveTo(umbilicalSegs[k], umbilicalSegs[k + 1]);
          ctx.lineTo(umbilicalSegs[k + 2], umbilicalSegs[k + 3]);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (energyPulses.length > 0) {
        const dotSz = Math.max(1.5, Math.min(2.4, scale * 0.26));
        const hd = dotSz * 0.5;
        ctx.fillStyle = lightMode ? 'rgba(0, 113, 227, 0.52)' : 'rgba(255, 255, 255, 0.55)';
        for (let k = 0; k < energyPulses.length; k += 2) {
          ctx.fillRect(energyPulses[k] - hd, energyPulses[k + 1] - hd, dotSz, dotSz);
        }
      }

      // Smooth delicate bioelectric neural sparks (zoomed-in only)
      if (neuralSparks.length > 0) {
        const dotSz = Math.max(1.8, Math.min(3.0, scale * 0.34));
        const hd = dotSz * 0.5;
        ctx.fillStyle = lightMode ? 'rgba(147, 51, 234, 0.68)' : 'rgba(245, 208, 254, 0.72)';
        for (let k = 0; k < neuralSparks.length; k += 2) {
          ctx.fillRect(neuralSparks[k] - hd, neuralSparks[k + 1] - hd, dotSz, dotSz);
        }
      }

      // --- Active Inter-Organism Cooperative Symbiosis Bridges (Emerald-Mint Mutualism ↔) ---
      const coopSegs = [];
      for (let i = 0; i < MAX_CELLS; i++) {
        if (!eng.alive[i] || eng.coopTarget[i] < 0 || eng.coopAge[i] < 3) continue;
        const pt = eng.coopTarget[i];
        if (!eng.alive[pt] || eng.uid[pt] !== eng.coopTargetUid[i]) continue;
        const dxw = eng.x[pt] - eng.x[i];
        const dyw = eng.y[pt] - eng.y[i];
        if (dxw * dxw + dyw * dyw > 52) continue;
        const x1 = vpCX + (eng.x[i] - camX) * scale;
        const y1 = vpCY + (eng.y[i] - camY) * scale;
        const x2 = vpCX + (eng.x[pt] - camX) * scale;
        const y2 = vpCY + (eng.y[pt] - camY) * scale;
        if ((x1 < -margin && x2 < -margin) || (x1 > this.vpW + margin && x2 > this.vpW + margin) ||
            (y1 < -margin && y2 < -margin) || (y1 > this.vpH + margin && y2 > this.vpH + margin)) continue;
        coopSegs.push(x1, y1, x2, y2);
      }

      if (coopSegs.length > 0) {
        ctx.strokeStyle = lightMode ? 'rgba(16, 185, 129, 0.78)' : 'rgba(52, 211, 153, 0.80)';
        ctx.lineWidth = Math.max(1.2, Math.min(2.2, scale * 0.24));
        ctx.setLineDash([2.5, 2.5]);
        ctx.beginPath();
        for (let k = 0; k < coopSegs.length; k += 4) {
          ctx.moveTo(coopSegs[k], coopSegs[k + 1]);
          ctx.lineTo(coopSegs[k + 2], coopSegs[k + 3]);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // --- Active Fang Mechanical Clamps (Parasitic one-way arrows are drawn cleanly AFTER cells!) ---
      const clampSegs = [];

      for (let i = 0; i < MAX_CELLS; i++) {
        if (!eng.alive[i]) continue;
        if (eng.type[i] === T_FANG && eng.fangClamp[i] >= 0) {
          const tgt = eng.fangClamp[i];
          if (eng.alive[tgt] && eng.uid[tgt] === eng.fangClampUid[i]) {
            const dxw = eng.x[tgt] - eng.x[i];
            const dyw = eng.y[tgt] - eng.y[i];
            if (dxw * dxw + dyw * dyw <= 56) {
              const x1 = vpCX + (eng.x[i] - camX) * scale;
              const y1 = vpCY + (eng.y[i] - camY) * scale;
              const x2 = vpCX + (eng.x[tgt] - camX) * scale;
              const y2 = vpCY + (eng.y[tgt] - camY) * scale;
              clampSegs.push(x1, y1, x2, y2);
            }
          }
        }
      }

      if (clampSegs.length > 0) {
        ctx.strokeStyle = lightMode ? 'rgba(217, 119, 6, 0.88)' : 'rgba(255, 214, 10, 0.90)';
        ctx.lineWidth = Math.max(1.5, Math.min(2.8, scale * 0.32));
        ctx.beginPath();
        for (let k = 0; k < clampSegs.length; k += 4) {
          ctx.moveTo(clampSegs[k], clampSegs[k + 1]);
          ctx.lineTo(clampSegs[k + 2], clampSegs[k + 3]);
        }
        ctx.stroke();
      }
    }

    // 7. Crisp Living Pixel Cells
    const pixelSize = Math.max(2, Math.round(scale * 1.56));
    const halfPx = pixelSize * 0.5;
    const drawInnerCore = pixelSize >= 5;
    const coreSize = Math.max(2, Math.round(pixelSize * 0.42));
    const coreHalf = coreSize * 0.5;

    for (let i = 0; i < MAX_CELLS; i++) {
      if (!eng.alive[i]) continue;
      const sx = vpCX + (eng.x[i] - camX) * scale;
      const sy = vpCY + (eng.y[i] - camY) * scale;
      if (sx < -pixelSize || sx > this.vpW + pixelSize || sy < -pixelSize || sy > this.vpH + pixelSize) continue;

      const rgb = eng.getCellRGB(i, lightMode);
      const bondedBoost = eng.bondCount[i] > 0 ? 1.05 : 0.96;
      // Smooth steady energy luminance (removed harsh white strobe flash!)
      const eNorm = Math.max(0.54, Math.min(1.14, (0.68 + eng.energy[i] * 0.30) * bondedBoost));
      const fl = eng.flash[i];

      let r = rgb[0] * eNorm + fl * 26;
      let g = rgb[1] * eNorm + fl * 26;
      let b = rgb[2] * eNorm + fl * 26;
      if (r > 255) r = 255;
      if (g > 255) g = 255;
      if (b > 255) b = 255;

      // Smooth sub-pixel positioning prevents 1px snapping jitter while keeping crisp integer square size
      const rx = sx - halfPx;
      const ry = sy - halfPx;

      // --- Special Crisp Visuals for Oviparous Armored Eggs & Motile Sexual Gametes ---
      if (eng.eggTimer[i] > 0) {
        // Armored yolk egg: warm amber-ivory core + protective unbroken eggshell ring!
        ctx.fillStyle = lightMode ? '#D97706' : '#FDE68A';
        ctx.fillRect(rx, ry, pixelSize, pixelSize);
        ctx.strokeStyle = lightMode ? 'rgba(180, 83, 9, 0.72)' : 'rgba(255, 224, 130, 0.78)';
        ctx.lineWidth = Math.max(1, scale * 0.20);
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(3, pixelSize * 0.88), 0, Math.PI * 2);
        ctx.stroke();
        continue;
      }

      if (eng.isGamete[i] === 1) {
        // Motile haploid gamete: sleek luminous pearl-violet micro-gem seeking fertilization!
        const gSz = Math.max(2, Math.round(pixelSize * 0.76));
        const hg = gSz * 0.5;
        ctx.fillStyle = lightMode ? '#7C3AED' : '#DDD6FE';
        ctx.fillRect(sx - hg, sy - hg, gSz, gSz);
        continue;
      }

      ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
      ctx.fillRect(rx, ry, pixelSize, pixelSize);

      // Smooth continuous inner-core fade (ZERO binary blink at energy threshold!)
      if (drawInnerCore) {
        const coreAlpha = Math.max(0, Math.min(0.46, (eng.energy[i] - 0.55) * 0.45));
        if (coreAlpha > 0.04) {
          ctx.fillStyle = `rgba(255,255,255,${coreAlpha.toFixed(2)})`;
          ctx.fillRect(
            rx + halfPx - coreHalf,
            ry + halfPx - coreHalf,
            coreSize,
            coreSize
          );
        }
      }
      // Glowing Genetic Chromatin Double-Ring on Awakened Neural Cells (hasGenome === 1)
      if (eng.type[i] === T_NEURON && eng.hasGenome[i] === 1 && pixelSize >= 3) {
        const gRad = Math.max(3.2, pixelSize * 0.84);
        ctx.strokeStyle = lightMode ? 'rgba(124, 58, 237, 0.78)' : 'rgba(196, 181, 253, 0.85)';
        ctx.lineWidth = Math.max(1.0, scale * 0.18);
        ctx.beginPath();
        ctx.arc(sx, sy, gRad, 0, Math.PI * 2);
        ctx.stroke();
        if (pixelSize >= 5) {
          ctx.strokeStyle = lightMode ? 'rgba(16, 185, 129, 0.65)' : 'rgba(110, 231, 183, 0.72)';
          ctx.beginPath();
          ctx.arc(sx, sy, gRad * 1.32, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Subtle localized mutation/speciation ring when a major genetic mutation occurs!
      if (eng.mutFlash[i] > 0.08) {
        const mf = eng.mutFlash[i];
        const mRad = pixelSize * (0.85 + (1 - mf) * 1.15);
        ctx.strokeStyle = lightMode
          ? `rgba(147, 51, 234, ${(mf * 0.75).toFixed(2)})`
          : `rgba(216, 180, 254, ${(mf * 0.82).toFixed(2)})`;
        ctx.lineWidth = Math.max(1.0, scale * 0.18);
        ctx.beginPath();
        ctx.arc(sx, sy, mRad, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 7b. Parasitic One-Way Arrows (Host ➔ Parasite Leech, rendered crisply above cells)
    if (this.options.showBonds) {
      const arrows = []; // [hx, hy, px, py] (from Host -> Parasite)
      const siphonDrops = [];
      const siphonPhase = (this.animTime * 2.0) % 1;

      for (let i = 0; i < MAX_CELLS; i++) {
        if (!eng.alive[i] || eng.type[i] !== T_LEECH || eng.leechTarget[i] < 0 || eng.leechAge[i] < 3) continue;
        const host = eng.leechTarget[i];
        if (!eng.alive[host] || eng.uid[host] !== eng.leechTargetUid[i]) continue;
        const dxw = eng.x[i] - eng.x[host];
        const dyw = eng.y[i] - eng.y[host];
        if (dxw * dxw + dyw * dyw > 85) continue;

        const hx = vpCX + (eng.x[host] - camX) * scale;
        const hy = vpCY + (eng.y[host] - camY) * scale;
        const px = vpCX + (eng.x[i] - camX) * scale;
        const py = vpCY + (eng.y[i] - camY) * scale;
        if ((hx < -margin && px < -margin) || (hx > this.vpW + margin && px > this.vpW + margin) ||
            (hy < -margin && py < -margin) || (hy > this.vpH + margin && py > this.vpH + margin)) continue;

        arrows.push(hx, hy, px, py);
        if (scale >= 3.0) {
          siphonDrops.push(hx + (px - hx) * siphonPhase, hy + (py - hy) * siphonPhase);
        }
      }

      if (arrows.length > 0) {
        const strokeCol = lightMode ? 'rgba(225, 29, 72, 0.86)' : 'rgba(255, 58, 138, 0.90)';
        const headCol = lightMode ? 'rgba(190, 18, 60, 0.96)' : 'rgba(255, 118, 178, 0.98)';
        const lineW = Math.max(1.15, Math.min(2.2, scale * 0.24));
        const headLen = Math.max(3.6, Math.min(9.0, scale * 0.82));
        const headHalfW = headLen * 0.54;

        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = lineW;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let k = 0; k < arrows.length; k += 4) {
          const hx = arrows[k], hy = arrows[k + 1];
          const px = arrows[k + 2], py = arrows[k + 3];
          ctx.moveTo(hx, hy);
          ctx.lineTo(px, py);
        }
        ctx.stroke();

        // Crisp filled one-way arrowheads pointing Host ➔ Parasite
        ctx.fillStyle = headCol;
        ctx.beginPath();
        for (let k = 0; k < arrows.length; k += 4) {
          const hx = arrows[k], hy = arrows[k + 1];
          const px = arrows[k + 2], py = arrows[k + 3];
          const dx = px - hx;
          const dy = py - hy;
          const len = Math.hypot(dx, dy);
          if (len < 1.5) continue;
          const ux = dx / len;
          const uy = dy / len;
          // Tip positioned 74% along Host ➔ Parasite so the one-way arrowhead is unmistakably visible!
          const tipX = hx + dx * 0.74;
          const tipY = hy + dy * 0.74;
          const baseX = tipX - ux * headLen;
          const baseY = tipY - uy * headLen;
          const nx = -uy * headHalfW;
          const ny = ux * headHalfW;
          ctx.moveTo(tipX, tipY);
          ctx.lineTo(baseX + nx, baseY + ny);
          ctx.lineTo(baseX - nx, baseY - ny);
          ctx.closePath();
        }
        ctx.fill();

        // Subtle energy bead flowing one-way Host ➔ Parasite when zoomed in
        if (siphonDrops.length > 0) {
          const ds = Math.max(1.8, Math.min(2.8, scale * 0.30));
          const hds = ds * 0.5;
          ctx.fillStyle = lightMode ? 'rgba(255, 241, 246, 0.92)' : 'rgba(255, 232, 244, 0.90)';
          for (let k = 0; k < siphonDrops.length; k += 2) {
            ctx.fillRect(siphonDrops[k] - hds, siphonDrops[k + 1] - hds, ds, ds);
          }
        }
      }
    }

    // 8. Selection Viewfinder Brackets
    if (selectedInfo && selectedInfo.cells && selectedInfo.cells.length > 0) {
      let minX = Infinity, maxX = -Infinity;
      let minY = Infinity, maxY = -Infinity;
      let validCount = 0;

      for (let k = 0; k < selectedInfo.cells.length; k++) {
        const ci = selectedInfo.cells[k];
        if (!eng.alive[ci]) continue;
        const sx = vpCX + (eng.x[ci] - camX) * scale;
        const sy = vpCY + (eng.y[ci] - camY) * scale;
        if (sx < minX) minX = sx;
        if (sx > maxX) maxX = sx;
        if (sy < minY) minY = sy;
        if (sy > maxY) maxY = sy;
        validCount++;
      }

      if (validCount > 0) {
        const pad = Math.max(10, pixelSize * 1.4);
        const rx = minX - pad;
        const ry = minY - pad;
        const rw = maxX - minX + pad * 2;
        const rh = maxY - minY + pad * 2;
        const brk = Math.min(11, Math.max(6, Math.min(rw, rh) * 0.25));

        ctx.strokeStyle = lightMode ? '#0071E3' : '#64D2FF';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(rx, ry + brk); ctx.lineTo(rx, ry); ctx.lineTo(rx + brk, ry);
        ctx.moveTo(rx + rw - brk, ry); ctx.lineTo(rx + rw, ry); ctx.lineTo(rx + rw, ry + brk);
        ctx.moveTo(rx + rw, ry + rh - brk); ctx.lineTo(rx + rw, ry + rh); ctx.lineTo(rx + rw - brk, ry + rh);
        ctx.moveTo(rx + brk, ry + rh); ctx.lineTo(rx, ry + rh); ctx.lineTo(rx, ry + rh - brk);
        ctx.stroke();
      }
    }

    ctx.restore(); // End habitat dish clip

    // 9. Crisp Apple-Style Hairline Petri-Dish Habitat Frame
    roundedRectPath(ctx, wx0, wy0, ww, wh, dishR);
    ctx.strokeStyle = lightMode ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.13)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 10. Brush Cursor
    if (this.pointer.active && this.pointer.tool !== 'inspect') {
      const rPx = this.pointer.radiusWorld * scale;
      let stroke = lightMode ? 'rgba(15,23,42,0.4)' : 'rgba(255,255,255,0.42)';
      if (this.pointer.tool === 'light') stroke = 'rgba(255, 214, 10, 0.72)';
      else if (this.pointer.tool === 'toxin') stroke = 'rgba(255, 69, 58, 0.72)';
      else if (this.pointer.tool === 'seed') stroke = 'rgba(48, 209, 88, 0.72)';
      else if (this.pointer.tool === 'swirl') stroke = 'rgba(100, 210, 255, 0.72)';

      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(this.pointer.sx, this.pointer.sy, rPx, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  // Magnified square microscope preview for the Inspector panel (Retina-crisp + neural sparks!)
  renderOrganismPreview(previewCanvas, selectedInfo) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = previewCanvas.getBoundingClientRect();
    const cssW = Math.max(160, Math.round(rect.width || 274));
    const cssH = Math.max(120, Math.round(rect.height || 152));
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (previewCanvas.width !== targetW || previewCanvas.height !== targetH) {
      previewCanvas.width = targetW;
      previewCanvas.height = targetH;
    }

    const pctx = previewCanvas.getContext('2d');
    const w = cssW;
    const h = cssH;
    const eng = this.engine;
    const lightMode = this.options.lightMode;

    pctx.save();
    pctx.scale(dpr, dpr);
    pctx.fillStyle = lightMode ? '#ECEEF2' : '#0E1119';
    pctx.fillRect(0, 0, w, h);

    if (!selectedInfo || !selectedInfo.cells || selectedInfo.cells.length === 0) {
      pctx.restore();
      return;
    }

    const cells = selectedInfo.cells.filter((ci) => eng.alive[ci]);
    if (cells.length === 0) {
      pctx.restore();
      return;
    }

    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    const cellSet = new Set(cells);

    for (const ci of cells) {
      const x = eng.x[ci];
      const y = eng.y[ci];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }

    const span = Math.max(8, maxX - minX + 5, maxY - minY + 5);
    const scale = (Math.min(w, h) * 0.78) / span;
    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;

    // Crosshair
    pctx.strokeStyle = lightMode ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.06)';
    pctx.lineWidth = 1;
    pctx.beginPath();
    pctx.moveTo(w * 0.5, 0); pctx.lineTo(w * 0.5, h);
    pctx.moveTo(0, h * 0.5); pctx.lineTo(w, h * 0.5);
    pctx.stroke();

    // Bonds + umbilical cords
    pctx.lineWidth = Math.max(1.5, scale * 0.18);
    const neuralPhase = (this.animTime * 2.4) % 1;
    for (const ci of cells) {
      const x1 = w * 0.5 + (eng.x[ci] - cx) * scale;
      const y1 = h * 0.5 + (eng.y[ci] - cy) * scale;
      const base = ci * MAX_BONDS;
      for (let b = 0; b < MAX_BONDS; b++) {
        const peer = eng.bondPeer[base + b];
        if (peer >= 0 && peer > ci && cellSet.has(peer)) {
          const x2 = w * 0.5 + (eng.x[peer] - cx) * scale;
          const y2 = h * 0.5 + (eng.y[peer] - cy) * scale;
          const isUmb = eng.umbilicalParent[ci] === peer || eng.umbilicalParent[peer] === ci;
          const kind = eng.bondKind[base + b];
          const ch = eng.bondCharge[base + b];
          if (isUmb) {
            pctx.strokeStyle = '#FF375F';
            pctx.lineWidth = Math.max(1.6, scale * 0.18);
            pctx.beginPath();
            pctx.moveTo(x1, y1);
            pctx.lineTo(x2, y2);
            pctx.stroke();
          } else if (kind === BOND_MUSCLE) {
            pctx.strokeStyle = ch > 0.2 ? '#FFAE52' : '#FF8A4C';
            pctx.lineWidth = Math.max(2.4, scale * (ch > 0.2 ? 0.34 : 0.26));
            pctx.beginPath();
            pctx.moveTo(x1, y1);
            pctx.lineTo(x2, y2);
            pctx.stroke();
          } else if (kind === BOND_SPRING) {
            pctx.strokeStyle = ch > 0.58 ? '#FDE047' : '#38BDF8';
            pctx.lineWidth = Math.max(1.8, scale * 0.20);
            const dx = x2 - x1, dy = y2 - y1;
            const len = Math.hypot(dx, dy);
            pctx.beginPath();
            if (len > 4) {
              const amp = Math.min(4.5, scale * 0.34);
              const nx = (-dy / len) * amp, ny = (dx / len) * amp;
              pctx.moveTo(x1, y1);
              pctx.lineTo(x1 + dx * 0.25 + nx, y1 + dy * 0.25 + ny);
              pctx.lineTo(x1 + dx * 0.50 - nx, y1 + dy * 0.50 - ny);
              pctx.lineTo(x1 + dx * 0.75 + nx, y1 + dy * 0.75 + ny);
              pctx.lineTo(x2, y2);
            } else {
              pctx.moveTo(x1, y1);
              pctx.lineTo(x2, y2);
            }
            pctx.stroke();
          } else if (kind === BOND_AXON) {
            pctx.strokeStyle = '#C084FC';
            pctx.lineWidth = Math.max(1.5, scale * 0.17);
            pctx.beginPath();
            pctx.moveTo(x1, y1);
            pctx.lineTo(x2, y2);
            pctx.stroke();
          } else {
            pctx.strokeStyle = (lightMode ? this.bondColors.light : this.bondColors.dark)[eng.getCellHueBucket(ci)];
            pctx.lineWidth = Math.max(1.5, scale * 0.18);
            pctx.beginPath();
            pctx.moveTo(x1, y1);
            pctx.lineTo(x2, y2);
            pctx.stroke();
          }

          if ((eng.type[ci] === T_NEURON || eng.type[ci] === T_SENSOR) && Math.abs(eng.sigA[ci]) > 0.25) {
            pctx.fillStyle = '#F5D0FE';
            pctx.fillRect(x1 + (x2 - x1) * neuralPhase - 2, y1 + (y2 - y1) * neuralPhase - 2, 4, 4);
          }
        }
      }
    }

    // Pixel blocks
    const px = Math.max(6, Math.round(scale * 1.45));
    const hpx = px * 0.5;
    for (const ci of cells) {
      const sx = Math.round(w * 0.5 + (eng.x[ci] - cx) * scale - hpx);
      const sy = Math.round(h * 0.5 + (eng.y[ci] - cy) * scale - hpx);
      const rgb = eng.getCellRGB(ci, lightMode);
      pctx.fillStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
      pctx.fillRect(sx, sy, px, px);

      const inner = Math.max(2, Math.round(px * 0.36));
      pctx.fillStyle = `rgba(255,255,255,${Math.min(0.68, eng.energy[ci] * 0.40)})`;
      pctx.fillRect(
        Math.round(sx + hpx - inner * 0.5),
        Math.round(sy + hpx - inner * 0.5),
        inner,
        inner
      );
    }

    // Parasitic one-way arrows (Host ➔ Parasite) involving this organism
    const pLinks = [
      ...(orgInfo.parasitizingLinks || []),
      ...(orgInfo.parasitizedByLinks || []),
    ];
    if (pLinks.length > 0) {
      const arrowCol = lightMode ? 'rgba(225, 29, 72, 0.92)' : 'rgba(255, 76, 152, 0.96)';
      pctx.strokeStyle = arrowCol;
      pctx.fillStyle = arrowCol;
      pctx.lineWidth = Math.max(1.8, scale * 0.22);
      for (const lk of pLinks) {
        const hx = w * 0.5 + (eng.x[lk.host] - cx) * scale;
        const hy = h * 0.5 + (eng.y[lk.host] - cy) * scale;
        const px2 = w * 0.5 + (eng.x[lk.leech] - cx) * scale;
        const py2 = h * 0.5 + (eng.y[lk.leech] - cy) * scale;
        const dx = px2 - hx;
        const dy = py2 - hy;
        const len = Math.hypot(dx, dy);
        if (len < 2) continue;
        const ux = dx / len;
        const uy = dy / len;
        pctx.beginPath();
        pctx.moveTo(hx, hy);
        pctx.lineTo(px2, py2);
        pctx.stroke();

        const hLen = Math.max(5.5, Math.min(10, scale * 0.72));
        const hW = hLen * 0.55;
        const tipX = hx + dx * 0.72;
        const tipY = hy + dy * 0.72;
        const bx = tipX - ux * hLen;
        const by = tipY - uy * hLen;
        pctx.beginPath();
        pctx.moveTo(tipX, tipY);
        pctx.lineTo(bx - uy * hW, by + ux * hW);
        pctx.lineTo(bx + uy * hW, by - ux * hW);
        pctx.closePath();
        pctx.fill();
      }
    }
    pctx.restore();
  }
}

function roundedRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function hueToRgb(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = (((h % 360) + 360) % 360) / 60;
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
