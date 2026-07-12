// Canvas 渲染器 — 仪表盘美学
// 7 层绘制：地面 → 车位线 → 墙壁 → 已停车辆 → 玩家车辆 → 目标高亮 → HUD

import { CAR_CONFIG } from './car.js';
import { TOKENS } from './design-tokens.js';
import { roundRect, hitTestButton } from './ui-helpers.js';

const DEG2RAD = Math.PI / 180;
const T = TOKENS;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.time = 0;
    this.cw = canvas.width;
    this.ch = canvas.height;
    this.mouseX = -1;
    this.mouseY = -1;
    this._hoverAlpha = {};
  }

  resize(cssW, cssH) {
    this.cw = cssW;
    this.ch = cssH;
  }

  updateMouse(mx, my) {
    this.mouseX = mx;
    this.mouseY = my;
  }

  getLayout() {
    const base = T.responsive.base;
    const scale = Math.max(T.responsive.minScale, Math.min(1, this.cw / base));
    return {
      scale,
      fs: (b) => Math.max(10, Math.round(b * scale)),       // fontSize
      sz: (b) => Math.round(b * scale),                      // size
      btnW: T.button.width * scale,
      btnH: T.button.height * scale,
      btnGap: T.button.gap * scale,
      cardResultW: T.card.resultW * scale,
      cardResultH: T.card.resultH * scale,
      cardPauseW: T.card.pauseW * scale,
      cardPauseH: T.card.pauseH * scale,
      hudH: T.hud.height * scale,
      helpH: T.hud.helpHeight * scale,
      mmW: T.hud.minimapW * scale,
    };
  }

  // ---- 基础绘制 ----

  clear() {
    const ctx = this.ctx;
    const grad = ctx.createLinearGradient(0, 0, 0, this.ch);
    grad.addColorStop(0, T.surface.deep);
    grad.addColorStop(0.5, T.surface.base);
    grad.addColorStop(1, T.surface.deep);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.cw, this.ch);
  }

  // 仪表盘风格按钮
  _btn(ctx, x, y, w, h, text, color, opts = {}) {
    const id = opts.id || text;
    const hover = opts.hover || false;
    const fs = opts.fs || 16;
    const r = opts.r || T.radius.md;

    // hover 动画
    let prog = this._hoverAlpha[id] || 0;
    prog = hover
      ? Math.min(1, prog + T.anim.hoverSpeed)
      : Math.max(0, prog - T.anim.unhoverSpeed);
    this._hoverAlpha[id] = prog;

    const a = T.button.normalAlpha + (T.button.hoverAlpha - T.button.normalAlpha) * prog;

    // 光晕
    if (prog > 0.1) {
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = T.button.glowBlur * prog;
      ctx.fillStyle = 'transparent';
      roundRect(ctx, x, y, w, h, r);
      ctx.fill();
      ctx.restore();
    }

    // 渐变填充（无描边）
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, rgba(color, a * 1.3));
    grad.addColorStop(1, rgba(color, a * 0.5));
    ctx.fillStyle = grad;
    roundRect(ctx, x, y, w, h, r);
    ctx.fill();

    // 文字
    ctx.fillStyle = T.text.primary;
    ctx.font = T.font.h3(fs);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + w / 2, y + h / 2);

    return { x, y, w, h, action: opts.action };
  }

  // 卡片（带阴影 + 顶边高光）
  _card(ctx, x, y, w, h) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = T.card.shadowBlur;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = rgba(T.surface.raised, T.card.bgAlpha);
    roundRect(ctx, x, y, w, h, T.card.radius);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = rgba(T.accent.blue, T.card.borderAlpha);
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, w, h, T.card.radius);
    ctx.stroke();

    // 顶边高光
    ctx.save();
    ctx.beginPath();
    roundRect(ctx, x, y, w, h, T.card.radius);
    ctx.clip();
    const hl = ctx.createLinearGradient(x, y, x, y + 1.5);
    hl.addColorStop(0, 'rgba(255,255,255,0.06)');
    hl.addColorStop(1, 'transparent');
    ctx.fillStyle = hl;
    ctx.fillRect(x, y, w, 1.5);
    ctx.restore();
  }

  // 文字（可选阴影）
  _txt(ctx, text, x, y, opts = {}) {
    ctx.fillStyle = opts.color || T.text.primary;
    ctx.font = opts.font || T.font.body();
    ctx.textAlign = opts.align || 'center';
    ctx.textBaseline = opts.baseline || 'middle';
    if (opts.glow) {
      ctx.save();
      ctx.shadowColor = opts.glow;
      ctx.shadowBlur = opts.glowBlur || 12;
      ctx.fillText(text, x, y);
      ctx.restore();
    } else {
      ctx.fillText(text, x, y);
    }
  }

  _hover(x, y, w, h) {
    return this.mouseX >= x && this.mouseX <= x + w &&
           this.mouseY >= y && this.mouseY <= y + h;
  }

  // ---- 游戏世界 ----

  drawGround(mapW, mapH) {
    const ctx = this.ctx;
    const grad = ctx.createLinearGradient(0, 0, 0, mapH);
    grad.addColorStop(0, T.surface.ground);
    grad.addColorStop(0.5, T.surface.groundAlt);
    grad.addColorStop(1, T.surface.ground);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, mapW, mapH);

    ctx.strokeStyle = T.world.gridLine;
    ctx.lineWidth = 1;
    for (let x = 0; x <= mapW; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, mapH); ctx.stroke();
    }
    for (let y = 0; y <= mapH; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(mapW, y); ctx.stroke();
    }
  }

  drawWalls(walls) {
    const ctx = this.ctx;
    for (const w of walls) {
      const grad = ctx.createLinearGradient(w.x, w.y, w.x, w.y + w.h);
      grad.addColorStop(0, T.world.wallTop);
      grad.addColorStop(1, T.world.wall);
      ctx.fillStyle = grad;
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = T.world.wallHighlight;
      ctx.lineWidth = 1;
      ctx.strokeRect(w.x + 0.5, w.y + 0.5, w.w - 1, w.h - 1);
    }
  }

  drawParkingSpots(spots) {
    const ctx = this.ctx;
    for (const s of spots) {
      if (s.target) continue;
      ctx.save();
      ctx.translate(s.x + s.w / 2, s.y + s.h / 2);
      ctx.rotate((s.angle || 0) * DEG2RAD);
      ctx.strokeStyle = T.world.spotOutline;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(-s.w / 2, -s.h / 2, s.w, s.h);
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  drawTargetSpot(spot, time) {
    if (!spot) return;
    const ctx = this.ctx;
    const p = 0.3 + 0.2 * Math.sin(time * T.anim.pulseSpeed);

    ctx.save();
    ctx.translate(spot.x + spot.w / 2, spot.y + spot.h / 2);
    ctx.rotate((spot.angle || 0) * DEG2RAD);

    // 外层光晕
    ctx.shadowColor = T.accent.green;
    ctx.shadowBlur = 10 * p;
    ctx.fillStyle = rgba(T.accent.green, p * 0.12);
    ctx.fillRect(-spot.w / 2 - 3, -spot.h / 2 - 3, spot.w + 6, spot.h + 6);
    ctx.shadowBlur = 0;

    // 填充
    ctx.fillStyle = rgba(T.accent.green, p * 0.2);
    ctx.fillRect(-spot.w / 2, -spot.h / 2, spot.w, spot.h);

    // 边框
    ctx.strokeStyle = rgba(T.accent.green, 0.4 + p * 0.4);
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 4]);
    ctx.strokeRect(-spot.w / 2, -spot.h / 2, spot.w, spot.h);
    ctx.setLineDash([]);

    // P 标志
    ctx.fillStyle = rgba(T.accent.green, 0.5 + p * 0.3);
    ctx.font = T.font.bodyBold(14);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('P', 0, 0);

    ctx.restore();
  }

  drawParkedCar(car) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(car.x + car.w / 2, car.y + car.h / 2);
    ctx.rotate((car.angle || 0) * DEG2RAD);

    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(-car.w / 2 + 2, -car.h / 2 + 2, car.w, car.h);
    ctx.fillStyle = car.color || T.world.parked;
    ctx.fillRect(-car.w / 2, -car.h / 2, car.w, car.h);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(-car.w / 2 + 4, -car.h / 2 + 3, car.w - 8, car.h - 6);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-car.w / 2, -car.h / 2, car.w, car.h);
    ctx.restore();
  }

  drawPlayerCar(car, time) {
    const ctx = this.ctx;
    const C = CAR_CONFIG;
    const hw = C.width / 2, hl = C.length / 2;
    const tw = C.tireWidth, tl = C.tireLength;
    const fAxle = hl * 0.35, rAxle = -hl * 0.35;
    const tOff = hw + tw / 2 + 1;

    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.heading);

    // 轮胎
    this._tire(ctx, rAxle, -tOff, tw, tl, 0);
    this._tire(ctx, rAxle, tOff, tw, tl, 0);
    this._tire(ctx, fAxle, -tOff, tw, tl, car.steerAngle);
    this._tire(ctx, fAxle, tOff, tw, tl, car.steerAngle);

    // 车身阴影
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    this._carBody(ctx, hl, hw, 3);
    ctx.fill();

    // 车身（渐变 + 拟真轮廓）
    const bc = car.collisionTimer > 0 ? T.world.playerHit : T.world.player;
    const bg = ctx.createLinearGradient(-hl, -hw, -hl, hw);
    bg.addColorStop(0, lighten(bc, 20));
    bg.addColorStop(0.5, bc);
    bg.addColorStop(1, darken(bc, 20));
    ctx.fillStyle = bg;
    this._carBody(ctx, hl, hw, 0);
    ctx.fill();

    // 车窗（梯形，前窄后宽）
    ctx.fillStyle = T.world.window;
    ctx.beginPath();
    const wOff = 4, fOff = 12, rOff = 8;
    ctx.moveTo(-hl + rOff, -hw + wOff);
    ctx.lineTo(hl - fOff, -hw + wOff + 2);
    ctx.lineTo(hl - fOff, hw - wOff - 2);
    ctx.lineTo(-hl + rOff, hw - wOff);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.beginPath();
    ctx.moveTo(0, -hw + 4); ctx.lineTo(0, hw - 4); ctx.stroke();

    // 前灯
    ctx.fillStyle = T.world.headlight;
    ctx.shadowColor = T.world.headlight;
    ctx.shadowBlur = 4;
    ctx.beginPath();
    ctx.arc(hl - 3, -hw + 4, 3, 0, Math.PI * 2);
    ctx.arc(hl - 3, hw - 4, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // 尾灯
    ctx.fillStyle = car.brakeApplied ? T.world.taillightBrake : T.world.taillight;
    ctx.beginPath();
    ctx.arc(-hl + 3, -hw + 4, 3, 0, Math.PI * 2);
    ctx.arc(-hl + 3, hw - 4, 3, 0, Math.PI * 2);
    ctx.fill();
    if (car.brakeApplied) {
      ctx.fillStyle = 'rgba(255,23,68,0.4)';
      ctx.beginPath();
      ctx.arc(-hl + 3, -hw + 4, 6, 0, Math.PI * 2);
      ctx.arc(-hl + 3, hw - 4, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // 转向灯
    if (car.turnSignal !== 0 && Math.sin(time * T.anim.blinkSpeed) > 0) {
      ctx.fillStyle = T.accent.amber;
      const ys = car.turnSignal > 0 ? hw : -hw;
      ctx.beginPath();
      ctx.arc(hl - 5, ys, 3, 0, Math.PI * 2);
      ctx.arc(-hl + 5, ys, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // 车顶方向箭头
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath();
    ctx.moveTo(8, 0); ctx.lineTo(-4, -5); ctx.lineTo(-4, 5); ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  // 拟真车身轮廓（前窄后宽，带轮眉弧线）
  _carBody(ctx, hl, hw, offset) {
    const o = offset;
    const frontTaper = 3;   // 前部收窄量
    const rearTaper = 1;    // 后部微收
    const r = 6;            // 圆角半径

    ctx.beginPath();
    // 从右后方开始，顺时针
    ctx.moveTo(-hl + rearTaper + r + o, hw + o);
    // 右侧后段
    ctx.lineTo(hl - frontTaper - r - o, hw + o - 1);
    // 右前角（收窄）
    ctx.quadraticCurveTo(hl + o, hw + o - 1, hl + o - 1, hw - frontTaper + o);
    // 前面
    ctx.lineTo(hl + o - 1, -hw + frontTaper - o);
    // 左前角
    ctx.quadraticCurveTo(hl + o, -hw - o + 1, hl - frontTaper - r - o, -hw - o + 1);
    // 左侧后段
    ctx.lineTo(-hl + rearTaper + r + o, -hw - o);
    // 左后角
    ctx.quadraticCurveTo(-hl - o, -hw - o, -hl - o, -hw + rearTaper + r - o);
    // 后面
    ctx.lineTo(-hl - o, hw - rearTaper - r + o);
    // 右后角
    ctx.quadraticCurveTo(-hl - o, hw + o, -hl + rearTaper + r + o, hw + o);
    ctx.closePath();
  }

  _tire(ctx, x, y, w, l, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    // 轮胎轮廓（与地面形成对比）
    ctx.strokeStyle = T.world.tireOutline;
    ctx.lineWidth = 1.5;
    roundRect(ctx, -l / 2, -w / 2, l, w, 1.5);
    ctx.stroke();
    // 轮胎填充
    ctx.fillStyle = T.world.tire;
    roundRect(ctx, -l / 2, -w / 2, l, w, 1.5);
    ctx.fill();
    // 轮胎纹理
    ctx.strokeStyle = T.world.tireDark;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-l / 2 + 2, 0); ctx.lineTo(l / 2 - 2, 0); ctx.stroke();
    ctx.restore();
  }

  // ---- HUD（仪表盘风格）----

  drawHUD(car, gs) {
    const ctx = this.ctx;
    const cw = this.cw;
    const L = this.getLayout();
    const h = L.hudH;
    const mid = h / 2;

    // HUD 背景
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, rgba(T.surface.deep, 0.95));
    bg.addColorStop(1, rgba(T.surface.deep, 0.7));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, cw, h);
    ctx.strokeStyle = rgba(T.accent.blue, 0.1);
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(cw, h); ctx.stroke();

    ctx.textBaseline = 'middle';

    // ── 左栏：挡位 + 碰撞 ──
    const gColor = car.gear === 'D' ? T.accent.green : T.accent.red;
    const gGlow = car.gear === 'D' ? T.accent.greenGlow : T.accent.redGlow;
    ctx.fillStyle = gGlow;
    roundRect(ctx, T.space.sm, (h - T.hud.gearLabelH) / 2, T.hud.gearLabelW, T.hud.gearLabelH, T.radius.sm);
    ctx.fill();
    ctx.fillStyle = gColor;
    ctx.font = T.font.bodyBold(L.fs(13));
    ctx.textAlign = 'center';
    ctx.fillText(`${car.gear}`, T.space.sm + T.hud.gearLabelW / 2, mid);

    ctx.fillStyle = car.collisions > 0 ? T.accent.red : T.text.secondary;
    ctx.font = T.font.body(L.fs(13));
    ctx.textAlign = 'left';
    ctx.fillText(`碰撞 ${car.collisions}`, 50, mid);

    // ── 中栏：计时 ──
    if (gs.timeLimit > 0) {
      const rem = Math.max(0, gs.timeLimit - gs.elapsed);
      const m = Math.floor(rem / 60);
      const s = Math.floor(rem % 60);
      const low = rem < 10;
      if (low) {
        ctx.fillStyle = T.accent.redGlow;
        roundRect(ctx, cw / 2 - 48, (h - 24) / 2, 96, 24, T.radius.sm);
        ctx.fill();
      }
      ctx.fillStyle = low ? T.accent.red : T.text.primary;
      ctx.font = T.font.bodyBold(L.fs(16));
      ctx.textAlign = 'center';
      ctx.fillText(`⏱ ${m}:${s.toString().padStart(2, '0')}`, cw / 2, mid);
    }

    // ── 右栏：速度 + 暂停 ──
    const pbW = T.hud.pauseBtnW, pbH = T.hud.pauseBtnH;
    const pbX = cw - pbW - T.space.sm;
    const pbY = (h - pbH) / 2;
    const pH = this._hover(pbX, pbY, pbW, pbH);
    ctx.fillStyle = pH ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.05)';
    roundRect(ctx, pbX, pbY, pbW, pbH, T.radius.sm);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = T.font.bodySm(L.fs(12));
    ctx.textAlign = 'center';
    ctx.fillText('⏸', pbX + pbW / 2, pbY + pbH / 2);
    this._pauseHudBtn = { x: pbX, y: pbY, w: pbW, h: pbH };

    const spd = Math.abs(Math.round(car.speed * 0.36));
    ctx.fillStyle = T.text.primary;
    ctx.textAlign = 'right';
    ctx.font = T.font.bodyBold(L.fs(14));
    ctx.fillText(`${spd} km/h`, pbX - T.space.md, mid);

    // 方向盘指示条
    const barW = L.sz(80), barX = pbX - T.space.lg - barW - 10;
    const barY = h - 6, barH = 3;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    roundRect(ctx, barX, barY, barW, barH, 1.5);
    ctx.fill();
    const ptr = barX + barW / 2 + car.steerWheel * (barW / 2);
    ctx.fillStyle = Math.abs(car.steerWheel) > 0.7 ? T.accent.red : T.accent.amber;
    roundRect(ctx, ptr - 2, barY - 1, 4, barH + 2, 1.5);
    ctx.fill();

    // ── 底部提示 ──
    const helpH = L.helpH;
    ctx.fillStyle = rgba(T.surface.deep, 0.6);
    ctx.fillRect(0, this.ch - helpH, cw, helpH);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.font = T.font.caption(L.fs(11));
    ctx.textAlign = 'center';
    ctx.fillText('W/↑前进  S/↓后退  A/← D/→转向  Shift刹车  Space换挡  R重置', cw / 2, this.ch - helpH / 2);
  }

  drawTouchControls(im) {
    if (!im.isMobile) return;
    const ctx = this.ctx;
    const ch = this.ch;
    ctx.globalAlpha = 0.3;

    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(80, ch - 100, 50, 0, Math.PI * 2); ctx.stroke();

    const js = im._joystick;
    if (js.active) {
      const dx = js.x - js.startX, dy = js.y - js.startY;
      const dist = Math.min(40, Math.sqrt(dx * dx + dy * dy));
      const a = Math.atan2(dy, dx);
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(80 + Math.cos(a) * dist, ch - 100 + Math.sin(a) * dist, 18, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(80, ch - 100, 18, 0, Math.PI * 2); ctx.fill();
    }

    const bx = this.cw - 80;
    ctx.fillStyle = im._forwardActive ? T.accent.green : '#fff';
    ctx.beginPath(); ctx.arc(bx, ch - 160, 35, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#000'; ctx.font = T.font.bodyBold(14); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('前进', bx, ch - 160);

    ctx.fillStyle = im._backwardActive ? T.accent.red : '#fff';
    ctx.beginPath(); ctx.arc(bx, ch - 70, 35, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#000';
    ctx.fillText('后退', bx, ch - 70);
    ctx.globalAlpha = 1;
  }

  drawMinimap(mapW, mapH, car, walls, spots) {
    const ctx = this.ctx;
    const L = this.getLayout();
    const mmW = L.mmW, mmH = mmW * (mapH / mapW);
    const mmX = this.cw - mmW - T.hud.minimapGap;
    const mmY = T.hud.minimapTop;
    const sx = mmW / mapW, sy = mmH / mapH;

    ctx.fillStyle = rgba(T.surface.deep, 0.8);
    roundRect(ctx, mmX - 3, mmY - 3, mmW + 6, mmH + 6, T.radius.sm);
    ctx.fill();
    ctx.strokeStyle = rgba(T.accent.blue, 0.15);
    ctx.lineWidth = 1;
    roundRect(ctx, mmX - 3, mmY - 3, mmW + 6, mmH + 6, T.radius.sm);
    ctx.stroke();

    ctx.fillStyle = T.surface.ground;
    ctx.fillRect(mmX, mmY, mmW, mmH);

    ctx.fillStyle = T.world.wall;
    for (const w of walls) {
      ctx.fillRect(mmX + w.x * sx, mmY + w.y * sy, Math.max(1, w.w * sx), Math.max(1, w.h * sy));
    }
    for (const s of spots) {
      if (s.target) {
        ctx.fillStyle = rgba(T.accent.green, 0.5);
        ctx.fillRect(mmX + s.x * sx, mmY + s.y * sy, s.w * sx, s.h * sy);
      }
    }

    ctx.fillStyle = T.world.player;
    ctx.shadowColor = T.world.player;
    ctx.shadowBlur = 4;
    ctx.beginPath(); ctx.arc(mmX + car.x * sx, mmY + car.y * sy, 3, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }

  // ---- 菜单界面 ----

  drawMenu() {
    const ctx = this.ctx;
    const cw = this.cw, ch = this.ch;
    const L = this.getLayout();
    this.clear();

    // 装饰光圈
    const g1 = ctx.createRadialGradient(cw * 0.3, ch * 0.25, 0, cw * 0.3, ch * 0.25, cw * 0.5);
    g1.addColorStop(0, rgba(T.accent.blue, 0.04));
    g1.addColorStop(1, 'transparent');
    ctx.fillStyle = g1; ctx.fillRect(0, 0, cw, ch);

    const g2 = ctx.createRadialGradient(cw * 0.7, ch * 0.75, 0, cw * 0.7, ch * 0.75, cw * 0.4);
    g2.addColorStop(0, rgba(T.accent.green, 0.025));
    g2.addColorStop(1, 'transparent');
    ctx.fillStyle = g2; ctx.fillRect(0, 0, cw, ch);

    // 标题
    this._txt(ctx, '🚗 模拟停车', cw / 2, ch * 0.20, {
      font: T.font.display(L.fs(52)),
      glow: T.accent.blueGlow, glowBlur: 24,
    });
    this._txt(ctx, '体验真实停车场景', cw / 2, ch * 0.29, {
      color: T.text.secondary, font: T.font.body(L.fs(15)),
    });

    // 按钮（统一蓝色）
    const btnColor = T.button.color;
    const btns = [
      { text: '开始游戏', y: 0.42 },
      { text: '自由练习', y: 0.53 },
      { text: '自定义关卡', y: 0.64 },
      { text: '操作说明', y: 0.75 },
    ];
    this._menuButtons = [];
    for (const b of btns) {
      const bx = (cw - L.btnW) / 2;
      const by = ch * b.y - L.btnH / 2;
      const hit = this._btn(ctx, bx, by, L.btnW, L.btnH, b.text, btnColor, {
        fs: L.fs(17), action: b.text, hover: this._hover(bx, by, L.btnW, L.btnH), id: b.text,
      });
      this._menuButtons.push(hit);
    }

    this._txt(ctx, '键盘 WASD / 方向键操控 · 手机支持触屏', cw / 2, ch * 0.90, {
      color: T.text.muted, font: T.font.caption(L.fs(11)),
    });
  }

  drawLevelSelect(levels, unlocked) {
    const ctx = this.ctx;
    const cw = this.cw, ch = this.ch;
    const L = this.getLayout();
    this.clear();

    this._txt(ctx, '选择关卡', cw / 2, L.sz(50), {
      font: T.font.h1(L.fs(32)),
      glow: T.accent.blueGlow, glowBlur: 12,
    });

    this._levelButtons = [];
    const cols = Math.min(4, Math.floor((cw - L.sz(40)) / (L.sz(140) + L.sz(16))));
    const bw = L.sz(140), bh = L.sz(90), gap = L.sz(16);
    const grid = gridLayout(cw, L.sz(90), cols, bw, bh, gap, levels.length);

    for (let i = 0; i < levels.length; i++) {
      const lv = levels[i];
      const { x, y } = grid[i];
      const locked = lv.id > unlocked;
      const hov = !locked && this._hover(x, y, bw, bh);

      ctx.fillStyle = locked ? 'rgba(50,60,70,0.35)' : rgba(T.accent.blue, hov ? 0.28 : 0.1);
      roundRect(ctx, x, y, bw, bh, T.radius.md);
      ctx.fill();

      ctx.fillStyle = locked ? T.text.muted : T.accent.blue;
      ctx.font = T.font.h1(L.fs(26));
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(locked ? '🔒' : `${lv.id}`, x + bw / 2, y + bh * 0.35);

      ctx.fillStyle = locked ? T.text.muted : T.text.primary;
      ctx.font = T.font.body(L.fs(12));
      ctx.fillText(locked ? '未解锁' : lv.name, x + bw / 2, y + bh * 0.7);

      if (!locked) this._levelButtons.push({ x, y, w: bw, h: bh, levelId: lv.id });
    }

    const bW = L.sz(120), bH = L.sz(42);
    const bX = (cw - bW) / 2, bY = ch - L.sz(60);
    this._backButton = this._btn(ctx, bX, bY, bW, bH, '返回', T.button.color, {
      fs: L.fs(15), action: 'back', hover: this._hover(bX, bY, bW, bH), id: 'lv_back',
    });
  }

  drawCustomMaps(maps) {
    const ctx = this.ctx;
    const cw = this.cw, ch = this.ch;
    const L = this.getLayout();
    this.clear();

    this._txt(ctx, '自定义关卡', cw / 2, L.sz(40), {
      font: T.font.h1(L.fs(28)),
      glow: T.accent.blueGlow, glowBlur: 12,
    });

    this._customMapButtons = [];
    const opH = L.sz(34), opY = L.sz(68), opGap = L.sz(10);

    const bc = T.button.color;
    const nW = L.sz(140), nX = (cw - nW) / 2;
    this._customMapButtons.push(
      this._btn(ctx, nX, opY, nW, opH, '+ 新建地图', bc, {
        fs: L.fs(14), action: 'new', hover: this._hover(nX, opY, nW, opH), id: 'cm_new',
      })
    );

    const eW = L.sz(100), eX = nX + nW + opGap;
    this._customMapButtons.push(
      this._btn(ctx, eX, opY, eW, opH, '📤 导出全部', bc, {
        fs: L.fs(12), action: 'exportAll', hover: this._hover(eX, opY, eW, opH), id: 'cm_exp',
      })
    );

    const iX = eX + eW + opGap;
    this._customMapButtons.push(
      this._btn(ctx, iX, opY, eW, opH, '📥 导入', bc, {
        fs: L.fs(12), action: 'import', hover: this._hover(iX, opY, eW, opH), id: 'cm_imp',
      })
    );

    const listY = L.sz(115);
    if (maps.length === 0) {
      this._txt(ctx, '还没有保存的地图，点击上方创建', cw / 2, listY + L.sz(40), {
        color: T.text.muted, font: T.font.body(L.fs(14)),
      });
    } else {
      const iH = L.sz(64), maxW = Math.min(L.sz(520), cw - L.sz(40));
      const sX = (cw - maxW) / 2;

      for (let i = 0; i < maps.length; i++) {
        const m = maps[i];
        const iy = listY + i * (iH + T.space.sm);
        const hov = this._hover(sX, iy, maxW, iH);

        ctx.fillStyle = rgba(T.accent.blue, hov ? 0.1 : 0.05);
        roundRect(ctx, sX, iy, maxW, iH, T.radius.md);
        ctx.fill();

        this._txt(ctx, m.name || '未命名', sX + T.space.md, iy + iH * 0.35, {
          font: T.font.bodyBold(L.fs(14)), align: 'left',
        });

        const ec = (m.walls?.length || 0) + (m.parkedCars?.length || 0) + (m.cones?.length || 0);
        this._txt(ctx, `${m.mapWidth}×${m.mapHeight}  元素:${ec}  车位:${m.parkingSpots?.length || 0}`, sX + T.space.md, iy + iH * 0.7, {
          color: T.text.muted, font: T.font.caption(L.fs(11)), align: 'left',
        });

        const bY = iy + (iH - L.sz(34)) / 2, bH = L.sz(34);
        const abtns = [
          { label: '▶ 玩', action: 'play', bx: sX + maxW - L.sz(230) },
          { label: '✏ 编辑', action: 'edit', bx: sX + maxW - L.sz(165) },
          { label: '🗑', action: 'delete', bx: sX + maxW - L.sz(85) },
        ];
        for (const b of abtns) {
          const bW = b.action === 'delete' ? L.sz(40) : L.sz(65);
          const bh = this._hover(b.bx, bY, bW, bH);
          ctx.fillStyle = rgba(T.button.color, bh ? 0.22 : 0.08);
          roundRect(ctx, b.bx, bY, bW, bH, T.radius.sm);
          ctx.fill();
          this._txt(ctx, b.label, b.bx + bW / 2, bY + bH / 2, {
            font: T.font.bodySm(L.fs(12)),
          });
          this._customMapButtons.push({
            x: b.bx, y: bY, w: bW, h: bH, action: b.action,
            mapId: m.id, name: m.name, levelData: this._mapToLevel(m),
          });
        }
      }
    }

    const bW = L.sz(120), bH = L.sz(42);
    const bX = (cw - bW) / 2, bY = ch - L.sz(60);
    this._backButton = this._btn(ctx, bX, bY, bW, bH, '返回', T.button.color, {
      fs: L.fs(15), action: 'back', hover: this._hover(bX, bY, bW, bH), id: 'cm_back',
    });
  }

  _mapToLevel(m) {
    return {
      id: 99, name: m.name || '自定义地图', description: '自定义地图', hint: '',
      map: { width: m.mapWidth || 700, height: m.mapHeight || 550 },
      walls: (m.walls || []).map(w => ({ x: w.x, y: w.y, w: w.w, h: w.h })),
      parkedCars: (m.parkedCars || []).map(c => ({ x: c.x, y: c.y, w: c.w, h: c.h, angle: c.angle, color: c.color, pushable: c.pushable })),
      parkingSpots: (m.parkingSpots || []).map(s => ({ x: s.x, y: s.y, w: s.w, h: s.h, angle: s.angle, target: s.target })),
      cones: (m.cones || []).map(c => ({ x: c.x, y: c.y, radius: c.radius })),
      player: m.playerStart || { x: 100, y: 100, angle: 0 },
      timeLimit: 0, starThresholds: { three: 0, two: 0 }, maxCollisions: 999,
      features: (m.parkedCars || []).some(c => c.pushable) ? ['pushable-cars'] : [],
    };
  }

  drawResult(result, isCustom = false) {
    const ctx = this.ctx;
    const cw = this.cw, ch = this.ch;
    const L = this.getLayout();

    ctx.fillStyle = T.surface.overlay;
    ctx.fillRect(0, 0, cw, ch);

    const cW = L.cardResultW, cH = L.cardResultH;
    const cx = (cw - cW) / 2, cy = (ch - cH) / 2;
    this._card(ctx, cx, cy, cW, cH);

    const titleColor = result.success ? T.accent.green : T.accent.red;
    this._txt(ctx, result.success ? '🎉 停车成功！' : '💥 停车失败', cw / 2, cy + L.sz(45), {
      font: T.font.h2(L.fs(28)), color: titleColor,
      glow: result.success ? T.accent.greenGlow : T.accent.redGlow, glowBlur: 16,
    });

    if (result.success) {
      const stars = '⭐'.repeat(result.stars) + '☆'.repeat(3 - result.stars);
      this._txt(ctx, stars, cw / 2, cy + L.sz(90), {
        font: T.font.h1(L.fs(32)), glow: 'rgba(255,215,0,0.25)', glowBlur: 10,
      });
    }

    this._txt(ctx, `用时: ${result.time.toFixed(1)} 秒`, cw / 2, cy + L.sz(135), {
      color: T.text.secondary, font: T.font.body(L.fs(14)),
    });
    this._txt(ctx, `碰撞: ${result.collisions} 次`, cw / 2, cy + L.sz(160), {
      color: T.text.secondary, font: T.font.body(L.fs(14)),
    });

    if (!result.success && result.reason) {
      this._txt(ctx, result.reason, cw / 2, cy + L.sz(190), {
        color: T.accent.red, font: T.font.body(L.fs(14)),
      });
    }

    this._resultButtons = [];
    const bW = L.sz(T.button.smallW), bH = L.sz(T.button.smallH), bGap = L.sz(10);
    const total = bW * 3 + bGap * 2;
    const bSX = (cw - total) / 2, bY = cy + cH - L.sz(60);

    const bc = T.button.color;
    const defs = [
      { label: '重玩', action: 'retry', color: bc },
      { label: (result.success && !isCustom) ? '下一关' : '返回', action: (result.success && !isCustom) ? 'next' : 'back', color: bc },
      { label: '主菜单', action: 'quit', color: bc },
    ];
    for (let i = 0; i < defs.length; i++) {
      const d = defs[i];
      const bx = bSX + i * (bW + bGap);
      this._resultButtons.push(
        this._btn(ctx, bx, bY, bW, bH, d.label, d.color, {
          fs: L.fs(13), action: d.action, hover: this._hover(bx, bY, bW, bH), id: `res_${d.action}`,
        })
      );
    }
  }

  drawHelp() {
    const ctx = this.ctx;
    const cw = this.cw, ch = this.ch;
    const L = this.getLayout();
    this.clear();

    this._txt(ctx, '操作说明', cw / 2, L.sz(50), {
      font: T.font.h1(L.fs(30)), glow: T.accent.blueGlow, glowBlur: 12,
    });

    const lines = [
      ['↑ / W', '油门前进'], ['↓ / S', '刹车'], ['← → / A D', '左右转向'],
      ['Shift', '切换 D/R 挡'], ['R', '重置当前关卡'], ['ESC', '暂停'],
      ['', ''], ['移动端', '左侧摇杆转向，右侧按钮油门刹车'],
      ['', ''], ['目标', '把车停入绿色高亮车位'], ['提示', '慢速操控，善用倒车'],
    ];

    let y = L.sz(110);
    for (const [key, desc] of lines) {
      if (!key) { y += L.sz(10); continue; }
      this._txt(ctx, key, cw / 2 - L.sz(130), y, {
        color: T.accent.blue, font: T.font.bodyBold(L.fs(14)), align: 'left',
      });
      this._txt(ctx, desc, cw / 2 - L.sz(10), y, {
        font: T.font.body(L.fs(14)), align: 'left',
      });
      y += L.sz(30);
    }

    const bW = L.sz(120), bH = L.sz(42);
    const bX = (cw - bW) / 2, bY = ch - L.sz(60);
    this._backButton = this._btn(ctx, bX, bY, bW, bH, '返回', T.button.color, {
      fs: L.fs(15), action: 'back', hover: this._hover(bX, bY, bW, bH), id: 'help_back',
    });
  }

  drawPause() {
    const ctx = this.ctx;
    const cw = this.cw, ch = this.ch;
    const L = this.getLayout();

    ctx.fillStyle = T.surface.overlay;
    ctx.fillRect(0, 0, cw, ch);

    const cW = L.cardPauseW, cH = L.cardPauseH;
    const cx = (cw - cW) / 2, cy = (ch - cH) / 2;
    this._card(ctx, cx, cy, cW, cH);

    this._txt(ctx, '⏸ 暂停', cw / 2, cy + L.sz(45), {
      font: T.font.h2(L.fs(26)),
    });

    this._pauseButtons = [];
    const bW = L.sz(210), bH = L.sz(40);
    const bX = (cw - bW) / 2;
    let bY = cy + L.sz(85);

    const bc = T.button.color;
    for (const d of [
      { label: '继续游戏', action: 'resume', color: bc },
      { label: '重玩本关', action: 'retry', color: bc },
      { label: '返回主菜单', action: 'quit', color: bc },
    ]) {
      this._pauseButtons.push(
        this._btn(ctx, bX, bY, bW, bH, d.label, d.color, {
          fs: L.fs(15), action: d.action, hover: this._hover(bX, bY, bW, bH), id: `p_${d.action}`,
        })
      );
      bY += bH + L.sz(12);
    }
  }

  // 兼容旧接口
  _roundRect(ctx, x, y, w, h, r) { roundRect(ctx, x, y, w, h, r); }
  hitTestButton(mx, my, btns) { return hitTestButton(mx, my, btns); }
}

// ---- 工具 ----

function rgba(hex, a) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${a})`;
}

function lighten(hex, pct) {
  const r = Math.min(255, parseInt(hex.slice(1, 3), 16) + pct);
  const g = Math.min(255, parseInt(hex.slice(3, 5), 16) + pct);
  const b = Math.min(255, parseInt(hex.slice(5, 7), 16) + pct);
  return `rgb(${r},${g},${b})`;
}

function darken(hex, pct) {
  const r = Math.max(0, parseInt(hex.slice(1, 3), 16) - pct);
  const g = Math.max(0, parseInt(hex.slice(3, 5), 16) - pct);
  const b = Math.max(0, parseInt(hex.slice(5, 7), 16) - pct);
  return `rgb(${r},${g},${b})`;
}

function gridLayout(cw, startY, cols, w, h, gap, count) {
  const tw = cols * w + (cols - 1) * gap;
  const sx = (cw - tw) / 2;
  const items = [];
  for (let i = 0; i < count; i++) {
    items.push({ x: sx + (i % cols) * (w + gap), y: startY + Math.floor(i / cols) * (h + gap) });
  }
  return items;
}
