// 10 Atomic Cell Primitives (2x5 Periodic Table of Living Pixels)
// Zero hardcoded organisms — membranes, latching leeches, switchable cut/relink fangs,
// digestive guts, visible umbilical assembly, and emergent neural brains self-organize.

export const ATOM_TYPES = [
  {
    id: 'photo',
    idx: 0,
    name: '光合',
    en: 'Photo',
    color: '#22E568',
    hue: 142,
    desc: '吸收光照转化为生命能量',
  },
  {
    id: 'armor',
    idx: 1,
    name: '护膜',
    en: 'Armor',
    color: '#5E72FF',
    hue: 232,
    desc: '94%强防御，侧向闭合自发形成保护细胞膜',
  },
  {
    id: 'fang',
    idx: 2,
    name: '利齿',
    en: 'Fang',
    color: '#FF3B30',
    hue: 3,
    desc: '可切换连接：受神经控制切断敌键/松口，或主动钳咬重连抓取',
  },
  {
    id: 'leech',
    idx: 3,
    name: '汲取',
    en: 'Leech',
    color: '#FF2A85',
    hue: 334,
    desc: '直接咬住异族生命体建立虹吸系绳，持续抽干其全身能量供给己方',
  },
  {
    id: 'digest',
    idx: 4,
    name: '消化',
    en: 'Digest',
    color: '#FF9500',
    hue: 35,
    desc: '高速吞噬碎屑与有机质，消化利齿撕裂释放的养分',
  },
  {
    id: 'vault',
    idx: 5,
    name: '储囊',
    en: 'Vault',
    color: '#FFE033',
    hue: 51,
    desc: '3.5倍超大容量能量心脏，持续均衡泵送全身器官',
  },
  {
    id: 'motor',
    idx: 6,
    name: '运动',
    en: 'Motor',
    color: '#00D4FF',
    hue: 190,
    desc: '受神经电信号驱动产生高速定向推进力',
  },
  {
    id: 'sensor',
    idx: 7,
    name: '感应',
    en: 'Sensor',
    color: '#00F5B8',
    hue: 165,
    desc: '远距探测光源、猎物、寄生虫与利齿威胁，发出电脉冲',
  },
  {
    id: 'neuron',
    idx: 8,
    name: '神经',
    en: 'Neuron',
    color: '#C054FF',
    hue: 278,
    desc: '整合电信号与短期记忆，控制运动、利齿切连与繁殖，涌现大脑',
  },
  {
    id: 'spore',
    idx: 9,
    name: '生殖',
    en: 'Spore',
    color: '#FF85D0',
    hue: 322,
    desc: '育儿囊：通过脐带可见组装子代胚胎，成形后物理断键释放',
  },
];

export const ROLES = ATOM_TYPES;

// Default 10x10 asymmetric social force matrix M[actorType][targetType] in [-1, 1].
export const DEFAULT_MATRIX = [
  // tgt:      Photo  Armor  Fang   Leech  Digest Vault  Motor  Sensor Neuron Spore
  /* 0 Photo  */ [ 0.28,  0.40, -0.58, -0.62, -0.20,  0.44,  0.18,  0.22,  0.26,  0.34],
  /* 1 Armor  */ [ 0.48,  0.48,  0.16, -0.10,  0.42,  0.48,  0.12,  0.26,  0.44,  0.38],
  /* 2 Fang   */ [ 0.70, -0.15, -0.24,  0.48,  0.48,  0.72,  0.36,  0.36,  0.30,  0.60],
  /* 3 Leech  */ [ 0.78, -0.26, -0.42, -0.28,  0.40,  0.84,  0.46,  0.42,  0.38,  0.70],
  /* 4 Digest */ [ 0.40,  0.36,  0.54,  0.36,  0.22,  0.44,  0.22,  0.28,  0.30,  0.42],
  /* 5 Vault  */ [ 0.44,  0.42, -0.50, -0.58,  0.40,  0.22,  0.16,  0.24,  0.40,  0.48],
  /* 6 Motor  */ [-0.34, -0.22, -0.30, -0.28, -0.20, -0.28,  0.16,  0.16,  0.28, -0.16],
  /* 7 Sensor */ [ 0.18,  0.24, -0.32, -0.38,  0.20,  0.22,  0.18, -0.12,  0.50,  0.14],
  /* 8 Neuron */ [ 0.26,  0.38,  0.24,  0.22,  0.26,  0.38,  0.30,  0.50,  0.46,  0.32],
  /* 9 Spore  */ [ 0.34,  0.34, -0.52, -0.56,  0.36,  0.48,  0.10,  0.14,  0.30, -0.22],
];

export const DEFAULT_CONFIG = {
  worldW: 440,
  worldH: 300,
  solarFlux: 1.12,
  solarDrift: 0.42,
  stressLevel: 0.40,
  mutationRate: 0.19,
  energyShare: 0.68,
  metabolicCost: 0.92,
  forceScale: 1.05,
  abiogenesis: true,
  presetId: 'vents',
};

export const PRESETS = {
  vents: {
    id: 'vents',
    name: '原始热泉',
    en: 'Primordial Vents',
    desc: '温和移动光斑与局部热液压力，适合观察 10 种原子细胞组装为有膜、汲取、利齿与大脑的多细胞体。',
    solarFlux: 1.14,
    solarDrift: 0.42,
    stressLevel: 0.38,
    mutationRate: 0.19,
    energyShare: 0.68,
    metabolicCost: 0.91,
    forceScale: 1.05,
    fieldPattern: 'vents',
    seedCount: 540,
  },
  tides: {
    id: 'tides',
    name: '潮汐光带',
    en: 'Photoperiod Tides',
    desc: '周期扫过的光照带与暗区，强力筛选「感应→神经大脑→运动/利齿」协同追光与捕猎的智慧生命。',
    solarFlux: 1.28,
    solarDrift: 0.88,
    stressLevel: 0.46,
    mutationRate: 0.20,
    energyShare: 0.70,
    metabolicCost: 0.94,
    forceScale: 1.18,
    fieldPattern: 'tides',
    seedCount: 560,
  },
  radiation: {
    id: 'radiation',
    name: '极端辐射',
    en: 'Harsh Selection',
    desc: '高强度游走毒性锋面，强迫演化出致密靛蓝细胞膜包裹光合、储囊与神经中枢的高防结构。',
    solarFlux: 1.36,
    solarDrift: 0.52,
    stressLevel: 0.76,
    mutationRate: 0.21,
    energyShare: 0.75,
    metabolicCost: 0.94,
    forceScale: 1.08,
    fieldPattern: 'radiation',
    seedCount: 580,
  },
  cambrian: {
    id: 'cambrian',
    name: '寒武纪竞争',
    en: 'Cambrian Arms Race',
    desc: '丰富有机碎屑与捕食竞争，激发「汲取吸盘+可切连利齿+消化」猎手与强防神经生命体的军备竞赛。',
    solarFlux: 1.08,
    solarDrift: 0.68,
    stressLevel: 0.45,
    mutationRate: 0.24,
    energyShare: 0.68,
    metabolicCost: 0.90,
    forceScale: 1.26,
    fieldPattern: 'cambrian',
    seedCount: 600,
  },
};

export function cloneMatrix(mat = DEFAULT_MATRIX) {
  return mat.map((row) => row.slice());
}

export function randomizeMatrix() {
  const n = ATOM_TYPES.length;
  const m = [];
  for (let i = 0; i < n; i++) {
    const row = [];
    for (let j = 0; j < n; j++) {
      row.push(Math.round((Math.random() * 1.5 - 0.75) * 100) / 100);
    }
    m.push(row);
  }
  return m;
}
