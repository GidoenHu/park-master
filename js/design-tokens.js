// 设计 Token — 严格对应 DESIGN.md
// 修改前请先更新 DESIGN.md

export const TOKENS = {
  // ---- 表面色（Surfaces）----
  surface: {
    deep:    '#080d14',  // 最深层背景（车外夜色）
    base:    '#0e1520',  // 主背景（仪表台深色塑料）
    raised:  '#15202e',  // 卡片/面板背景（中控屏幕）
    overlay: 'rgba(8, 13, 20, 0.85)',
    ground:  '#1a2836',  // 游戏地面（停车场沥青）
    groundAlt: '#1e2f3f',
  },

  // ---- 语义色（Semantic）----
  accent: {
    blue:       '#3b9eff',
    blueGlow:   'rgba(59, 158, 255, 0.25)',
    green:      '#00e676',
    greenGlow:  'rgba(0, 230, 118, 0.2)',
    red:        '#ff3d3d',
    redGlow:    'rgba(255, 61, 61, 0.2)',
    amber:      '#ffab40',
    amberGlow:  'rgba(255, 171, 64, 0.2)',
    cyan:       '#64ffda',
    cyanGlow:   'rgba(100, 255, 218, 0.2)',
  },

  // ---- 文字色 ----
  text: {
    primary:   '#e8edf2',
    secondary: '#8a9bb5',
    muted:     '#546a80',
    inverse:   '#0e1520',
  },

  // ---- 游戏世界色 ----
  world: {
    player:       '#3b9eff',
    playerHit:    '#ff3d3d',
    parked:       '#546a80',
    wall:         '#3a5068',
    wallTop:      '#4a6580',
    wallHighlight:'rgba(255,255,255,0.08)',
    tire:         '#3a4a5a',
    tireDark:     '#2a3a4a',
    tireOutline:  'rgba(255,255,255,0.15)',
    headlight:    '#fff59d',
    taillight:    '#ef5350',
    taillightBrake: '#ff1744',
    window:       'rgba(100, 181, 246, 0.3)',
    spotOutline:  'rgba(255,255,255,0.2)',
    gridLine:     'rgba(255,255,255,0.03)',
    cone:         '#e67e22',
    coneEdge:     '#d35400',
  },

  // ---- 字体 ----
  font: {
    family: "'Segoe UI', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif",
    display:    (s = 52) => `bold ${s}px 'Segoe UI', 'PingFang SC', system-ui, sans-serif`,
    h1:         (s = 32) => `bold ${s}px 'Segoe UI', 'PingFang SC', system-ui, sans-serif`,
    h2:         (s = 24) => `600 ${s}px 'Segoe UI', 'PingFang SC', system-ui, sans-serif`,
    h3:         (s = 18) => `600 ${s}px 'Segoe UI', 'PingFang SC', system-ui, sans-serif`,
    body:       (s = 15) => `${s}px 'Segoe UI', 'PingFang SC', system-ui, sans-serif`,
    bodyBold:   (s = 15) => `bold ${s}px 'Segoe UI', 'PingFang SC', system-ui, sans-serif`,
    bodySm:     (s = 13) => `${s}px 'Segoe UI', 'PingFang SC', system-ui, sans-serif`,
    bodySmBold: (s = 13) => `bold ${s}px 'Segoe UI', 'PingFang SC', system-ui, sans-serif`,
    caption:    (s = 11) => `${s}px 'Segoe UI', 'PingFang SC', system-ui, sans-serif`,
  },

  // ---- 间距（8px 基准）----
  space: {
    xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48,
  },

  // ---- 圆角 ----
  radius: {
    sm: 6, md: 10, lg: 16, xl: 20,
  },

  // ---- 按钮 ----
  button: {
    width: 220,
    height: 48,
    gap: 14,
    smallW: 92,
    smallH: 36,
    normalAlpha: 0.22,
    hoverAlpha: 0.45,
    glowBlur: 20,
    glowAlpha: 0.35,
    color: '#3b9eff',  // 统一按钮颜色
  },

  // ---- 卡片 ----
  card: {
    resultW: 340,
    resultH: 330,
    pauseW: 280,
    pauseH: 260,
    radius: 16,
    shadow: '0 8px 24px rgba(0,0,0,0.5)',
    shadowBlur: 24,
    borderAlpha: 0.3,
    bgAlpha: 0.95,
  },

  // ---- HUD ----
  hud: {
    height: 48,
    helpHeight: 28,
    bgAlpha: 0.85,
    minimapW: 130,
    minimapGap: 12,
    minimapTop: 56,
    pauseBtnW: 44,
    pauseBtnH: 30,
    gearLabelW: 32,
    gearLabelH: 20,
  },

  // ---- 响应式 ----
  responsive: {
    base: 900,
    minScale: 0.55,
  },

  // ---- 动效 ----
  anim: {
    hoverSpeed: 0.12,    // hover 进度每帧增量
    unhoverSpeed: 0.08,  // 离开时衰减速度
    pulseSpeed: 3,       // 目标车位脉冲频率
    blinkSpeed: 10,      // 转向灯闪烁频率
  },
};
