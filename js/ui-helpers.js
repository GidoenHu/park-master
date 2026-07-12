// UI 绘制工具 — 可复用的按钮、卡片、文字、布局函数
// 所有函数返回 hit 区域或布局坐标，供 hitTestButton 使用

import { TOKENS } from './design-tokens.js';

// ---- 圆角矩形路径 ----
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// ---- 绘制按钮 ----
// 返回 hit 区域 { x, y, w, h, action }
export function drawButton(ctx, x, y, w, h, text, color, opts = {}) {
  const T = TOKENS;
  const bgAlpha = opts.bgAlpha ?? T.button.bgAlpha;
  const radius = opts.radius ?? T.radius.md;
  const fontSize = opts.fontSize ?? 16;
  const bold = opts.bold !== false;
  const action = opts.action;

  // 背景
  ctx.fillStyle = hexToRgba(color, bgAlpha);
  ctx.strokeStyle = color;
  ctx.lineWidth = opts.borderWidth ?? T.button.borderWidth;
  roundRect(ctx, x, y, w, h, radius);
  ctx.fill();
  ctx.stroke();

  // 文字
  ctx.fillStyle = T.color.textPrimary;
  ctx.font = bold ? `bold ${fontSize}px ${T.font.family}` : `${fontSize}px ${T.font.family}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + h / 2);

  return { x, y, w, h, action };
}

// ---- 绘制卡片背景 ----
export function drawCard(ctx, x, y, w, h, opts = {}) {
  const T = TOKENS;
  const fillColor = opts.fill ?? T.color.bg;
  const strokeColor = opts.stroke ?? T.card.border;
  const radius = opts.radius ?? T.card.radius;

  ctx.fillStyle = fillColor;
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = opts.borderWidth ?? T.card.borderWidth;
  roundRect(ctx, x, y, w, h, radius);
  ctx.fill();
  ctx.stroke();
}

// ---- 绘制文字 ----
export function drawText(ctx, text, x, y, opts = {}) {
  const T = TOKENS;
  ctx.fillStyle = opts.color ?? T.color.textPrimary;
  ctx.font = opts.font ?? T.font.body();
  ctx.textAlign = opts.align ?? 'center';
  ctx.textBaseline = opts.baseline ?? 'middle';
  ctx.fillText(text, x, y);
}

// ---- 居中布局 ----
export function layoutCenter(cw, ch, elemW, elemH) {
  return {
    x: (cw - elemW) / 2,
    y: (ch - elemH) / 2,
  };
}

// ---- 网格布局 ----
// 返回每个元素的 { x, y } 数组
export function layoutGrid(cw, startY, cols, itemW, itemH, gap, count) {
  const totalW = cols * itemW + (cols - 1) * gap;
  const startX = (cw - totalW) / 2;
  const items = [];
  for (let i = 0; i < count; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    items.push({
      x: startX + col * (itemW + gap),
      y: startY + row * (itemH + gap),
    });
  }
  return items;
}

// ---- 响应式缩放 ----
export function getLayout(cw, ch) {
  const T = TOKENS;
  const base = T.responsive.baseWidth;
  const scale = Math.max(T.responsive.minScale, Math.min(1, cw / base));

  return {
    scale,
    // 缩放字号（最小 10px）
    fontSize: (base) => Math.max(10, Math.round(base * scale)),
    // 缩放尺寸
    size: (base) => Math.round(base * scale),
    // 按钮尺寸
    buttonW: T.button.width * scale,
    buttonH: T.button.height * scale,
    buttonGap: T.button.gap * scale,
    // 卡片尺寸
    cardW: T.card.width * scale,
    cardResultH: T.card.resultHeight * scale,
    cardPauseW: T.card.pauseWidth * scale,
    cardPauseH: T.card.pauseHeight * scale,
    // HUD
    hudH: T.hud.height * scale,
    helpH: T.hud.helpHeight * scale,
    minimapW: T.hud.minimapWidth * scale,
  };
}

// ---- 按钮 hit 测试 ----
export function hitTestButton(mx, my, buttons) {
  if (!buttons) return null;
  const list = Array.isArray(buttons) ? buttons : [buttons];
  for (const btn of list) {
    if (mx >= btn.x && mx <= btn.x + btn.w && my >= btn.y && my <= btn.y + btn.h) {
      return btn;
    }
  }
  return null;
}

// ---- 辅助：hex 转 rgba ----
function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}
