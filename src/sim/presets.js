// Environmental pressure regimes and default biophysical interaction chemistry.
// No creatures or species are hardcoded here — only physical laws & environments.

export const ROLES = [
  { id: 'photo', name: '光合', en: 'Photo', color: '#30D158', rgb: [48, 209, 88] },
  { id: 'motile', name: '趋动', en: 'Motile', color: '#5AC8FA', rgb: [90, 200, 250] },
  { id: 'shield', name: '护膜', en: 'Shield', color: '#7D7AFF', rgb: [125, 122, 255] },
  { id: 'consume', name: '捕食', en: 'Consumer', color: '#FF5E57', rgb: [255, 94, 87] },
];

// Default 4x4 asymmetric social force matrix M[actorRole][targetRole] in [-1, 1].
// Positive = attraction, Negative = repulsion.
// Notice: Shield forms cohesive lateral membranes wrapping around Photo cores;
// Motile pushes off Photo/Shield creating emergent swimming; Consume hunts exposed Photo/Motile.
export const DEFAULT_MATRIX = [
  // target:  photo, motile, shield, consume
  [ 0.34,  0.24,  0.38, -0.52], // photo: clusters into inner core, drawn inside shield membrane, flees consumer
  [-0.36,  0.16, -0.18, -0.40], // motile: pushes against photo/shield (emergent tail propulsion!), flees consumer
  [ 0.44,  0.10,  0.36,  0.14], // shield: wraps photo core & links laterally with shield -> spontaneous cell membrane!
  [ 0.68,  0.42, -0.44, -0.22], // consume: hunts photo & motile, repelled by shield membrane & rival predators
];

export const DEFAULT_CONFIG = {
  worldW: 360,
  worldH: 225,
  solarFlux: 1.0,
  solarDrift: 0.45,
  stressLevel: 0.42,
  mutationRate: 0.14,
  energyShare: 0.52,
  metabolicCost: 1.0,
  forceScale: 1.0,
  abiogenesis: true,
  presetId: 'vents',
};

export const PRESETS = {
  vents: {
    id: 'vents',
    name: '原始热泉',
    en: 'Primordial Vents',
    desc: '温和的移动光斑与局部热液压力，适合观察单细胞首次自组织为多细胞生命体。',
    solarFlux: 1.08,
    solarDrift: 0.42,
    stressLevel: 0.38,
    mutationRate: 0.16,
    energyShare: 0.62,
    metabolicCost: 0.94,
    forceScale: 1.05,
    fieldPattern: 'vents',
    seedCount: 480,
  },
  tides: {
    id: 'tides',
    name: '潮汐光带',
    en: 'Photoperiod Tides',
    desc: '周期扫过的光照带与暗区，强力筛选能够协同游动追光的共生体。',
    solarFlux: 1.24,
    solarDrift: 0.88,
    stressLevel: 0.44,
    mutationRate: 0.18,
    energyShare: 0.65,
    metabolicCost: 0.96,
    forceScale: 1.18,
    fieldPattern: 'tides',
    seedCount: 520,
  },
  radiation: {
    id: 'radiation',
    name: '极端辐射',
    en: 'Harsh Selection',
    desc: '高强度游走毒性锋面，迫使细胞演化出外层护膜与内层产能的分工结构。',
    solarFlux: 1.32,
    solarDrift: 0.52,
    stressLevel: 0.72,
    mutationRate: 0.20,
    energyShare: 0.72,
    metabolicCost: 0.96,
    forceScale: 1.08,
    fieldPattern: 'radiation',
    seedCount: 540,
  },
  cambrian: {
    id: 'cambrian',
    name: '寒武纪竞争',
    en: 'Cambrian Pressure',
    desc: '稀薄光照与丰富有机碎屑，激发捕食者、防御者与高速群体的军备竞赛。',
    solarFlux: 1.02,
    solarDrift: 0.68,
    stressLevel: 0.42,
    mutationRate: 0.24,
    energyShare: 0.64,
    metabolicCost: 0.92,
    forceScale: 1.28,
    fieldPattern: 'cambrian',
    seedCount: 560,
  },
};

export function cloneMatrix(mat = DEFAULT_MATRIX) {
  return mat.map((row) => row.slice());
}

export function randomizeMatrix() {
  const m = [];
  for (let i = 0; i < 4; i++) {
    const row = [];
    for (let j = 0; j < 4; j++) {
      row.push(Math.round((Math.random() * 1.6 - 0.8) * 100) / 100);
    }
    m.push(row);
  }
  return m;
}
