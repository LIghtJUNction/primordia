// 12 Strict-Locality Atomic Cell Primitives (3x4 Biological Periodic Table)
// ZERO god-view: ONLY Sensor perceives external fields/neighbors; Motor/Venom/Fang are blind without Sensor/Neuron!
// Dedicated totipotent Stem cells differentiate into specialized organs & visibly assemble embryos on Spore cords.

export const ATOM_TYPES = [
  {
    id: 'stem',
    idx: 0,
    name: '干细胞',
    en: 'Stem',
    color: '#F1F5F9',
    hue: 210,
    isNeutral: true,
    desc: '全能分化核心：不对称分裂分化为各类器官，在脐带上逐细胞组装新生命',
  },
  {
    id: 'photo',
    idx: 1,
    name: '光合',
    en: 'Photo',
    color: '#22E568',
    hue: 142,
    desc: '吸收局部光照转化为生命能量',
  },
  {
    id: 'armor',
    idx: 2,
    name: '细胞壁',
    en: 'Wall',
    color: '#5E72FF',
    hue: 232,
    desc: '94%强防御并物理阻断扩散，闭合隔离内外微环境',
  },
  {
    id: 'pump',
    idx: 3,
    name: '转运',
    en: 'Pump',
    color: '#FFE033',
    hue: 51,
    desc: '跨膜富集传输 + 3.5倍储囊：向内富集营养、向外排毒并泵送全身能量',
  },
  {
    id: 'venom',
    idx: 4,
    name: '毒腺',
    en: 'Venom',
    color: '#A3E635',
    hue: 84,
    desc: '直接触碰或受神经指令时分泌同族免疫生物毒液，毒杀异族供消化',
  },
  {
    id: 'fang',
    idx: 5,
    name: '利齿',
    en: 'Fang',
    color: '#FF3B30',
    hue: 3,
    desc: '受神经信号切换：切断敌键与寄生吸盘，或主动钳咬重连抓取',
  },
  {
    id: 'leech',
    idx: 6,
    name: '汲取',
    en: 'Leech',
    color: '#FF2A85',
    hue: 334,
    desc: '单向寄生吸盘：咬住异族建立单向寄生关系（宿主→寄生体），持续抽吸宿主全身能量',
  },
  {
    id: 'digest',
    idx: 7,
    name: '消化',
    en: 'Digest',
    color: '#FF9500',
    hue: 35,
    desc: '高效吞噬被毒杀/撕裂后富集在细胞壁内的有机碎屑，转化为能量',
  },
  {
    id: 'motor',
    idx: 8,
    name: '运动',
    en: 'Motor',
    color: '#00B4FF',
    hue: 202,
    desc: '盲态推进器官：接收感应/神经电信号转化为高速定向物理推力',
  },
  {
    id: 'sensor',
    idx: 9,
    name: '感应',
    en: 'Sensor',
    color: '#00F5B8',
    hue: 165,
    desc: '唯一局部感知器官：探测周边光/养/毒与邻近异族，向神经输出特征信号',
  },
  {
    id: 'neuron',
    idx: 10,
    name: '神经',
    en: 'Neuron',
    color: '#C054FF',
    hue: 278,
    desc: '活体计算大脑：处理感应信号并在线迭代策略，控制运动/利齿/毒腺/转运/生殖',
  },
  {
    id: 'spore',
    idx: 11,
    name: '生殖',
    en: 'Repro',
    color: '#FF85D0',
    hue: 322,
    desc: '可演化繁殖器官：随基因演化出胎生脐带、带壳卵生、孢子播撒或有性配子融合',
  },
];

export const REPRO_MODES = [
  { id: 'viviparous', idx: 0, name: '胎生', en: 'Viviparous', color: '#FF85D0', desc: '通过脐带在母体旁逐细胞组装出多细胞幼体后释放' },
  { id: 'oviparous',  idx: 1, name: '卵生', en: 'Oviparous',  color: '#FBBF24', desc: '产下高能带壳休眠卵，抵御恶劣环境并在适宜时破壳发育' },
  { id: 'spore',      idx: 2, name: '孢子', en: 'Spore',      color: '#34D399', desc: '一次裂解播撒多颗轻盈微孢子，顺流体远距离殖民新领地' },
  { id: 'sexual',     idx: 3, name: '有性', en: 'Sexual',     color: '#A78BFA', desc: '释放游动配子，与异族配子融合受精并发生基因交叉重组' },
];

export const BOND_KINDS = [
  { id: 'struct', idx: 0, name: '结构', en: 'Collagen', color: '#94A3B8', desc: '稳固结构韧带：维系细胞形态与能量扩散' },
  { id: 'muscle', idx: 1, name: '肌肉', en: 'Muscle',   color: '#FF8A4C', desc: '主动收缩肌肉纤维：受神经或肌源节律驱动伸缩，驱动蠕动与摆尾' },
  { id: 'spring', idx: 2, name: '弹射', en: 'Catapult', color: '#38BDF8', desc: '蓄能弹射器：蓄满弹性势能后瞬间断开，严格按动量守恒把两端高速发射' },
  { id: 'axon',   idx: 3, name: '轴突', en: 'Axon',     color: '#C084FC', desc: '高速神经轴突：长距柔顺连接，2.2×强化生物电信号传导' },
];

export const ROLES = ATOM_TYPES;

// Default 12x12 local short-range active-matter matrix M[actorType][targetType] in [-1, 1].
// Order: 0:Stem 1:Photo 2:Wall 3:Pump 4:Venom 5:Fang 6:Leech 7:Digest 8:Motor 9:Sensor 10:Neuron 11:Spore
export const DEFAULT_MATRIX = [
  /* 0 Stem   */ [ 0.24,  0.42,  0.46,  0.48,  0.22, -0.40, -0.48,  0.34,  0.22,  0.28,  0.38,  0.42],
  /* 1 Photo  */ [ 0.40,  0.24,  0.44,  0.46, -0.18, -0.56, -0.60, -0.16,  0.18,  0.22,  0.26,  0.34],
  /* 2 Wall   */ [ 0.46,  0.48,  0.52,  0.50,  0.36,  0.18, -0.10,  0.44,  0.12,  0.26,  0.44,  0.38],
  /* 3 Pump   */ [ 0.46,  0.44,  0.52,  0.22,  0.32, -0.42, -0.48,  0.52,  0.18,  0.26,  0.40,  0.48],
  /* 4 Venom  */ [ 0.26,  0.46,  0.36,  0.34,  0.16,  0.48,  0.38,  0.56,  0.22,  0.28,  0.34,  0.24],
  /* 5 Fang   */ [ 0.56,  0.68, -0.14,  0.66,  0.48, -0.24,  0.48,  0.52,  0.34,  0.34,  0.32,  0.58],
  /* 6 Leech  */ [ 0.68,  0.76, -0.24,  0.80, -0.20, -0.42, -0.28,  0.40,  0.44,  0.40,  0.38,  0.68],
  /* 7 Digest */ [ 0.34,  0.38,  0.42,  0.50,  0.56,  0.54,  0.36,  0.22,  0.22,  0.28,  0.30,  0.42],
  /* 8 Motor  */ [-0.26, -0.34, -0.22, -0.24, -0.18, -0.28, -0.26, -0.18,  0.16,  0.20,  0.34, -0.16],
  /* 9 Sensor */ [ 0.28,  0.20,  0.26,  0.24,  0.18, -0.28, -0.34,  0.20,  0.22, -0.12,  0.54,  0.16],
  /*10 Neuron */ [ 0.38,  0.26,  0.38,  0.40,  0.34,  0.30,  0.26,  0.28,  0.36,  0.54,  0.48,  0.34],
  /*11 Spore  */ [ 0.44,  0.34,  0.34,  0.48,  0.16, -0.52, -0.56,  0.36,  0.10,  0.14,  0.32, -0.22],
];

export const DEFAULT_CONFIG = {
  worldW: 440,
  worldH: 300,
  solarFlux: 1.14,
  solarDrift: 0.42,
  stressLevel: 0.40,
  mutationRate: 0.19,
  energyShare: 0.70,
  metabolicCost: 0.90,
  forceScale: 1.05,
  abiogenesis: true,
  presetId: 'vents',
};

export const PRESETS = {
  vents: {
    id: 'vents',
    name: '原始热泉',
    en: 'Primordial Vents',
    desc: '零上帝视角纯局部演化：干细胞分化出细胞壁、转运泵、毒腺、感应与策略计算大脑。',
    solarFlux: 1.16,
    solarDrift: 0.42,
    stressLevel: 0.38,
    mutationRate: 0.19,
    energyShare: 0.70,
    metabolicCost: 0.89,
    forceScale: 1.05,
    fieldPattern: 'vents',
    seedCount: 560,
  },
  tides: {
    id: 'tides',
    name: '潮汐光带',
    en: 'Photoperiod Tides',
    desc: '运动细胞本身失明，周期扫过的光带强力筛选「感应→计算神经→运动」智慧追光生命。',
    solarFlux: 1.30,
    solarDrift: 0.88,
    stressLevel: 0.46,
    mutationRate: 0.20,
    energyShare: 0.72,
    metabolicCost: 0.92,
    forceScale: 1.18,
    fieldPattern: 'tides',
    seedCount: 580,
  },
  radiation: {
    id: 'radiation',
    name: '极端辐射',
    en: 'Harsh Selection',
    desc: '高强度毒性锋面迫使干细胞分化出闭合细胞壁隔离微环境，配合转运泵富集营养与排毒。',
    solarFlux: 1.38,
    solarDrift: 0.52,
    stressLevel: 0.76,
    mutationRate: 0.21,
    energyShare: 0.76,
    metabolicCost: 0.92,
    forceScale: 1.08,
    fieldPattern: 'radiation',
    seedCount: 600,
  },
  cambrian: {
    id: 'cambrian',
    name: '寒武纪竞争',
    en: 'Cambrian Arms Race',
    desc: '高强度生存竞争，激发毒腺围杀消化、汲取寄生、可切连利齿与实时迭代策略大脑的军备竞赛。',
    solarFlux: 1.10,
    solarDrift: 0.68,
    stressLevel: 0.45,
    mutationRate: 0.24,
    energyShare: 0.70,
    metabolicCost: 0.89,
    forceScale: 1.26,
    fieldPattern: 'cambrian',
    seedCount: 620,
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
