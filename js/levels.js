// 关卡数据定义
// 所有坐标基于逻辑网格（1000×700），渲染时按屏幕缩放

const SPOT_W = 50;  // 车位宽
const SPOT_H = 25;  // 车位高

export const LEVELS = [
  // ---- 关卡 1：直进停车 ----
  {
    id: 1,
    name: '直进停车',
    description: '学会前进后退，直着开进空位',
    hint: '↑前进 ↓刹车 ←→转向',
    map: { width: 500, height: 450 },
    walls: [
      // 外围墙
      { x: 0, y: 0, w: 500, h: 10 },      // 上
      { x: 0, y: 440, w: 500, h: 10 },     // 下
      { x: 0, y: 0, w: 10, h: 450 },       // 左
      { x: 490, y: 0, w: 10, h: 450 },     // 右
    ],
    parkedCars: [],
    parkingSpots: [
      { x: 350, y: 300, w: SPOT_W, h: SPOT_H, angle: 0, target: true },
    ],
    player: { x: 100, y: 150, angle: 0 },
    timeLimit: 0, // 无限时
    starThresholds: { three: 20, two: 35 },
    maxCollisions: 10,
    features: [],
  },

  // ---- 关卡 2：L 形弯道 ----
  {
    id: 2,
    name: 'L形弯道',
    description: '需要转弯才能到达车位',
    hint: '学会用 ←→ 转弯',
    map: { width: 600, height: 500 },
    walls: [
      // 外墙
      { x: 0, y: 0, w: 600, h: 10 },
      { x: 0, y: 490, w: 600, h: 10 },
      { x: 0, y: 0, w: 10, h: 500 },
      { x: 590, y: 0, w: 10, h: 500 },
      // 内墙形成 L 形通道
      { x: 10, y: 200, w: 350, h: 10 },
      { x: 350, y: 200, w: 10, h: 150 },
    ],
    parkedCars: [],
    parkingSpots: [
      { x: 450, y: 380, w: SPOT_W, h: SPOT_H, angle: 90, target: true },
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
    hint: 'Shift 切换 R 挡倒车',
    map: { width: 600, height: 500 },
    walls: [
      { x: 0, y: 0, w: 600, h: 10 },
      { x: 0, y: 490, w: 600, h: 10 },
      { x: 0, y: 0, w: 10, h: 500 },
      { x: 590, y: 0, w: 10, h: 500 },
    ],
    parkedCars: [
      { x: 280, y: 320, w: 38, h: 18, angle: 90, color: '#e74c3c' },
      { x: 380, y: 320, w: 38, h: 18, angle: 90, color: '#3498db' },
    ],
    parkingSpots: [
      { x: 305, y: 280, w: SPOT_W, h: SPOT_H, angle: 90, target: true },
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
    map: { width: 700, height: 400 },
    walls: [
      { x: 0, y: 0, w: 700, h: 10 },
      { x: 0, y: 390, w: 700, h: 10 },
      { x: 0, y: 0, w: 10, h: 400 },
      { x: 690, y: 0, w: 10, h: 400 },
      // 路沿
      { x: 10, y: 10, w: 680, h: 60 },
    ],
    parkedCars: [
      { x: 200, y: 90, w: 38, h: 18, angle: 0, color: '#e67e22' },
      { x: 420, y: 90, w: 38, h: 18, angle: 0, color: '#9b59b6' },
    ],
    parkingSpots: [
      { x: 280, y: 73, w: SPOT_W, h: SPOT_H, angle: 0, target: true },
    ],
    player: { x: 150, y: 300, angle: 0 },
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
    map: { width: 500, height: 600 },
    walls: [
      { x: 0, y: 0, w: 500, h: 10 },
      { x: 0, y: 590, w: 500, h: 10 },
      { x: 0, y: 0, w: 10, h: 600 },
      { x: 490, y: 0, w: 10, h: 600 },
      // 窄巷墙体 - 左侧
      { x: 180, y: 10, w: 10, h: 250 },
      { x: 180, y: 250, w: 200, h: 10 },
      { x: 180, y: 250, w: 10, h: 200 },
      // 右侧补充
      { x: 370, y: 10, w: 10, h: 150 },
      { x: 250, y: 350, w: 130, h: 10 },
    ],
    parkedCars: [],
    parkingSpots: [
      { x: 280, y: 500, w: SPOT_W, h: SPOT_H, angle: 90, target: true },
    ],
    player: { x: 280, y: 80, angle: 90 },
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
    hint: '反复前进后退，利用最大转向角',
    map: { width: 400, height: 500 },
    walls: [
      { x: 0, y: 0, w: 400, h: 10 },
      { x: 0, y: 490, w: 400, h: 10 },
      { x: 0, y: 0, w: 10, h: 500 },
      { x: 390, y: 0, w: 10, h: 500 },
      // 死胡同内墙
      { x: 60, y: 10, w: 10, h: 380 },
      { x: 330, y: 10, w: 10, h: 380 },
    ],
    parkedCars: [],
    parkingSpots: [
      { x: 150, y: 30, w: SPOT_W, h: SPOT_H, angle: 180, target: true },
    ],
    player: { x: 195, y: 400, angle: 270 },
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
    map: { width: 600, height: 500 },
    walls: [
      { x: 0, y: 0, w: 600, h: 10 },
      { x: 0, y: 490, w: 600, h: 10 },
      { x: 0, y: 0, w: 10, h: 500 },
      { x: 590, y: 0, w: 10, h: 500 },
    ],
    parkedCars: [
      // 挡路车（可被推动）
      { x: 330, y: 240, w: 38, h: 18, angle: 0, color: '#e74c3c', pushable: true },
    ],
    parkingSpots: [
      { x: 380, y: 280, w: SPOT_W, h: SPOT_H, angle: 0, target: true },
    ],
    player: { x: 100, y: 150, angle: 0 },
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
    map: { width: 700, height: 600 },
    walls: [
      { x: 0, y: 0, w: 700, h: 10 },
      { x: 0, y: 590, w: 700, h: 10 },
      { x: 0, y: 0, w: 10, h: 600 },
      { x: 690, y: 0, w: 10, h: 600 },
      // 窄道
      { x: 10, y: 200, w: 300, h: 10 },
      { x: 300, y: 200, w: 10, h: 100 },
      // 弯道区域
      { x: 400, y: 10, w: 10, h: 200 },
      { x: 400, y: 300, w: 200, h: 10 },
      { x: 400, y: 300, w: 10, h: 150 },
    ],
    parkedCars: [
      { x: 500, y: 420, w: 38, h: 18, angle: 90, color: '#2ecc71' },
      { x: 600, y: 420, w: 38, h: 18, angle: 90, color: '#f39c12' },
    ],
    parkingSpots: [
      { x: 530, y: 380, w: SPOT_W, h: SPOT_H, angle: 90, target: true },
    ],
    player: { x: 80, y: 80, angle: 0 },
    timeLimit: 120,
    starThresholds: { three: 60, two: 90 },
    maxCollisions: 5,
    features: [],
  },
];

// 自由驾驶地图（无障碍，纯练习）
export const FREE_DRIVE_MAP = {
  name: '自由练习场',
  description: '无时间限制，自由练习驾驶',
  map: { width: 800, height: 600 },
  walls: [
    { x: 0, y: 0, w: 800, h: 10 },
    { x: 0, y: 590, w: 800, h: 10 },
    { x: 0, y: 0, w: 10, h: 600 },
    { x: 790, y: 0, w: 10, h: 600 },
    // 散布一些练习障碍
    { x: 200, y: 200, w: 100, h: 10 },
    { x: 200, y: 200, w: 10, h: 100 },
    { x: 500, y: 350, w: 100, h: 10 },
    { x: 500, y: 350, w: 10, h: 100 },
  ],
  parkedCars: [],
  parkingSpots: [
    { x: 350, y: 100, w: SPOT_W, h: SPOT_H, angle: 0, target: true },
    { x: 600, y: 450, w: SPOT_W, h: SPOT_H, angle: 90, target: true },
    { x: 100, y: 450, w: SPOT_W, h: SPOT_H, angle: 180, target: true },
  ],
  player: { x: 400, y: 300, angle: 0 },
  timeLimit: 0,
  starThresholds: { three: 0, two: 0 },
  maxCollisions: 999,
  features: [],
};
