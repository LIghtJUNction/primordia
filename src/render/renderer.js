// Crisp Pixel-First Canvas Renderer with seamless toroidal viewport,
// bioluminescent multicellular auras, kinetic trails, & live bond energy pulses.

import { MAX_BONDS, MAX_CELLS } from '../sim/engine.js';

export class PixelRenderer {
  constructor(canvas, engine) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.engine = engine;

    // Offscreen environmental field buffer (90 x 56)
    this.fieldCanvas = document.createElement('canvas');
    this.fieldCanvas.width = engine.fields.gw;
    this.fieldCanvas.height = engine.fields.gh;
    this.fieldCtx = this.fieldCanvas.getContext('2d');
    this.fieldImg = this.fieldCtx.createImageData(engine.fields.gw, engine.fields.gh);

    // 12-hue full-spectrum bioluminescent glow sprites & tinted bond palettes (every 30° around the wheel)
    this.glowSprites = { dark: [], light: [] };
    this.bondColors = { dark: [], light: [] };
    for (let b = 0; b < 12; b++) {
      const deg = b * 30 + 15;
      const [dr, dg, db] = hueToRgb(deg, 0.88, 0.62);
      const [lr, lg, lb] = hueToRgb(deg, 0.78, 0.46);
      this.glowSprites.dark.push(this._makeGlowSprite(dr, dg, db, 0.27));
      this.glowSprites.light.push(this._makeGlowSprite(lr, lg, lb, 0.15));
      this.bondColors.dark.push(`rgba(${dr},${dg},${db},0.56)`);
      this.bondColors.light.push(`rgba(${lr},${lg},${lb},0.48)`);
    }

    // Camera state (world center + zoom multiplier)
    this.camX = engine.worldW * 0.5;
    this.camY = engine.worldH * 0.5;
    this.targetCamX = this.camX;
    this.targetCamY = this.camY;
    this.zoom = 1.0;
    this.targetZoom = 1.0;

    // Display options
    this.options = {
      showFields: true,
      showBonds: true,
      showHalos: false,
      lightMode: false,
    };

    // Viewport metrics
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.vpW = window.innerWidth;
    this.vpH = window.innerHeight;
    this.baseScale = 1;
    this.animTime = 0;

    // Hover brush indicator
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
    grad.addColorStop(0.45, `rgba(${r},${g},${b},${peakAlpha * 0.38})`);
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

    // Balanced area-preserving base scale so both portrait phones and wide desktops
    // see a lush, bustling living ecosystem seamlessly tiled edge-to-edge.
    const areaScale = Math.sqrt((this.vpW * this.vpH) / (this.engine.worldW * this.engine.worldH));
    this.baseScale = Math.max(1.65, areaScale * 1.06);
  }

  getScale() {
    return this.baseScale * this.zoom;
  }

  screenToWorld(sx, sy) {
    const scale = this.getScale();
    const wx = this.camX + (sx - this.vpW * 0.5) / scale;
    const wy = this.camY + (sy - this.vpH * 0.5) / scale;
    const W = this.engine.worldW;
    const H = this.engine.worldH;
    return {
      x: ((wx % W) + W) % W,
      y: ((wy % H) + H) % H,
    };
  }

  panByScreen(dsx, dsy) {
    const scale = this.getScale();
    const W = this.engine.worldW;
    const H = this.engine.worldH;
    this.targetCamX = ((this.targetCamX - dsx / scale) % W + W) % W;
    this.targetCamY = ((this.targetCamY - dsy / scale) % H + H) % H;
    this.camX = this.targetCamX;
    this.camY = this.targetCamY;
  }

  zoomAt(factor, sx, sy) {
    const before = this.screenToWorld(sx, sy);
    this.targetZoom = Math.max(0.45, Math.min(9.5, this.targetZoom * factor));
    this.zoom = this.targetZoom;
    const scale = this.getScale();
    const W = this.engine.worldW;
    const H = this.engine.worldH;
    this.targetCamX = ((before.x - (sx - this.vpW * 0.5) / scale) % W + W) % W;
    this.targetCamY = ((before.y - (sy - this.vpH * 0.5) / scale) % H + H) % H;
    this.camX = this.targetCamX;
    this.camY = this.targetCamY;
  }

  // Smoothly zoom centered on viewport (used by +/- zoom buttons & keyboard shortcuts)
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
    if (Number.isFinite(cam.zoom)) this.zoom = this.targetZoom = Math.max(0.65, Math.min(8.5, cam.zoom));
    if (cam.options) {
      this.options = { ...this.options, ...cam.options };
    }
  }

  _updateCameraSmooth() {
    const W = this.engine.worldW;
    const H = this.engine.worldH;
    const halfW = W * 0.5;
    const halfH = H * 0.5;

    let dx = this.targetCamX - this.camX;
    let dy = this.targetCamY - this.camY;
    if (dx > halfW) dx -= W;
    else if (dx < -halfW) dx += W;
    if (dy > halfH) dy -= H;
    else if (dy < -halfH) dy += H;

    this.camX = ((this.camX + dx * 0.14) % W + W) % W;
    this.camY = ((this.camY + dy * 0.14) % H + H) % H;
    this.zoom += (this.targetZoom - this.zoom) * 0.16;
  }

  _updateFieldTexture() {
    const { fields } = this.engine;
    const { gw, gh, light, nutrient, toxin } = fields;
    const data = this.fieldImg.data;
    const lightMode = this.options.lightMode;

    for (let i = 0; i < gw * gh; i++) {
      const l = Math.min(1.45, light[i]);
      const n = Math.min(1.45, nutrient[i]);
      const t = Math.min(1.35, toxin[i]);

      // Subtle topographic contour line accents on light & toxin fronts
      const lContour = Math.abs((l * 4.5) % 1 - 0.5) < 0.045 && l > 0.55 ? 1 : 0;
      const tContour = Math.abs((t * 4.0) % 1 - 0.5) < 0.05 && t > 0.38 ? 1 : 0;

      let r, g, b;
      if (lightMode) {
        // Refined Apple Microscope Paper substrate
        r = 242 + l * 11 - n * 24 + t * 14 - lContour * 5 + tContour * 8;
        g = 244 + l * 9 + n * 5 - t * 38 - lContour * 4 - tContour * 14;
        b = 248 + l * 1 + n * 4 - t * 24 - lContour * 2 - tContour * 8;
      } else {
        // Deep Studio Obsidian (#07090F) with luminous solar caustics, teal nutrients & rose hazard zones
        r = 7 + l * 25 + t * 52 + n * 5 + lContour * 8 + tContour * 14;
        g = 9 + l * 24 + n * 34 + t * 7 + lContour * 7 + tContour * 2;
        b = 15 + l * 16 + n * 32 + t * 28 + lContour * 4 + tContour * 8;
      }

      const o = i * 4;
      data[o] = r < 0 ? 0 : r > 255 ? 255 : r | 0;
      data[o + 1] = g < 0 ? 0 : g > 255 ? 255 : g | 0;
      data[o + 2] = b < 0 ? 0 : b > 255 ? 255 : b | 0;
      data[o + 3] = 255;
    }
    this.fieldCtx.putImageData(this.fieldImg, 0, 0);
  }

  // Compute screen tile offsets needed to seamlessly cover the entire viewport toroidally
  _getVisibleTileOffsets(W, H, scale) {
    const tileW = W * scale;
    const tileH = H * scale;
    const halfSpanX = Math.ceil((this.vpW * 0.5) / tileW + 0.6);
    const halfSpanY = Math.ceil((this.vpH * 0.5) / tileH + 0.6);
    const oxList = [];
    const oyList = [];
    for (let tx = -halfSpanX; tx <= halfSpanX; tx++) oxList.push(tx * tileW);
    for (let ty = -halfSpanY; ty <= halfSpanY; ty++) oyList.push(ty * tileH);
    return { oxList, oyList, tileW, tileH };
  }

  render(analyzer, selectedInfo = null) {
    this._updateCameraSmooth();
    this.animTime += 0.025;

    const ctx = this.ctx;
    const eng = this.engine;
    const W = eng.worldW;
    const H = eng.worldH;
    const halfW = W * 0.5;
    const halfH = H * 0.5;
    const scale = this.getScale();
    const lightMode = this.options.lightMode;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    const { oxList, oyList, tileW, tileH } = this._getVisibleTileOffsets(W, H, scale);

    // 1. Environmental Fields Substrate (tiled seamlessly)
    if (this.options.showFields) {
      this._updateFieldTexture();
      const ox = this.vpW * 0.5 - this.camX * scale;
      const oy = this.vpH * 0.5 - this.camY * scale;
      const startX = ((ox % tileW) + tileW) % tileW - tileW;
      const startY = ((oy % tileH) + tileH) % tileH - tileH;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'low';
      for (let ty = startY; ty < this.vpH + tileH; ty += tileH) {
        for (let tx = startX; tx < this.vpW + tileW; tx += tileW) {
          ctx.drawImage(this.fieldCanvas, tx, ty, tileW + 1, tileH + 1);
        }
      }
    } else {
      ctx.fillStyle = lightMode ? '#F4F5F8' : '#07090F';
      ctx.fillRect(0, 0, this.vpW, this.vpH);
    }

    // Subtle scientific calibration grid when zoomed in
    if (this.zoom > 1.55) {
      const gridAlpha = Math.min(0.065, (this.zoom - 1.55) * 0.022);
      ctx.strokeStyle = lightMode
        ? `rgba(15, 23, 42, ${gridAlpha})`
        : `rgba(255, 255, 255, ${gridAlpha})`;
      ctx.lineWidth = 1;
      const step = 12 * scale;
      const ox = ((this.vpW * 0.5 - this.camX * scale) % step + step) % step;
      const oy = ((this.vpH * 0.5 - this.camY * scale) % step + step) % step;
      ctx.beginPath();
      for (let x = ox; x < this.vpW; x += step) {
        const px = Math.round(x) + 0.5;
        ctx.moveTo(px, 0);
        ctx.lineTo(px, this.vpH);
      }
      for (let y = oy; y < this.vpH; y += step) {
        const py = Math.round(y) + 0.5;
        ctx.moveTo(0, py);
        ctx.lineTo(this.vpW, py);
      }
      ctx.stroke();
    }

    const vpCX = this.vpW * 0.5;
    const vpCY = this.vpH * 0.5;
    const camX = this.camX;
    const camY = this.camY;
    const margin = 24;

    // 2. Soft Bioluminescent Aura behind multicellular (bonded) cells
    const sprites = lightMode ? this.glowSprites.light : this.glowSprites.dark;
    const auraSize = Math.max(12, scale * 5.2);
    const halfAura = auraSize * 0.5;

    for (let i = 0; i < MAX_CELLS; i++) {
      if (!eng.alive[i] || eng.bondCount[i] === 0) continue;

      let dx = eng.x[i] - camX;
      let dy = eng.y[i] - camY;
      if (dx > halfW) dx -= W;
      else if (dx < -halfW) dx += W;
      if (dy > halfH) dy -= H;
      else if (dy < -halfH) dy += H;

      const baseSx = vpCX + dx * scale;
      const baseSy = vpCY + dy * scale;

      // Pick exact 12-hue bioluminescent aura matching this cell's evolved pigment & role
      const sprite = sprites[eng.getCellHueBucket(i)];

      for (let ty = 0; ty < oyList.length; ty++) {
        const sy = baseSy + oyList[ty];
        if (sy < -halfAura || sy > this.vpH + halfAura) continue;
        for (let tx = 0; tx < oxList.length; tx++) {
          const sx = baseSx + oxList[tx];
          if (sx < -halfAura || sx > this.vpW + halfAura) continue;
          ctx.drawImage(sprite, sx - halfAura, sy - halfAura, auraSize, auraSize);
        }
      }
    }

    // 3. Optional Emergent Macro-Body Contour Halos
    if (this.options.showHalos && analyzer?.latest?.topAssemblies) {
      const bodies = analyzer.latest.topAssemblies;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      for (let k = 0; k < bodies.length; k++) {
        const b = bodies[k];
        let dx = b.cx - camX;
        let dy = b.cy - camY;
        if (dx > halfW) dx -= W;
        else if (dx < -halfW) dx += W;
        if (dy > halfH) dy -= H;
        else if (dy < -halfH) dy += H;

        const baseSx = vpCX + dx * scale;
        const baseSy = vpCY + dy * scale;
        const sr = b.radius * scale;
        const isSymbio = b.distinctRoles >= 2;
        ctx.strokeStyle = lightMode
          ? (isSymbio ? 'rgba(15, 23, 42, 0.30)' : 'rgba(15, 23, 42, 0.14)')
          : (isSymbio ? 'rgba(255, 255, 255, 0.30)' : 'rgba(255, 255, 255, 0.12)');

        for (let ty = 0; ty < oyList.length; ty++) {
          const sy = baseSy + oyList[ty];
          if (sy < -sr || sy > this.vpH + sr) continue;
          for (let tx = 0; tx < oxList.length; tx++) {
            const sx = baseSx + oxList[tx];
            if (sx < -sr || sx > this.vpW + sr) continue;
            ctx.beginPath();
            ctx.arc(sx, sy, sr, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }
      ctx.setLineDash([]);
    }

    // 4. Delicate Kinetic Motion Trails for fast motile & predatory cells
    ctx.lineWidth = Math.max(1, scale * 0.42);
    ctx.lineCap = 'square';
    for (let i = 0; i < MAX_CELLS; i++) {
      if (!eng.alive[i]) continue;
      const spd2 = eng.vx[i] * eng.vx[i] + eng.vy[i] * eng.vy[i];
      if (spd2 < 14) continue;

      let dx = eng.x[i] - camX;
      let dy = eng.y[i] - camY;
      if (dx > halfW) dx -= W;
      else if (dx < -halfW) dx += W;
      if (dy > halfH) dy -= H;
      else if (dy < -halfH) dy += H;

      const baseSx = vpCX + dx * scale;
      const baseSy = vpCY + dy * scale;
      const tailX = -eng.vx[i] * 0.16 * scale;
      const tailY = -eng.vy[i] * 0.16 * scale;

      const rgb = eng.getCellRGB(i, lightMode);
      const alpha = Math.min(0.32, (Math.sqrt(spd2) - 3.5) * 0.032);
      ctx.strokeStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha.toFixed(2)})`;

      for (let ty = 0; ty < oyList.length; ty++) {
        const sy = baseSy + oyList[ty];
        if (sy < -margin || sy > this.vpH + margin) continue;
        for (let tx = 0; tx < oxList.length; tx++) {
          const sx = baseSx + oxList[tx];
          if (sx < -margin || sx > this.vpW + margin) continue;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + tailX, sy + tailY);
          ctx.stroke();
        }
      }
    }

    // 5. Color-Tinted Physical Bond Filaments + Live Energy Transfer Pulses (batched by 12 hue buckets)
    if (this.options.showBonds) {
      ctx.lineWidth = Math.max(1.1, Math.min(2.3, scale * 0.25));
      const buckets = Array.from({ length: 12 }, () => []);
      const pulseDots = [];
      const phase = this.animTime % 1;

      for (let i = 0; i < MAX_CELLS; i++) {
        if (!eng.alive[i] || eng.bondCount[i] === 0) continue;

        let dxi = eng.x[i] - camX;
        let dyi = eng.y[i] - camY;
        if (dxi > halfW) dxi -= W;
        else if (dxi < -halfW) dxi += W;
        if (dyi > halfH) dyi -= H;
        else if (dyi < -halfH) dyi += H;

        const baseSx = vpCX + dxi * scale;
        const baseSy = vpCY + dyi * scale;
        const base = i * MAX_BONDS;
        const hueB = eng.getCellHueBucket(i);
        const segs = buckets[hueB];

        for (let b = 0; b < MAX_BONDS; b++) {
          const j = eng.bondPeer[base + b];
          if (j < 0 || j <= i || !eng.alive[j]) continue;

          let bdx = eng.x[j] - eng.x[i];
          let bdy = eng.y[j] - eng.y[i];
          if (bdx > halfW) bdx -= W;
          else if (bdx < -halfW) bdx += W;
          if (bdy > halfH) bdy -= H;
          else if (bdy < -halfH) bdy += H;

          const sbdx = bdx * scale;
          const sbdy = bdy * scale;
          const eDiff = eng.energy[i] - eng.energy[j];
          const showPulse = scale >= 3.0 && Math.abs(eDiff) > 0.09;

          for (let ty = 0; ty < oyList.length; ty++) {
            const sy = baseSy + oyList[ty];
            if (sy < -margin || sy > this.vpH + margin) continue;
            for (let tx = 0; tx < oxList.length; tx++) {
              const sx = baseSx + oxList[tx];
              if (sx < -margin || sx > this.vpW + margin) continue;
              segs.push(sx, sy, sx + sbdx, sy + sbdy);
              if (showPulse) {
                const t = eDiff > 0 ? phase : 1 - phase;
                pulseDots.push(sx + sbdx * t, sy + sbdy * t);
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

      // Render crisp energy transfer micro-pulses traveling along symbiotic bonds
      if (pulseDots.length > 0) {
        const dotSz = Math.max(1.5, Math.min(3, scale * 0.34));
        const halfDot = dotSz * 0.5;
        ctx.fillStyle = lightMode ? 'rgba(0, 113, 227, 0.82)' : 'rgba(255, 255, 255, 0.90)';
        for (let k = 0; k < pulseDots.length; k += 2) {
          ctx.fillRect(pulseDots[k] - halfDot, pulseDots[k + 1] - halfDot, dotSz, dotSz);
        }
      }
    }

    // 6. Crisp Living Pixel Cells (sharp pixel jewels with energy luminance)
    const pixelSize = Math.max(2, Math.round(scale * 1.56));
    const halfPx = pixelSize * 0.5;
    const drawInnerCore = pixelSize >= 5;
    const coreSize = Math.max(2, Math.round(pixelSize * 0.42));
    const coreHalf = coreSize * 0.5;

    for (let i = 0; i < MAX_CELLS; i++) {
      if (!eng.alive[i]) continue;

      let dx = eng.x[i] - camX;
      let dy = eng.y[i] - camY;
      if (dx > halfW) dx -= W;
      else if (dx < -halfW) dx += W;
      if (dy > halfH) dy -= H;
      else if (dy < -halfH) dy += H;

      const baseSx = vpCX + dx * scale;
      const baseSy = vpCY + dy * scale;

      const rgb = eng.getCellRGB(i, lightMode);
      const bondedBoost = eng.bondCount[i] > 0 ? 1.07 : 0.96;
      const eNorm = Math.max(0.42, Math.min(1.22, (0.58 + eng.energy[i] * 0.44) * bondedBoost));
      const fl = eng.flash[i];

      let r = rgb[0] * eNorm + fl * 98;
      let g = rgb[1] * eNorm + fl * 98;
      let b = rgb[2] * eNorm + fl * 98;
      if (r > 255) r = 255;
      if (g > 255) g = 255;
      if (b > 255) b = 255;

      const fillCol = `rgb(${r | 0},${g | 0},${b | 0})`;
      const hasCore = drawInnerCore && eng.energy[i] > 0.68;
      const coreCol = hasCore
        ? `rgba(255,255,255,${Math.min(0.68, (eng.energy[i] - 0.55) * 0.72).toFixed(2)})`
        : null;

      for (let ty = 0; ty < oyList.length; ty++) {
        const sy = baseSy + oyList[ty];
        if (sy < -pixelSize || sy > this.vpH + pixelSize) continue;
        for (let tx = 0; tx < oxList.length; tx++) {
          const sx = baseSx + oxList[tx];
          if (sx < -pixelSize || sx > this.vpW + pixelSize) continue;
          const rx = Math.round(sx - halfPx);
          const ry = Math.round(sy - halfPx);
          ctx.fillStyle = fillCol;
          ctx.fillRect(rx, ry, pixelSize, pixelSize);
          if (hasCore) {
            ctx.fillStyle = coreCol;
            ctx.fillRect(
              Math.round(rx + halfPx - coreHalf),
              Math.round(ry + halfPx - coreHalf),
              coreSize,
              coreSize
            );
          }
        }
      }
    }

    // 7. Precision Selection Viewfinder Brackets (for inspected emergent organism)
    if (selectedInfo && selectedInfo.cells && selectedInfo.cells.length > 0) {
      let minX = Infinity, maxX = -Infinity;
      let minY = Infinity, maxY = -Infinity;
      let validCount = 0;

      for (let k = 0; k < selectedInfo.cells.length; k++) {
        const ci = selectedInfo.cells[k];
        if (!eng.alive[ci]) continue;
        let dx = eng.x[ci] - camX;
        let dy = eng.y[ci] - camY;
        if (dx > halfW) dx -= W;
        else if (dx < -halfW) dx += W;
        if (dy > halfH) dy -= H;
        else if (dy < -halfH) dy += H;
        const sx = vpCX + dx * scale;
        const sy = vpCY + dy * scale;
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
        const rw = (maxX - minX) + pad * 2;
        const rh = (maxY - minY) + pad * 2;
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

    // 8. Tactile Hairline Brush Cursor (desktop mouse hover)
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

  // Magnified square microscope preview for the Inspector panel (Retina-crisp)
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

    const W = eng.worldW;
    const H = eng.worldH;
    const halfW = W * 0.5;
    const halfH = H * 0.5;
    const ref = cells[0];
    const rx = eng.x[ref];
    const ry = eng.y[ref];

    const coords = new Map();
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;

    for (const ci of cells) {
      let dx = eng.x[ci] - rx;
      let dy = eng.y[ci] - ry;
      if (dx > halfW) dx -= W;
      else if (dx < -halfW) dx += W;
      if (dy > halfH) dy -= H;
      else if (dy < -halfH) dy += H;
      coords.set(ci, [dx, dy]);
      if (dx < minX) minX = dx;
      if (dx > maxX) maxX = dx;
      if (dy < minY) minY = dy;
      if (dy > maxY) maxY = dy;
    }

    const span = Math.max(8, maxX - minX + 5, maxY - minY + 5);
    const scale = (Math.min(w, h) * 0.78) / span;
    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;

    // Subtle reticle crosshair
    pctx.strokeStyle = lightMode ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.06)';
    pctx.lineWidth = 1;
    pctx.beginPath();
    pctx.moveTo(w * 0.5, 0); pctx.lineTo(w * 0.5, h);
    pctx.moveTo(0, h * 0.5); pctx.lineTo(w, h * 0.5);
    pctx.stroke();

    // Bonds
    pctx.strokeStyle = lightMode ? 'rgba(15,23,42,0.38)' : 'rgba(218,232,255,0.46)';
    pctx.lineWidth = Math.max(1.5, scale * 0.18);
    pctx.beginPath();
    for (const ci of cells) {
      const [x1, y1] = coords.get(ci);
      const base = ci * MAX_BONDS;
      for (let b = 0; b < MAX_BONDS; b++) {
        const peer = eng.bondPeer[base + b];
        if (peer >= 0 && peer > ci && coords.has(peer)) {
          const [x2, y2] = coords.get(peer);
          pctx.moveTo(w * 0.5 + (x1 - cx) * scale, h * 0.5 + (y1 - cy) * scale);
          pctx.lineTo(w * 0.5 + (x2 - cx) * scale, h * 0.5 + (y2 - cy) * scale);
        }
      }
    }
    pctx.stroke();

    // Pixel blocks
    const px = Math.max(6, Math.round(scale * 1.45));
    const hpx = px * 0.5;
    for (const ci of cells) {
      const [x1, y1] = coords.get(ci);
      const sx = Math.round(w * 0.5 + (x1 - cx) * scale - hpx);
      const sy = Math.round(h * 0.5 + (y1 - cy) * scale - hpx);
      const rgb = eng.getCellRGB(ci, lightMode);
      pctx.fillStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
      pctx.fillRect(sx, sy, px, px);

      const inner = Math.max(2, Math.round(px * 0.36));
      pctx.fillStyle = `rgba(255,255,255,${Math.min(0.65, eng.energy[ci] * 0.42)})`;
      pctx.fillRect(
        Math.round(sx + hpx - inner * 0.5),
        Math.round(sy + hpx - inner * 0.5),
        inner,
        inner
      );
    }
    pctx.restore();
  }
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
