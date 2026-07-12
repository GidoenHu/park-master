// ============================================
// 关卡数据定义
// ============================================
//
// 设计原则：
// 1. 渐进难度 - 每关引入1个新机制，不同时引入多个
// 2. 可行解保证 - 每个关卡必须存在物理上可行的完成路径
// 3. 容错空间 - 非极限关卡，通道和车位留有合理余量
// 4. 星级评定 - 三档（时间阈值），鼓励重玩优化
//
// 约束条件：
// - 最小转弯半径：基于 CAR_CONFIG 计算（约5.5单位）
// - 通道宽度：≥ 车宽(26) + 两侧各3单位余量 = 32
// - 车位尺寸：SPOT_W=65, SPOT_H=36（含余量）
//
// 所有坐标基于逻辑网格，渲染时按屏幕缩放
// ============================================

const SPOT_W = 65;  // 车位宽（车长50 + 两端各7.5余量）
const SPOT_H = 36;  // 车位高（车宽26 + 两侧各5余量）

const SPOT_W = 65;  // 车位宽（车长50 + 两端各7.5余量）
const SPOT_H = 36;  // 车位高（车宽26 + 两侧各5余量）

export const LEVELS = [
  // ---- 关卡 1：直进停车 ----
  {
    id: 1,
    name: '直进停车',
    description: '学会前进后退，直着开进空位',
    hint: 'W前进 S后退 AD转向',
    map: { width: 500, height: 450 },
    walls: [
      { x: 0, y: 0, w: 500, h: 10 },
      { x: 0, y: 440, w: 500, h: 10 },
      { x: 0, y: 0, w: 10, h: 450 },
      { x: 490, y: 0, w: 10, h: 450 },
    ],
    parkedCars: [],
    parkingSpots: [
      { x: 340, y: 300, w: SPOT_W, h: SPOT_H, angle: 0, target: true },
    ],
    player: { x: 100, y: 150, angle: 0 },
    timeLimit: 0,
    starThresholds: { three: 20, two: 35 },
    maxCollisions: 10,
    features: [],
  },

  // ---- 关卡 2：L 形弯道 ----
  {
    id: 2,
    name: 'L形弯道',
    description: '需要转弯才能到达车位',
    hint: '用 AD 转弯，注意提前减速',
    map: { width: 550, height: 480 },
    walls: [
      { x: 0, y: 0, w: 550, h: 10 },
      { x: 0, y: 470, w: 550, h: 10 },
      { x: 0, y: 0, w: 10, h: 480 },
      { x: 540, y: 0, w: 10, h: 480 },
      // L形内墙
      { x: 10, y: 220, w: 300, h: 10 },
      { x: 300, y: 220, w: 10, h: 120 },
    ],
    parkedCars: [],
    parkingSpots: [
      { x: 400, y: 360, w: SPOT_W, h: SPOT_H, angle: 90, target: true },
    ],
    player: { x: 100, y: 100, angle: 0 },
    timeLimit: 60,
    starThresholds: { three: 25, two: 40 },
    maxCollisions: 8,
    features: [],
  },

  // ---- 关卡 3：倒车入库 ----
  {
    id: 3,
    name: '倒车入库',
    description: '车位在两车之间，需要倒进去',
    hint: 'Space 切换 R 挡，S 倒车入位',
    map: { width: 550, height: 500 },
    walls: [
      { x: 0, y: 0, w: 550, h: 10 },
      { x: 0, y: 490, w: 550, h: 10 },
      { x: 0, y: 0, w: 10, h: 500 },
      { x: 540, y: 0, w: 10, h: 500 },
    ],
    parkedCars: [
      { x: 250, y: 310, w: 50, h: 26, angle: 90, color: '#e74c3c' },
      { x: 370, y: 310, w: 50, h: 26, angle: 90, color: '#3498db' },
    ],
    parkingSpots: [
      { x: 280, y: 260, w: SPOT_W, h: SPOT_H, angle: 90, target: true },
    ],
    player: { x: 100, y: 100, angle: 0 },
    timeLimit: 60,
    starThresholds: { three: 30, two: 45 },
    maxCollisions: 5,
    features: [],
  },

  // ---- 关卡 4：侧方停车 ----
  {
    id: 4,
    name: '侧方停车',
    description: '路边平行停车，塞进两车之间',
    hint: '先开到前车旁，再斜倒入库',
    map: { width: 650, height: 400 },
    walls: [
      { x: 0, y: 0, w: 650, h: 10 },
      { x: 0, y: 390, w: 650, h: 10 },
      { x: 0, y: 0, w: 10, h: 400 },
      { x: 640, y: 0, w: 10, h: 400 },
      // 路沿
      { x: 10, y: 10, w: 620, h: 70 },
    ],
    parkedCars: [
      { x: 170, y: 100, w: 50, h: 26, angle: 0, color: '#e67e22' },
      { x: 380, y: 100, w: 50, h: 26, angle: 0, color: '#9b59b6' },
    ],
    parkingSpots: [
      { x: 255, y: 82, w: SPOT_W, h: SPOT_H, angle: 0, target: true },
    ],
    player: { x: 120, y: 280, angle: 0 },
    timeLimit: 60,
    starThresholds: { three: 30, two: 45 },
    maxCollisions: 5,
    features: [],
  },

  // ---- 关卡 5：窄巷穿行 ----
  {
    id: 5,
    name: '窄巷穿行',
    description: '极窄通道加直角弯，精细操控',
    hint: '慢速前进，多次前后挪动过弯',
    map: { width: 450, height: 550 },
    walls: [
      { x: 0, y: 0, w: 450, h: 10 },
      { x: 0, y: 540, w: 450, h: 10 },
      { x: 0, y: 0, w: 10, h: 550 },
      { x: 440, y: 0, w: 10, h: 550 },
      // 窄巷 — 通道宽度 = 26(车宽) + 12(两侧各6余量) = 38
      { x: 150, y: 10, w: 10, h: 220 },
      { x: 150, y: 220, w: 170, h: 10 },
      { x: 310, y: 220, w: 10, h: 180 },
      { x: 200, y: 320, w: 120, h: 10 },
    ],
    parkedCars: [],
    parkingSpots: [
      { x: 230, y: 460, w: SPOT_W, h: SPOT_H, angle: 90, target: true },
    ],
    player: { x: 230, y: 70, angle: 90 },
    timeLimit: 90,
    starThresholds: { three: 40, two: 60 },
    maxCollisions: 8,
    features: [],
  },

  // ---- 关卡 6：极限掉头 ----
  {
    id: 6,
    name: '极限掉头',
    description: '死胡同里掉头，考验空间感',
    hint: '反复 W/S 挪动，配合满方向',
    map: { width: 380, height: 480 },
    walls: [
      { x: 0, y: 0, w: 380, h: 10 },
      { x: 0, y: 470, w: 380, h: 10 },
      { x: 0, y: 0, w: 10, h: 480 },
      { x: 370, y: 0, w: 10, h: 480 },
      // 死胡同 — 宽度 260，略大于最小掉头直径
      { x: 60, y: 10, w: 10, h: 360 },
      { x: 310, y: 10, w: 10, h: 360 },
    ],
    parkedCars: [],
    parkingSpots: [
      { x: 140, y: 30, w: SPOT_W, h: SPOT_H, angle: 180, target: true },
    ],
    player: { x: 190, y: 380, angle: 270 },
    timeLimit: 90,
    starThresholds: { three: 45, two: 65 },
    maxCollisions: 10,
    features: [],
  },

  // ---- 关卡 7：多步挪移 ----
  {
    id: 7,
    name: '多步挪移',
    description: '目标车位被挡，需要先挪开车',
    hint: '轻碰挡路车可以推开它',
    map: { width: 550, height: 480 },
    walls: [
      { x: 0, y: 0, w: 550, h: 10 },
      { x: 0, y: 470, w: 550, h: 10 },
      { x: 0, y: 0, w: 10, h: 480 },
      { x: 540, y: 0, w: 10, h: 480 },
    ],
    parkedCars: [
      { x: 310, y: 220, w: 50, h: 26, angle: 0, color: '#e74c3c', pushable: true },
    ],
    parkingSpots: [
      { x: 340, y: 280, w: SPOT_W, h: SPOT_H, angle: 0, target: true },
    ],
    player: { x: 80, y: 120, angle: 0 },
    timeLimit: 90,
    starThresholds: { three: 35, two: 55 },
    maxCollisions: 8,
    features: ['pushable-cars'],
  },

  // ---- 关卡 8：终极挑战 ----
  {
    id: 8,
    name: '终极挑战',
    description: '综合场景：窄道+弯道+限时',
    hint: '稳住心态，慢就是快',
    map: { width: 650, height: 550 },
    walls: [
      { x: 0, y: 0, w: 650, h: 10 },
      { x: 0, y: 540, w: 650, h: 10 },
      { x: 0, y: 0, w: 10, h: 550 },
      { x: 640, y: 0, w: 10, h: 550 },
      // 窄道
      { x: 10, y: 200, w: 260, h: 10 },
      { x: 260, y: 200, w: 10, h: 100 },
      // 弯道区域
      { x: 370, y: 10, w: 10, h: 180 },
      { x: 370, y: 280, w: 180, h: 10 },
      { x: 370, y: 280, w: 10, h: 140 },
    ],
    parkedCars: [
      { x: 460, y: 380, w: 50, h: 26, angle: 90, color: '#2ecc71' },
      { x: 560, y: 380, w: 50, h: 26, angle: 90, color: '#f39c12' },
    ],
    parkingSpots: [
      { x: 480, y: 330, w: SPOT_W, h: SPOT_H, angle: 90, target: true },
    ],
    player: { x: 80, y: 80, angle: 0 },
    timeLimit: 120,
    starThresholds: { three: 60, two: 90 },
    maxCollisions: 5,
    features: [],
  },
];

// 自由驾驶地图
export const FREE_DRIVE_MAP = {
  name: '自由练习场',
  description: '无时间限制，自由练习驾驶',
  map: { width: 700, height: 550 },
  walls: [
    { x: 0, y: 0, w: 700, h: 10 },
    { x: 0, y: 540, w: 700, h: 10 },
    { x: 0, y: 0, w: 10, h: 550 },
    { x: 690, y: 0, w: 10, h: 550 },
    // 练习障碍
    { x: 200, y: 200, w: 80, h: 10 },
    { x: 200, y: 200, w: 10, h: 80 },
    { x: 450, y: 320, w: 80, h: 10 },
    { x: 450, y: 320, w: 10, h: 80 },
  ],
  parkedCars: [
    { x: 300, y: 150, w: 50, h: 26, angle: 0, color: '#95a5a6' },
    { x: 500, y: 200, w: 50, h: 26, angle: 90, color: '#7f8c8d' },
  ],
  parkingSpots: [
    { x: 300, y: 80, w: SPOT_W, h: SPOT_H, angle: 0, target: true },
    { x: 550, y: 420, w: SPOT_W, h: SPOT_H, angle: 90, target: true },
    { x: 80, y: 420, w: SPOT_W, h: SPOT_H, angle: 180, target: true },
  ],
  player: { x: 350, y: 300, angle: 0 },
  timeLimit: 0,
  starThresholds: { three: 0, two: 0 },
  maxCollisions: 999,
  features: [],
};
