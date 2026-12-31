// Primordia Game Controller
// Orchestrates Main Menu, Multi-Slot Saves, URL Sharing, Preset Worlds,
// Seamless Climate Switching (preserving evolved life!), Zoom/Pinch Camera, & Physics Loop.

import { PixelLifeEngine } from '../sim/engine.js?v=12';
import { EcosystemAnalyzer } from '../sim/analytics.js?v=12';
import { ATOM_TYPES, BOND_KINDS, DEFAULT_MATRIX, PRESETS, REPRO_MODES, cloneMatrix, randomizeMatrix } from '../sim/presets.js?v=12';
import { PRESET_SAVES } from '../sim/preset_saves.js?v=12';
import { MemoryStore, decodeShareCode, encodeShareCode } from '../sim/storage.js?v=12';
import { PixelRenderer } from '../render/renderer.js?v=12';

const canvas = document.getElementById('world-canvas');
const engine = new PixelLifeEngine({ presetId: 'vents' });
const analyzer = new EcosystemAnalyzer(72);
const renderer = new PixelRenderer(canvas, engine);
const memory = new MemoryStore();

// Game & loop state
let inMenu = true;
let hasActiveSession = false;
let selectedInitEnv = 'vents';
let running = true;
let speedMult = 1;
let activeTool = 'inspect';
let selectedCell = -1;
let selectedCellUid = 0;
let lastSelectedCluster = []; // Array of { idx, uid } to prevent freeStack slot-reuse ghosting!
let followSelected = false;
let cloneArmed = false;
let frameCount = 0;

// DOM refs
const el = {
  mainMenu: document.getElementById('main-menu'),
  btnMenuClose: document.getElementById('btn-menu-close'),
  btnMenuContinue: document.getElementById('btn-menu-continue'),
  continueLabel: document.getElementById('continue-label'),
  continueMeta: document.getElementById('continue-meta'),
  menuTabs: document.getElementById('menu-tabs'),
  menuEnvGrid: document.getElementById('menu-env-grid'),
  btnStartNew: document.getElementById('btn-start-new'),
  inputSlotName: document.getElementById('input-slot-name'),
  btnCreateSlot: document.getElementById('btn-create-slot'),
  btnShareCurrent: document.getElementById('btn-share-current'),
  btnToggleImport: document.getElementById('btn-toggle-import'),
  importBox: document.getElementById('import-box'),
  inputSharePaste: document.getElementById('input-share-paste'),
  btnLoadPasted: document.getElementById('btn-load-pasted'),
  btnImportJsonMenu: document.getElementById('btn-import-json-menu'),
  slotsList: document.getElementById('slots-list'),
  presetSavesList: document.getElementById('preset-saves-list'),

  hudRoot: document.getElementById('hud-root'),
  btnOpenMenu: document.getElementById('btn-open-menu'),
  telemetryPill: document.getElementById('telemetry-pill'),
  mobileStatsPill: document.getElementById('mobile-stats-pill'),
  insightsPopover: document.getElementById('insights-popover'),
  liveDot: document.getElementById('live-dot'),
  mCells: document.getElementById('m-cells'),
  mMulti: document.getElementById('m-multi'),
  mBodies: document.getElementById('m-bodies'),
  mMaxBody: document.getElementById('m-maxbody'),
  mmCells: document.getElementById('mm-cells'),
  mmMulti: document.getElementById('mm-multi'),
  mmBodies: document.getElementById('mm-bodies'),
  mmMaxBody: document.getElementById('mm-maxbody'),
  sparkMulti: document.getElementById('spark-multi'),

  insGen: document.getElementById('ins-gen'),
  insFert: document.getElementById('ins-fert'),
  insReproBar: document.getElementById('ins-repro-bar'),
  insReproLegend: document.getElementById('ins-repro-legend'),
  insLaunches: document.getElementById('ins-launches'),
  insBondBar: document.getElementById('ins-bond-bar'),
  insBondLegend: document.getElementById('ins-bond-legend'),
  insCoop: document.getElementById('ins-coop'),
  insComp: document.getElementById('ins-comp'),
  insMut: document.getElementById('ins-mut'),
  insClades: document.getElementById('ins-clades'),
  insBrains: document.getElementById('ins-brains'),
  insSymbio: document.getElementById('ins-symbio'),
  insBonds: document.getElementById('ins-bonds'),
  insRoleBar: document.getElementById('ins-role-bar'),
  insAtomLegend: document.getElementById('ins-atom-legend'),
  btnFindLargest: document.getElementById('btn-find-largest'),

  memDot: document.getElementById('mem-dot'),
  memStatusInline: document.getElementById('mem-status-inline'),
  memSavedTime: document.getElementById('mem-saved-time'),
  btnSaveNow: document.getElementById('btn-save-now'),
  btnShareInspector: document.getElementById('btn-share-inspector'),
  btnExportSave: document.getElementById('btn-export-save'),
  btnImportSave: document.getElementById('btn-import-save'),
  btnOpenSavesMenu: document.getElementById('btn-open-saves-menu'),
  inputImportFile: document.getElementById('input-import-file'),

  btnPresetMenu: document.getElementById('btn-preset-menu'),
  presetLabel: document.getElementById('preset-label'),
  presetPopover: document.getElementById('preset-popover'),
  presetList: document.getElementById('preset-list'),
  btnQuickSaves: document.getElementById('btn-quick-saves'),
  btnResetSoup: document.getElementById('btn-reset-soup'),

  btnToggleInspector: document.getElementById('btn-toggle-inspector'),
  btnCloseInspector: document.getElementById('btn-close-inspector'),
  inspectorSheet: document.getElementById('inspector-sheet'),
  inspectorTabs: document.getElementById('inspector-tabs'),
  btnHideHud: document.getElementById('btn-hide-hud'),
  btnShowHud: document.getElementById('btn-show-hud'),

  btnZoomIn: document.getElementById('btn-zoom-in'),
  btnZoomOut: document.getElementById('btn-zoom-out'),
  btnResetView: document.getElementById('btn-reset-view'),
  zoomReadout: document.getElementById('zoom-readout'),

  btnPlay: document.getElementById('btn-play'),
  iconPause: document.getElementById('icon-pause'),
  iconPlay: document.getElementById('icon-play'),
  speedGroup: document.getElementById('speed-group'),
  toolGroup: document.getElementById('tool-group'),

  chemMatrix: document.getElementById('chem-matrix'),
  btnChemRandom: document.getElementById('btn-chem-random'),
  btnChemDefault: document.getElementById('btn-chem-default'),

  orgEmpty: document.getElementById('org-empty'),
  orgDetail: document.getElementById('org-detail'),
  orgPreview: document.getElementById('org-preview'),
  orgBadges: document.getElementById('org-badges'),
  orgTitle: document.getElementById('org-title'),
  orgSub: document.getElementById('org-sub'),
  orgRoleBar: document.getElementById('org-role-bar'),
  orgAtomsGrid: document.getElementById('org-atoms-grid'),
  orgGen: document.getElementById('org-gen'),
  orgEnergy: document.getElementById('org-energy'),
  orgPolicy: document.getElementById('org-policy'),
  orgNeural: document.getElementById('org-neural'),
  btnFollowOrg: document.getElementById('btn-follow-org'),
  btnCloneOrg: document.getElementById('btn-clone-org'),
  btnClearOrg: document.getElementById('btn-clear-org'),
  btnPickLargestOrg: document.getElementById('btn-pick-largest-org'),

  toastPill: document.getElementById('toast-pill'),
  toastText: document.getElementById('toast-text'),
};

// Toast helper
let toastTimer = null;
function showToast(msg, duration = 3600) {
  el.toastText.textContent = msg;
  el.toastPill.classList.remove('fade-out');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.toastPill.classList.add('fade-out');
  }, duration);
}

// --- Snapshot & Summary Helpers ---
function getCurrentSummary() {
  const stats = analyzer.latest;
  return {
    cells: engine.aliveCount,
    maxGen: engine.maxGeneration,
    multiRatio: Math.round((stats.multicellularRatio || 0) * 100),
    bodies: stats.assemblyCount || 0,
    largestBody: stats.largestBody || 0,
    presetId: engine.config.presetId || 'vents',
  };
}

function buildSavePayload() {
  return {
    schema: 'primordia-v8',
    engine: engine.exportState(),
    history: analyzer.exportHistory(),
    camera: renderer.exportCamera(),
    ui: { speedMult, activeTool },
  };
}

function applySavedPayload(payload) {
  if (!payload || !payload.engine) return false;
  if (!engine.importState(payload.engine)) return false;

  if (payload.history) analyzer.importHistory(payload.history);
  else analyzer.reset();
  if (payload.camera) renderer.importCamera(payload.camera);
  if (payload.ui) {
    if (payload.ui.speedMult === 'max' || [1, 2, 4].includes(payload.ui.speedMult)) {
      setSpeed(payload.ui.speedMult);
    }
    if (payload.ui.activeTool) setTool(payload.ui.activeTool);
  }

  const p = PRESETS[engine.config.presetId] || PRESETS.vents;
  el.presetLabel.textContent = p.name;
  syncSlidersFromConfig();
  syncTogglesFromState();
  buildClimateMenu();
  renderChemMatrix();
  selectedCell = -1;
  selectedCellUid = 0;
  lastSelectedCluster = [];
  followSelected = false;
  updateOrganismInspector(null);
  analyzer.analyze(engine);
  updateTelemetryUI(analyzer.latest);
  return true;
}

function formatRelativeTime(ts) {
  if (!ts) return '刚刚';
  const sec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (sec < 8) return '刚刚';
  if (sec < 60) return `${sec} 秒前`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} 分钟前`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} 小时前`;
  return `${Math.floor(hr / 24)} 天前`;
}

function updateMemoryLabels() {
  const txt = memory.lastSavedAt ? `${formatRelativeTime(memory.lastSavedAt)}已保存` : '自动保存中';
  el.memSavedTime.textContent = txt;
  el.memStatusInline.textContent = memory.lastSavedAt
    ? `浏览器本地记忆 · ${txt}`
    : '浏览器自动记忆已启用';
  el.memDot.classList.toggle('saved', memory.lastSavedAt > 0);
}

async function saveAutosave(silent = true) {
  if (!hasActiveSession) return false;
  const summary = getCurrentSummary();
  const ok = await memory.saveAutosave(buildSavePayload(), summary);
  updateMemoryLabels();
  if (!silent) {
    showToast(ok ? `已保存当前进度（Gen ${summary.maxGen} · ${summary.cells} 细胞）` : '保存失败：浏览器存储受限');
  }
  return ok;
}

async function sharePayloadAsLink(payload, label = '当前世界') {
  try {
    const code = await encodeShareCode(payload);
    const base = `${location.origin}${location.pathname}`;
    const url = `${base}#save=${code}`;

    // Prefer native share sheet on mobile if URL fits cleanly, else clipboard
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(url);
      showToast(`已复制「${label}」分享链接（打开即恢复完整生态）`, 4200);
      return;
    }
    if (navigator.share) {
      await navigator.share({ title: `Primordia — ${label}`, url });
      showToast(`已呼出「${label}」系统分享`);
      return;
    }
    // Last fallback: show in paste box for manual copy
    openMainMenu('saves');
    el.importBox.classList.remove('hidden');
    el.inputSharePaste.value = url;
    el.inputSharePaste.select();
    showToast('已生成分享链接，请全选复制');
  } catch (_) {
    showToast('生成分享链接失败，建议使用「导出文件」分享');
  }
}

function downloadPayloadJSON(payload, filenamePrefix = 'primordia') {
  try {
    const json = memory.serializeToJSON(payload);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filenamePrefix}-${Date.now().toString(36)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('已导出完整生态存档 (.json)');
  } catch (_) {
    showToast('导出存档失败');
  }
}

// ==================== GAME MAIN MENU ====================
function switchMenuTab(tab) {
  for (const btn of el.menuTabs.querySelectorAll('.seg-btn')) {
    const active = btn.dataset.mtab === tab;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  }
  for (const pane of document.querySelectorAll('.mtab-pane')) {
    pane.classList.toggle('active', pane.id === `mtab-${tab}`);
  }
  if (tab === 'saves') renderSaveSlots();
}

el.menuTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('.seg-btn');
  if (btn) switchMenuTab(btn.dataset.mtab);
});

function buildMenuEnvGrid() {
  el.menuEnvGrid.innerHTML = '';
  for (const preset of Object.values(PRESETS)) {
    const card = document.createElement('button');
    card.className = 'env-card' + (selectedInitEnv === preset.id ? ' selected' : '');
    card.innerHTML = `
      <div class="env-card-title">${preset.name}</div>
      <div class="env-card-en">${preset.en}</div>
      <div class="env-card-desc">${preset.desc}</div>
    `;
    card.addEventListener('click', () => {
      selectedInitEnv = preset.id;
      buildMenuEnvGrid();
    });
    el.menuEnvGrid.appendChild(card);
  }
}

function buildPresetSavesList() {
  el.presetSavesList.innerHTML = '';
  for (const ps of PRESET_SAVES) {
    const envName = (PRESETS[ps.presetId] || PRESETS.vents).name;
    const card = document.createElement('div');
    card.className = 'slot-card';
    card.innerHTML = `
      <div class="slot-top">
        <span class="slot-name">${ps.name}</span>
        <span class="slot-pill">${envName}</span>
      </div>
      <div class="slot-meta">
        <span>Gen ${ps.summary.maxGen}</span>
        <span>·</span>
        <span>${ps.summary.cells} 细胞</span>
        <span>·</span>
        <span>多细胞 ${ps.summary.multiRatio}%</span>
        <span>·</span>
        <span>最大 ${ps.summary.largestBody} 细胞</span>
      </div>
      <div class="env-card-desc">${ps.desc}</div>
      <div class="slot-actions">
        <button class="apple-btn primary" data-load-preset="${ps.id}" style="flex:1">载入该演化世界</button>
      </div>
    `;
    card.querySelector('[data-load-preset]').addEventListener('click', async () => {
      const payload = await decodeShareCode(ps.code);
      if (payload && applySavedPayload(payload)) {
        enterGame();
        await saveAutosave(true);
        showToast(`已载入预设存档「${ps.name}」— Gen ${ps.summary.maxGen} · 多细胞 ${ps.summary.multiRatio}%`, 4000);
      } else {
        showToast('载入预设存档失败');
      }
    });
    el.presetSavesList.appendChild(card);
  }
}

async function renderSaveSlots() {
  const slots = await memory.listSlots();
  el.slotsList.innerHTML = '';

  if (slots.length === 0) {
    el.slotsList.innerHTML = `
      <div class="slots-empty">
        暂无手动存档槽。游戏会自动记忆最新进度，你也可以在上方随时创建多个命名存档或生成分享链接。
      </div>
    `;
    return;
  }

  for (const s of slots) {
    const envName = (PRESETS[s.summary?.presetId] || PRESETS.vents).name;
    const card = document.createElement('div');
    card.className = 'slot-card';
    card.innerHTML = `
      <div class="slot-top">
        <span class="slot-name"></span>
        <span class="slot-time">${formatRelativeTime(s.savedAt)}</span>
      </div>
      <div class="slot-meta">
        <span class="slot-pill">${envName}</span>
        <span>Gen ${s.summary?.maxGen || 1}</span>
        <span>·</span>
        <span>${s.summary?.cells || 0} 细胞</span>
        <span>·</span>
        <span>多细胞 ${s.summary?.multiRatio || 0}%</span>
      </div>
      <div class="slot-actions">
        <button class="apple-btn primary" data-act="load" style="flex:1">读取</button>
        <button class="apple-btn secondary" data-act="share">分享</button>
        <button class="apple-btn secondary" data-act="export">导出</button>
        <button class="apple-btn ghost danger-text" data-act="del">删除</button>
      </div>
    `;
    card.querySelector('.slot-name').textContent = s.name;

    card.querySelector('[data-act="load"]').addEventListener('click', async () => {
      const rec = await memory.loadSlot(s.id);
      if (rec && rec.payload && applySavedPayload(rec.payload)) {
        enterGame();
        await saveAutosave(true);
        showToast(`已读取存档「${s.name}」`);
      }
    });

    card.querySelector('[data-act="share"]').addEventListener('click', async () => {
      const rec = await memory.loadSlot(s.id);
      if (rec && rec.payload) await sharePayloadAsLink(rec.payload, s.name);
    });

    card.querySelector('[data-act="export"]').addEventListener('click', async () => {
      const rec = await memory.loadSlot(s.id);
      if (rec && rec.payload) downloadPayloadJSON(rec.payload, `primordia-${s.name}`);
    });

    card.querySelector('[data-act="del"]').addEventListener('click', async () => {
      await memory.deleteSlot(s.id);
      renderSaveSlots();
      showToast(`已删除存档「${s.name}」`);
    });

    el.slotsList.appendChild(card);
  }
}

function refreshContinueCard() {
  const meta = hasActiveSession ? getCurrentSummary() : memory.getAutosaveMeta();
  if (meta && meta.cells > 0) {
    const envName = (PRESETS[meta.presetId] || PRESETS.vents).name;
    el.btnMenuContinue.classList.remove('hidden');
    el.continueLabel.textContent = hasActiveSession ? '继续当前演化' : '继续上次记忆';
    el.continueMeta.textContent = `${envName} · Gen ${meta.maxGen || 1} · ${meta.cells} 细胞 · 多细胞 ${meta.multiRatio || 0}%`;
  } else {
    el.btnMenuContinue.classList.add('hidden');
  }
  el.btnMenuClose.classList.toggle('hidden', !hasActiveSession);
}

async function openMainMenu(defaultTab = 'new') {
  if (hasActiveSession) {
    await saveAutosave(true);
  }
  inMenu = true;
  closePopovers();
  closeInspector();
  refreshContinueCard();
  buildMenuEnvGrid();
  switchMenuTab(defaultTab);
  el.mainMenu.classList.remove('hidden');
  el.hudRoot.classList.add('hud-hidden');
  el.btnShowHud.classList.add('hidden');
}

function enterGame() {
  inMenu = false;
  hasActiveSession = true;
  el.mainMenu.classList.add('hidden');
  el.hudRoot.classList.remove('hud-hidden');
  el.btnShowHud.classList.add('hidden');
}

// Menu actions
el.btnOpenMenu.addEventListener('click', () => openMainMenu('new'));
el.btnMenuClose.addEventListener('click', () => {
  if (hasActiveSession) enterGame();
});

el.btnMenuContinue.addEventListener('click', async () => {
  if (hasActiveSession) {
    enterGame();
    return;
  }
  const saved = await memory.loadAutosave();
  if (saved && applySavedPayload(saved)) {
    enterGame();
    showToast(`已恢复演化记忆 · Gen ${engine.maxGeneration} · ${engine.aliveCount} 细胞`);
  } else {
    startNewWorld(selectedInitEnv);
  }
});

function startNewWorld(presetId) {
  engine.loadPreset(presetId);
  analyzer.reset();
  selectedCell = -1;
  selectedCellUid = 0;
  lastSelectedCluster = [];
  followSelected = false;
  cloneArmed = false;
  renderer.resetCamera();
  const p = PRESETS[presetId] || PRESETS.vents;
  el.presetLabel.textContent = p.name;
  syncSlidersFromConfig();
  buildClimateMenu();
  updateOrganismInspector(null);
  analyzer.analyze(engine);
  updateTelemetryUI(analyzer.latest);
  enterGame();
  saveAutosave(true);
  showToast(`新世界「${p.name}」已开启 — 观察随机单细胞自组织涌现`, 4000);
}

el.btnStartNew.addEventListener('click', () => startNewWorld(selectedInitEnv));

el.btnCreateSlot.addEventListener('click', async () => {
  const summary = getCurrentSummary();
  const envName = (PRESETS[summary.presetId] || PRESETS.vents).name;
  const custom = el.inputSlotName.value.trim();
  const name = custom || `${envName} · Gen ${summary.maxGen}`;
  await memory.saveSlot(name, buildSavePayload(), summary);
  el.inputSlotName.value = '';
  renderSaveSlots();
  showToast(`已保存至存档槽「${name}」`);
});

el.btnShareCurrent.addEventListener('click', () => {
  const envName = (PRESETS[engine.config.presetId] || PRESETS.vents).name;
  sharePayloadAsLink(buildSavePayload(), `${envName} Gen ${engine.maxGeneration}`);
});

el.btnShareInspector.addEventListener('click', () => {
  const envName = (PRESETS[engine.config.presetId] || PRESETS.vents).name;
  sharePayloadAsLink(buildSavePayload(), `${envName} Gen ${engine.maxGeneration}`);
});

el.btnToggleImport.addEventListener('click', () => {
  el.importBox.classList.toggle('hidden');
});

el.btnLoadPasted.addEventListener('click', async () => {
  const text = el.inputSharePaste.value.trim();
  if (!text) {
    showToast('请先粘贴分享链接或存档代码');
    return;
  }
  const payload = await decodeShareCode(text);
  if (payload && applySavedPayload(payload)) {
    el.inputSharePaste.value = '';
    el.importBox.classList.add('hidden');
    enterGame();
    await saveAutosave(true);
    showToast(`已载入分享世界 · Gen ${engine.maxGeneration} · ${engine.aliveCount} 细胞`);
  } else {
    showToast('无法解析该分享码，请确认内容完整');
  }
});

el.btnImportJsonMenu.addEventListener('click', () => el.inputImportFile.click());
el.btnImportSave.addEventListener('click', () => el.inputImportFile.click());
el.btnSaveNow.addEventListener('click', () => saveAutosave(false));
el.btnExportSave.addEventListener('click', () => downloadPayloadJSON(buildSavePayload(), `primordia-gen${engine.maxGeneration}`));
el.btnOpenSavesMenu.addEventListener('click', () => openMainMenu('saves'));
el.btnQuickSaves.addEventListener('click', () => openMainMenu('saves'));

el.inputImportFile.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  try {
    const text = await file.text();
    const payload = memory.parseFromJSON(text);
    if (payload && applySavedPayload(payload)) {
      enterGame();
      await saveAutosave(true);
      showToast(`已导入生态存档 · Gen ${engine.maxGeneration} · ${engine.aliveCount} 细胞`);
    } else {
      showToast('存档格式无效');
    }
  } catch (_) {
    showToast('无法解析该存档文件');
  }
});

// ==================== SEAMLESS EXTERNAL CLIMATE SWITCHING ====================
function buildClimateMenu() {
  el.presetList.innerHTML = '';
  for (const preset of Object.values(PRESETS)) {
    const btn = document.createElement('button');
    btn.className = 'preset-item' + (engine.config.presetId === preset.id ? ' active' : '');
    btn.innerHTML = `
      <div class="preset-item-head">
        <span class="preset-item-name">${preset.name}</span>
        <span class="preset-item-en">${preset.en}</span>
      </div>
      <div class="preset-item-desc">${preset.desc}</div>
    `;
    btn.addEventListener('click', () => {
      // Smoothly switch external climate while KEEPING ALL EVOLVED CELLS & PROGRESS!
      engine.setEnvironment(preset.id);
      el.presetLabel.textContent = preset.name;
      syncSlidersFromConfig();
      buildClimateMenu();
      closePopovers();
      saveAutosave(true);
      showToast(`外部环境已切换为「${preset.name}」— 已保留全部 ${engine.aliveCount} 个细胞与演化进度`, 4000);
    });
    el.presetList.appendChild(btn);
  }
}

el.btnResetSoup.addEventListener('click', () => {
  closePopovers();
  startNewWorld(engine.config.presetId);
});

// ==================== SLIDERS, TOGGLES & CHEMISTRY ====================
const sliderBindings = [
  { id: 'solarFlux', fmt: (v) => `${v.toFixed(2)}×` },
  { id: 'solarDrift', fmt: (v) => v.toFixed(2) },
  { id: 'stressLevel', fmt: (v) => v.toFixed(2) },
  { id: 'mutationRate', fmt: (v) => `${Math.round(v * 100)}%` },
  { id: 'energyShare', fmt: (v) => `${Math.round(v * 100)}%` },
  { id: 'metabolicCost', fmt: (v) => `${v.toFixed(2)}×` },
  { id: 'forceScale', fmt: (v) => `${v.toFixed(2)}×` },
];

function updateSliderTrack(input) {
  const min = parseFloat(input.min);
  const max = parseFloat(input.max);
  const val = parseFloat(input.value);
  const pct = ((val - min) / (max - min)) * 100;
  input.style.setProperty('--pct', `${Math.max(0, Math.min(100, pct)).toFixed(1)}%`);
}

function syncSlidersFromConfig() {
  for (const s of sliderBindings) {
    const input = document.getElementById(`sl-${s.id}`);
    const out = document.getElementById(`val-${s.id}`);
    if (!input || !out) continue;
    const val = engine.config[s.id];
    input.value = val;
    out.textContent = s.fmt(val);
    updateSliderTrack(input);
  }
}

for (const s of sliderBindings) {
  const input = document.getElementById(`sl-${s.id}`);
  const out = document.getElementById(`val-${s.id}`);
  if (!input) continue;
  input.addEventListener('input', () => {
    const val = parseFloat(input.value);
    engine.config[s.id] = val;
    out.textContent = s.fmt(val);
    updateSliderTrack(input);
  });
}

function applyLightTheme(light) {
  renderer.options.lightMode = light;
  document.body.classList.toggle('theme-light', light);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', light ? '#F4F5F8' : '#07090F');
}

function syncTogglesFromState() {
  document.getElementById('tg-fields').checked = renderer.options.showFields;
  document.getElementById('tg-bonds').checked = renderer.options.showBonds;
  document.getElementById('tg-halos').checked = renderer.options.showHalos;
  document.getElementById('tg-lightMode').checked = renderer.options.lightMode;
  document.getElementById('tg-abiogenesis').checked = engine.config.abiogenesis;
  applyLightTheme(renderer.options.lightMode);
}

document.getElementById('tg-fields').addEventListener('change', (e) => { renderer.options.showFields = e.target.checked; });
document.getElementById('tg-bonds').addEventListener('change', (e) => { renderer.options.showBonds = e.target.checked; });
document.getElementById('tg-halos').addEventListener('change', (e) => { renderer.options.showHalos = e.target.checked; });
document.getElementById('tg-lightMode').addEventListener('change', (e) => {
  applyLightTheme(e.target.checked);
  saveAutosave(true);
});
document.getElementById('tg-abiogenesis').addEventListener('change', (e) => { engine.config.abiogenesis = e.target.checked; });

function renderChemMatrix() {
  const wrap = el.chemMatrix;
  wrap.innerHTML = '';
  const n = ATOM_TYPES.length;
  wrap.appendChild(document.createElement('div'));
  for (let c = 0; c < n; c++) {
    const h = document.createElement('div');
    h.className = 'mat-head';
    h.title = `目标：${ATOM_TYPES[c].name}（${ATOM_TYPES[c].desc}）`;
    h.innerHTML = `<i class="dot" style="background:${ATOM_TYPES[c].color}"></i>`;
    wrap.appendChild(h);
  }
  for (let r = 0; r < n; r++) {
    const rh = document.createElement('div');
    rh.className = 'mat-head';
    rh.title = `主体：${ATOM_TYPES[r].name}（${ATOM_TYPES[r].desc}）`;
    rh.innerHTML = `<i class="dot" style="background:${ATOM_TYPES[r].color}"></i>`;
    wrap.appendChild(rh);

    for (let c = 0; c < n; c++) {
      const val = engine.matrix[r][c];
      const cell = document.createElement('button');
      cell.className = 'mat-cell';
      cell.textContent = (val >= 0 ? '+' : '') + val.toFixed(1);
      cell.title = `${ATOM_TYPES[r].name} → ${ATOM_TYPES[c].name}：点击步进调整`;
      styleMatrixCell(cell, val);
      cell.addEventListener('click', () => {
        let next = Math.round((engine.matrix[r][c] + 0.25) * 100) / 100;
        if (next > 0.85) next = -0.75;
        engine.matrix[r][c] = next;
        cell.textContent = (next >= 0 ? '+' : '') + next.toFixed(1);
        styleMatrixCell(cell, next);
      });
      wrap.appendChild(cell);
    }
  }
}

function styleMatrixCell(btn, val) {
  const mag = Math.min(1, Math.abs(val));
  btn.style.background = val >= 0
    ? `rgba(10, 132, 255, ${(0.08 + mag * 0.42).toFixed(2)})`
    : `rgba(255, 69, 58, ${(0.08 + mag * 0.42).toFixed(2)})`;
}

el.btnChemRandom.addEventListener('click', () => {
  engine.matrix = randomizeMatrix();
  renderChemMatrix();
  showToast('已生成全新的非对称细胞作用力法则');
});

el.btnChemDefault.addEventListener('click', () => {
  engine.matrix = cloneMatrix(DEFAULT_MATRIX);
  renderChemMatrix();
  showToast('已恢复默认生物物理作用力矩阵');
});

// ==================== INSPECTOR, POPOVERS & HUD CONTROLS ====================
function openInspector(tabName = null) {
  closePopovers();
  el.inspectorSheet.classList.remove('hidden');
  el.btnToggleInspector.setAttribute('aria-pressed', 'true');
  if (tabName) switchTab(tabName);
}

function closeInspector() {
  el.inspectorSheet.classList.add('hidden');
  el.btnToggleInspector.setAttribute('aria-pressed', 'false');
}

function switchTab(tabName) {
  for (const btn of el.inspectorTabs.querySelectorAll('.seg-btn')) {
    const active = btn.dataset.tab === tabName;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  }
  for (const pane of document.querySelectorAll('.tab-pane')) {
    pane.classList.toggle('active', pane.id === `tab-${tabName}`);
  }
}

el.inspectorTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('.seg-btn');
  if (btn) switchTab(btn.dataset.tab);
});

el.btnToggleInspector.addEventListener('click', () => {
  if (el.inspectorSheet.classList.contains('hidden')) openInspector();
  else closeInspector();
});
el.btnCloseInspector.addEventListener('click', closeInspector);

function closePopovers() {
  el.insightsPopover.classList.add('hidden');
  el.telemetryPill.setAttribute('aria-expanded', 'false');
  el.presetPopover.classList.add('hidden');
  el.btnPresetMenu.setAttribute('aria-expanded', 'false');
}

function toggleInsightsPopover(e) {
  e.stopPropagation();
  const willOpen = el.insightsPopover.classList.contains('hidden');
  closePopovers();
  if (willOpen) {
    updateMemoryLabels();
    el.insightsPopover.classList.remove('hidden');
    el.telemetryPill.setAttribute('aria-expanded', 'true');
  }
}

el.telemetryPill.addEventListener('click', toggleInsightsPopover);
el.mobileStatsPill.addEventListener('click', toggleInsightsPopover);

el.btnPresetMenu.addEventListener('click', (e) => {
  e.stopPropagation();
  const willOpen = el.presetPopover.classList.contains('hidden');
  closePopovers();
  if (willOpen) {
    el.presetPopover.classList.remove('hidden');
    el.btnPresetMenu.setAttribute('aria-expanded', 'true');
  }
});

document.addEventListener('click', (e) => {
  if (!e.target.closest('.top-left-cluster') && !e.target.closest('.preset-anchor')) {
    closePopovers();
  }
});

// Zen Mode
el.btnHideHud.addEventListener('click', () => {
  el.hudRoot.classList.add('hud-hidden');
  el.btnShowHud.classList.remove('hidden');
});
el.btnShowHud.addEventListener('click', () => {
  el.hudRoot.classList.remove('hud-hidden');
  el.btnShowHud.classList.add('hidden');
});

// Explicit Effortless Zoom Buttons
el.btnZoomIn.addEventListener('click', () => renderer.stepZoom(1.38));
el.btnZoomOut.addEventListener('click', () => renderer.stepZoom(1 / 1.38));
el.btnResetView.addEventListener('click', () => {
  followSelected = false;
  el.btnFollowOrg.classList.remove('active');
  el.btnFollowOrg.textContent = '追踪';
  renderer.resetCamera();
});

// Playback & Tool Dock
function setRunning(next) {
  running = next;
  el.iconPause.classList.toggle('hidden', !running);
  el.iconPlay.classList.toggle('hidden', running);
  el.liveDot.classList.toggle('paused', !running);
}

function setSpeed(mult) {
  speedMult = mult === 'max' ? 'max' : (parseInt(mult, 10) || 1);
  for (const b of el.speedGroup.querySelectorAll('.speed-btn')) {
    b.classList.toggle('active', String(b.dataset.speed) === String(speedMult));
  }
}

el.btnPlay.addEventListener('click', () => setRunning(!running));
el.speedGroup.addEventListener('click', (e) => {
  const btn = e.target.closest('.speed-btn');
  if (btn) {
    const val = btn.dataset.speed === 'max' ? 'max' : (parseInt(btn.dataset.speed, 10) || 1);
    setSpeed(val);
    if (val === 'max') {
      showToast('已开启 MAX 超级加速 — 全速演化中，随时可切回 1× 细致观察', 3200);
    }
  }
});

function setTool(tool) {
  activeTool = tool;
  cloneArmed = false;
  renderer.pointer.tool = tool;
  canvas.classList.toggle('mode-inspect', tool === 'inspect');
  for (const b of el.toolGroup.querySelectorAll('.tool-btn')) {
    b.classList.toggle('active', b.dataset.tool === tool);
  }
}

el.toolGroup.addEventListener('click', (e) => {
  const btn = e.target.closest('.tool-btn');
  if (btn) setTool(btn.dataset.tool);
});

// Organism Selection
function selectCellByIndex(idx) {
  selectedCell = idx;
  selectedCellUid = idx >= 0 && engine.alive[idx] ? engine.uid[idx] : 0;
}

function captureClusterUids(cells) {
  return cells.map((ci) => ({ idx: ci, uid: engine.uid[ci] }));
}

function selectLargestOrganism() {
  const latest = analyzer.analyze(engine);
  if (latest.largestBodyCells && latest.largestBodyCells.length > 0) {
    selectCellByIndex(latest.largestBodyCells[0]);
    const info = analyzer.inspectAssembly(engine, selectedCell);
    if (info) {
      lastSelectedCluster = captureClusterUids(info.cells);
      renderer.focusWorld(info.cx, info.cy, Math.max(renderer.targetZoom, 2.3));
      openInspector('org');
      updateOrganismInspector(info);
      showToast(`已锁定当前最大涌现生命体（${info.size} 个细胞）`);
    }
  } else {
    showToast('当前画布暂无存活细胞');
  }
}

el.btnFindLargest.addEventListener('click', () => { closePopovers(); selectLargestOrganism(); });
el.btnPickLargestOrg.addEventListener('click', selectLargestOrganism);

el.btnFollowOrg.addEventListener('click', () => {
  if (selectedCell < 0) return;
  followSelected = !followSelected;
  el.btnFollowOrg.classList.toggle('active', followSelected);
  el.btnFollowOrg.textContent = followSelected ? '追踪中' : '追踪';
});

el.btnCloneOrg.addEventListener('click', () => {
  if (selectedCell < 0 || !engine.alive[selectedCell]) return;
  cloneArmed = true;
  showToast('点击画布任意位置即可投放该生命体的克隆体', 4200);
});

el.btnClearOrg.addEventListener('click', () => {
  selectedCell = -1;
  selectedCellUid = 0;
  lastSelectedCluster = [];
  followSelected = false;
  cloneArmed = false;
  el.btnFollowOrg.classList.remove('active');
  el.btnFollowOrg.textContent = '追踪';
  updateOrganismInspector(null);
});

// ==================== CANVAS POINTER, PINCH-ZOOM & PAN ====================
const pointers = new Map();
let isDragging = false;
let dragMoved = false;
let lastSx = 0;
let lastSy = 0;
let lastPinchDist = 0;
let lastPinchMidX = 0;
let lastPinchMidY = 0;

function applyToolAt(sx, sy, prevSx, prevSy) {
  const w = renderer.screenToWorld(sx, sy);
  const rad = 22;
  if (activeTool === 'seed') {
    for (let k = 0; k < 4; k++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 14;
      engine.spawnPrimordialCell(w.x + Math.cos(a) * r, w.y + Math.sin(a) * r);
    }
  } else if (activeTool === 'light') {
    engine.fields.paintResource(w.x, w.y, rad, 0.32, 0.42);
  } else if (activeTool === 'toxin') {
    engine.fields.paintToxin(w.x, w.y, rad, 0.38);
  } else if (activeTool === 'swirl') {
    const scale = renderer.getScale();
    const vx = ((sx - prevSx) / scale) * 9.5;
    const vy = ((sy - prevSy) / scale) * 9.5;
    engine.fields.paintSwirl(w.x, w.y, rad * 1.15, vx, vy);
  }
}

canvas.addEventListener('pointerdown', (e) => {
  if (inMenu) return;
  try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

  if (pointers.size === 2) {
    const pts = Array.from(pointers.values());
    lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    lastPinchMidX = (pts[0].x + pts[1].x) * 0.5;
    lastPinchMidY = (pts[0].y + pts[1].y) * 0.5;
    isDragging = false;
    followSelected = false;
    el.btnFollowOrg.classList.remove('active');
    el.btnFollowOrg.textContent = '追踪';
    return;
  }

  if (cloneArmed && selectedCell >= 0 && engine.alive[selectedCell]) {
    const w = renderer.screenToWorld(e.clientX, e.clientY);
    const comp = engine.getConnectedComponent(selectedCell);
    const spawned = engine.cloneCluster(comp, w.x, w.y);
    cloneArmed = false;
    showToast(`已克隆并投放 ${spawned.length} 细胞涌现体`);
    return;
  }

  isDragging = true;
  dragMoved = false;
  lastSx = e.clientX;
  lastSy = e.clientY;

  if (activeTool !== 'inspect') {
    applyToolAt(e.clientX, e.clientY, e.clientX, e.clientY);
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (inMenu) return;
  renderer.pointer.sx = e.clientX;
  renderer.pointer.sy = e.clientY;
  renderer.pointer.active = e.pointerType === 'mouse';

  if (pointers.has(e.pointerId)) {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }

  // Simultaneous two-finger pinch-to-zoom & pan (Apple Maps/Photos feel)
  if (pointers.size === 2) {
    const pts = Array.from(pointers.values());
    const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    const midX = (pts[0].x + pts[1].x) * 0.5;
    const midY = (pts[0].y + pts[1].y) * 0.5;
    renderer.panByScreen(midX - lastPinchMidX, midY - lastPinchMidY);
    if (lastPinchDist > 6 && dist > 6) {
      renderer.zoomAt(dist / lastPinchDist, midX, midY);
    }
    lastPinchDist = dist;
    lastPinchMidX = midX;
    lastPinchMidY = midY;
    return;
  }

  if (!isDragging) return;

  const dx = e.clientX - lastSx;
  const dy = e.clientY - lastSy;
  if (Math.hypot(dx, dy) > 3) dragMoved = true;

  if (activeTool === 'inspect') {
    followSelected = false;
    el.btnFollowOrg.classList.remove('active');
    el.btnFollowOrg.textContent = '追踪';
    renderer.panByScreen(dx, dy);
  } else {
    applyToolAt(e.clientX, e.clientY, lastSx, lastSy);
  }

  lastSx = e.clientX;
  lastSy = e.clientY;
});

function handlePointerEnd(e) {
  const wasSingleClick = !inMenu && pointers.size === 1 && !dragMoved && activeTool === 'inspect';
  pointers.delete(e.pointerId);
  if (pointers.size < 2) lastPinchDist = 0;
  isDragging = false;

  if (wasSingleClick) {
    const w = renderer.screenToWorld(e.clientX, e.clientY);
    const hit = engine.findNearestCell(w.x, w.y, 14 / renderer.zoom + 3);
    if (hit >= 0) {
      selectCellByIndex(hit);
      const info = analyzer.inspectAssembly(engine, selectedCell);
      if (info) lastSelectedCluster = captureClusterUids(info.cells);
      openInspector('org');
      updateOrganismInspector(info);
    } else {
      selectCellByIndex(-1);
      lastSelectedCluster = [];
      followSelected = false;
      el.btnFollowOrg.classList.remove('active');
      el.btnFollowOrg.textContent = '追踪';
      updateOrganismInspector(null);
    }
  }
}

canvas.addEventListener('pointerup', handlePointerEnd);
canvas.addEventListener('pointercancel', handlePointerEnd);
canvas.addEventListener('pointerleave', () => { renderer.pointer.active = false; });

canvas.addEventListener(
  'wheel',
  (e) => {
    if (inMenu) return;
    e.preventDefault();
    const factor = Math.exp(-e.deltaY * 0.0014);
    renderer.zoomAt(factor, e.clientX, e.clientY);
  },
  { passive: false }
);

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  if (e.key === 'Escape') {
    if (inMenu && hasActiveSession) enterGame();
    else if (!inMenu) openMainMenu('new');
    return;
  }
  if (inMenu) return;
  if (e.code === 'Space') { e.preventDefault(); setRunning(!running); }
  else if (e.key === '1') setTool('inspect');
  else if (e.key === '2') setTool('seed');
  else if (e.key === '3') setTool('light');
  else if (e.key === '4') setTool('toxin');
  else if (e.key === '5') setTool('swirl');
  else if (e.key === '+' || e.key === '=') renderer.stepZoom(1.3);
  else if (e.key === '-' || e.key === '_') renderer.stepZoom(1 / 1.3);
  else if (e.key === '0') { followSelected = false; renderer.resetCamera(); }
  else if (e.key.toLowerCase() === 'm') setSpeed(speedMult === 'max' ? 1 : 'max');
  else if (e.key.toLowerCase() === 'i') {
    if (el.inspectorSheet.classList.contains('hidden')) openInspector();
    else closeInspector();
  } else if (e.key.toLowerCase() === 'h') {
    const hidden = el.hudRoot.classList.toggle('hud-hidden');
    el.btnShowHud.classList.toggle('hidden', !hidden);
  } else if (e.key.toLowerCase() === 's' && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    saveAutosave(false);
  }
});

window.addEventListener('resize', () => renderer.resize());

// Auto-save timers & lifecycle hooks
setInterval(() => { if (hasActiveSession) saveAutosave(true); }, 8000);
setInterval(updateMemoryLabels, 4000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && hasActiveSession) saveAutosave(true);
});
window.addEventListener('pagehide', () => {
  if (hasActiveSession) saveAutosave(true);
});

// ==================== TELEMETRY & INSPECTOR RENDERING ====================
function updateTelemetryUI(stats) {
  const multiPct = `${Math.round(stats.multicellularRatio * 100)}%`;
  el.mCells.textContent = stats.aliveCount;
  el.mMulti.textContent = multiPct;
  el.mBodies.textContent = stats.assemblyCount;
  el.mMaxBody.textContent = stats.largestBody;

  el.mmCells.textContent = stats.aliveCount;
  el.mmMulti.textContent = multiPct;
  el.mmBodies.textContent = stats.assemblyCount;
  el.mmMaxBody.textContent = stats.largestBody;

  el.zoomReadout.textContent = `${Math.round(renderer.zoom * 100)}%`;

  const arr = analyzer.history.multicellularRatio;
  if (arr.length >= 2) {
    const w = 60, h = 16;
    const stepX = w / (arr.length - 1);
    let d = '';
    for (let i = 0; i < arr.length; i++) {
      const x = (i * stepX).toFixed(1);
      const y = (h - Math.min(1, arr[i]) * (h - 2) - 1).toFixed(1);
      d += (i === 0 ? 'M' : 'L') + x + ',' + y;
    }
    el.sparkMulti.setAttribute('d', d);
  }

  el.insGen.textContent = `Gen ${stats.maxGen}`;
  el.insCoop.textContent = stats.coopActive || 0;
  el.insComp.textContent = stats.competeActive || 0;
  el.insMut.textContent = stats.mutationsTotal || 0;
  el.insBrains.textContent = stats.brainCount;
  el.insSymbio.textContent = stats.symbioticCount;
  el.insBonds.textContent = engine.bondTotal;

  // Render Top 3 competing macro-clades
  const clades = stats.topClades || [];
  if (clades.length > 0) {
    el.insClades.innerHTML = clades.map((c, idx) => {
      const rm = REPRO_MODES[c.repro] || REPRO_MODES[0];
      const bk = BOND_KINDS[c.bond] || BOND_KINDS[0];
      const pct = Math.max(1, Math.round(c.share * 100));
      return `<div class="clade-row"><i class="dot" style="background:hsl(${Math.round(c.hue)},88%,60%)"></i><strong>#${c.lineageId}</strong><span class="clade-tag">${rm.name}</span><span class="clade-tag">${bk.name}</span><span>变异 ${c.muts}</span><span class="clade-pct">${pct}%</span></div>`;
    }).join('');
  } else {
    el.insClades.innerHTML = '';
  }

  // Render 12-atomic stacked bar & legend cleanly
  if (el.insRoleBar.childElementCount !== ATOM_TYPES.length) {
    el.insRoleBar.innerHTML = ATOM_TYPES.map(
      (a) => `<span class="role-seg" style="background:${a.color};width:8%"></span>`
    ).join('');
    el.insAtomLegend.innerHTML = ATOM_TYPES.map(
      (a) => `<div class="atom-chip" title="${a.desc}"><i class="dot" style="background:${a.color}"></i><span>${a.name}</span><strong>0%</strong></div>`
    ).join('');
  }
  const segs = el.insRoleBar.children;
  const chips = el.insAtomLegend.children;
  for (let t = 0; t < ATOM_TYPES.length; t++) {
    const pct = Math.round((stats.typeMix[t] || 0) * 100);
    if (segs[t]) segs[t].style.width = `${pct}%`;
    if (chips[t]) chips[t].querySelector('strong').textContent = `${pct}%`;
  }

  // Render 4 evolvable reproduction strategies (胎生 / 卵生 / 孢子 / 有性)
  el.insFert.textContent = `${stats.fertilizations || 0} 次受精`;
  el.insFert.title = `当前休眠卵囊 ${stats.eggCount || 0} 枚 · 游动配子 ${stats.gameteCount || 0} 枚`;
  if (el.insReproBar.childElementCount !== REPRO_MODES.length) {
    el.insReproBar.innerHTML = REPRO_MODES.map(
      (r) => `<span class="role-seg" style="background:${r.color};width:25%"></span>`
    ).join('');
    el.insReproLegend.innerHTML = REPRO_MODES.map(
      (r) => `<div class="repro-chip" title="${r.desc}"><div class="repro-chip-top"><i class="dot" style="background:${r.color}"></i><span>${r.name}</span></div><strong>25%</strong></div>`
    ).join('');
  }
  const rSegs = el.insReproBar.children;
  const rChips = el.insReproLegend.children;
  for (let m = 0; m < REPRO_MODES.length; m++) {
    const pct = Math.round((stats.reproMix?.[m] || 0) * 100);
    if (rSegs[m]) rSegs[m].style.width = `${pct}%`;
    if (rChips[m]) rChips[m].querySelector('strong').textContent = `${pct}%`;
  }

  // Render 4 functional bond kinds (结构 / 肌肉 / 弹射 / 轴突) + catapult launch count
  el.insLaunches.textContent = `${stats.launches || 0} 次弹射`;
  if (el.insBondBar.childElementCount !== BOND_KINDS.length) {
    el.insBondBar.innerHTML = BOND_KINDS.map(
      (b) => `<span class="role-seg" style="background:${b.color};width:25%"></span>`
    ).join('');
    el.insBondLegend.innerHTML = BOND_KINDS.map(
      (b) => `<div class="repro-chip" title="${b.desc}"><div class="repro-chip-top"><i class="dot" style="background:${b.color}"></i><span>${b.name}</span></div><strong>0%</strong></div>`
    ).join('');
  }
  const bSegs = el.insBondBar.children;
  const bChips = el.insBondLegend.children;
  for (let k = 0; k < BOND_KINDS.length; k++) {
    const pct = Math.round((stats.bondKindMix?.[k] || 0) * 100);
    if (bSegs[k]) bSegs[k].style.width = `${pct}%`;
    if (bChips[k]) bChips[k].querySelector('strong').textContent = `${pct}%`;
  }
}

function updateOrganismInspector(info) {
  if (!info) {
    el.orgEmpty.classList.remove('hidden');
    el.orgDetail.classList.add('hidden');
    return;
  }

  el.orgEmpty.classList.add('hidden');
  el.orgDetail.classList.remove('hidden');

  const isMulti = info.size >= 2;
  el.orgTitle.textContent = info.isEgg
    ? '休眠带壳卵囊'
    : info.isGamete
      ? '游动有性配子'
      : info.hasBrain
        ? '智慧神经多细胞体'
        : info.size >= 8
          ? '高级多细胞生命体'
          : info.size >= 3
            ? '涌现多细胞体'
            : isMulti
              ? '共生双细胞'
              : '独立原子细胞';
  el.orgSub.textContent = `谱系 #${info.lineageId} · ${info.size} 像素细胞`;

  let badges = '';
  const rm = REPRO_MODES[info.reproMode ?? 0] || REPRO_MODES[0];
  const rmClass = rm.id === 'oviparous' ? 'egg' : rm.id === 'spore' ? 'spore' : rm.id === 'sexual' ? 'sexual' : 'embryo';
  if (info.isEgg) badges += `<span class="micro-tag egg">孵化中卵囊</span>`;
  else if (info.isGamete) badges += `<span class="micro-tag sexual">游动配子</span>`;
  else badges += `<span class="micro-tag ${rmClass}">${rm.name}系</span>`;

  if (info.hasBrain) badges += `<span class="micro-tag brain">策略迭代大脑</span>`;
  if (info.hasMuscle) badges += `<span class="micro-tag muscle">肌肉纤维</span>`;
  if (info.hasCatapult) badges += `<span class="micro-tag catapult">动量弹射器</span>`;
  if (info.hasAxon) badges += `<span class="micro-tag sexual">神经轴突</span>`;
  if (info.hasMembrane) badges += `<span class="micro-tag armor">微环境细胞壁</span>`;
  if (info.hasVenom) badges += `<span class="micro-tag symbio">毒腺捕杀</span>`;
  if (info.hasPump) badges += `<span class="micro-tag chimera">跨膜富集泵</span>`;
  if (info.parasitizingLinks && info.parasitizingLinks.length > 0) {
    badges += `<span class="micro-tag embryo">寄生吸食中 ×${info.parasitizingLinks.length}</span>`;
  } else if (info.hasLeech) {
    badges += `<span class="micro-tag embryo">寄生吸盘</span>`;
  }
  if (info.parasitizedByLinks && info.parasitizedByLinks.length > 0) {
    badges += `<span class="micro-tag jaw">正被寄生 ×${info.parasitizedByLinks.length}</span>`;
  }
  if (info.hasJaw) badges += `<span class="micro-tag jaw">可切连利齿</span>`;
  if (info.assemblingEmbryos > 0) badges += `<span class="micro-tag embryo">干细胞胚胎组装中</span>`;
  else if (info.hasStem) badges += `<span class="micro-tag">干细胞池</span>`;
  if (info.cooperatingLinks && info.cooperatingLinks.length > 0) {
    badges += `<span class="micro-tag symbio">跨体合作 ×${info.cooperatingLinks.length}</span>`;
  }
  if (info.maxMutCount > 0) {
    badges += `<span class="micro-tag sexual">变异 ×${info.maxMutCount}</span>`;
  }
  if (info.chimeric) badges += `<span class="micro-tag chimera">跨谱系嵌合</span>`;
  el.orgBadges.innerHTML = badges;

  // Dynamic 12-atomic bar & active organ pills
  let barHtml = '';
  let pillsHtml = '';
  for (let t = 0; t < ATOM_TYPES.length; t++) {
    const cnt = info.counts[t];
    if (cnt <= 0) continue;
    const pct = (cnt / info.size) * 100;
    const a = ATOM_TYPES[t];
    barHtml += `<span class="role-seg" style="background:${a.color};width:${pct.toFixed(1)}%"></span>`;
    pillsHtml += `<span class="org-atom-pill" title="${a.desc}"><i class="dot" style="background:${a.color}"></i>${a.name} ×${cnt}</span>`;
  }
  el.orgRoleBar.innerHTML = barHtml;
  el.orgAtomsGrid.innerHTML = pillsHtml;

  el.orgGen.textContent = `Gen ${info.maxGen}`;
  el.orgEnergy.textContent = info.totalEnergy.toFixed(2);
  el.orgPolicy.textContent = `${info.policyIters} 次`;
  el.orgNeural.textContent = `${Math.round(info.neuralActivity * 100)}%`;

  renderer.renderOrganismPreview(el.orgPreview, info);
}

// ==================== BOOTSTRAP & MAIN LOOP ====================
async function init() {
  buildMenuEnvGrid();
  buildPresetSavesList();
  buildClimateMenu();
  syncSlidersFromConfig();
  syncTogglesFromState();
  renderChemMatrix();
  setTool('inspect');

  // 1. Check for shared world in URL hash (#save=...)
  if (location.hash && location.hash.includes('save=')) {
    const shared = await decodeShareCode(location.hash);
    if (shared && applySavedPayload(shared)) {
      // Clean URL hash gently so refresh uses autosave cleanly
      try { history.replaceState(null, '', location.pathname); } catch (_) {}
      enterGame();
      await saveAutosave(true);
      showToast(`已载入分享的世界 · Gen ${engine.maxGeneration} · ${engine.aliveCount} 细胞`, 4500);
      requestAnimationFrame(loop);
      return;
    }
  }

  // 2. Load autosave quietly in background so Main Menu shows real living world + Continue card!
  const saved = await memory.loadAutosave();
  if (saved && applySavedPayload(saved)) {
    refreshContinueCard();
    updateMemoryLabels();
  } else {
    // Load the organically evolved Cambrian Dawn as a lush living backdrop for first-time Main Menu!
    const demo = await decodeShareCode(PRESET_SAVES[0].code);
    if (demo) applySavedPayload(demo);
    refreshContinueCard();
    updateMemoryLabels();
  }

  requestAnimationFrame(loop);
}

function loop() {
  try {
    if (running) {
      if (inMenu) {
        engine.step(0.05);
      } else if (speedMult === 'max') {
        // Adaptive time-budgeted MAX Warp: runs as many physics steps as fit within 13ms per frame!
        const t0 = performance.now();
        let done = 0;
        while (done < 48 && (done < 6 || performance.now() - t0 < 13)) {
          engine.step(0.05);
          done++;
        }
      } else {
        for (let s = 0; s < speedMult; s++) {
          engine.step(0.05);
        }
      }
    }

    let selectedInfo = null;
    if (!inMenu && selectedCell >= 0) {
      const stillSameCell = engine.alive[selectedCell] && engine.uid[selectedCell] === selectedCellUid;
      if (!stillSameCell) {
        const survivor = lastSelectedCluster.find((m) => engine.alive[m.idx] && engine.uid[m.idx] === m.uid);
        if (survivor) {
          selectedCell = survivor.idx;
          selectedCellUid = survivor.uid;
        } else {
          selectedCell = -1;
          selectedCellUid = 0;
          lastSelectedCluster = [];
          followSelected = false;
          el.btnFollowOrg.classList.remove('active');
          el.btnFollowOrg.textContent = '追踪';
          updateOrganismInspector(null);
        }
      }
      if (selectedCell >= 0) {
        selectedInfo = analyzer.inspectAssembly(engine, selectedCell);
        if (selectedInfo) {
          lastSelectedCluster = captureClusterUids(selectedInfo.cells);
          if (followSelected) renderer.focusWorld(selectedInfo.cx, selectedInfo.cy, null);
        }
      }
    }

    frameCount++;
    if (!inMenu) {
      if (frameCount % 6 === 0) {
        el.zoomReadout.textContent = `${Math.round(renderer.zoom * 100)}%`;
      }
      if (frameCount % 14 === 0) {
        const stats = analyzer.analyze(engine);
        updateTelemetryUI(stats);
        if (!el.inspectorSheet.classList.contains('hidden') && el.inspectorSheet.querySelector('#tab-org.active')) {
          updateOrganismInspector(selectedInfo);
        }
      } else if (selectedInfo && frameCount % 4 === 0 && !el.inspectorSheet.classList.contains('hidden')) {
        renderer.renderOrganismPreview(el.orgPreview, selectedInfo);
      }
    }

    renderer.render(analyzer, inMenu ? null : selectedInfo);
  } catch (err) {
    console.error('[Primordia loop recovered]', err);
  } finally {
    requestAnimationFrame(loop);
  }
}

init();
