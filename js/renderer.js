// Canvas 渲染器
// 7 层绘制：地面 → 车位线 → 墙壁 → 已停车辆 → 玩家车辆 → 目标高亮 → HUD

import { CAR_CONFIG } from './car.js';

const DEG2RAD = Math.PI / 180;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.time = 0;
    this.cw = canvas.width;   // CSS 像素宽（由 resize 更新）
    this.ch = canvas.height;  // CSS 像素高
  }

  resize(cssW, cssH) {
    this.cw = cssW;
    this.ch = cssH;
  }

  clear() {
    const ctx = this.ctx;
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, this.cw, this.ch);
  }

  // 绘制地面
  drawGround(mapW, mapH) {
    const ctx = this.ctx;

    // 停车场底色
    ctx.fillStyle = '#2c3e50';
    ctx.fillRect(0, 0, mapW, mapH);

    // 网格线
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    const gridSize = 40;
    for (let x = 0; x <= mapW; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, mapH);
      ctx.stroke();
    }
    for (let y = 0; y <= mapH; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(mapW, y);
      ctx.stroke();
    }
  }

  // 绘制墙壁
  drawWalls(walls) {
    const ctx = this.ctx;
    for (const w of walls) {
      ctx.fillStyle = '#546e7a';
      ctx.fillRect(w.x, w.y, w.w, w.h);
      // 墙壁边缘高光
      ctx.strokeStyle = 'rgba(255,255,255,0.15)';
      ctx.lineWidth = 1;
      ctx.strokeRect(w.x + 0.5, w.y + 0.5, w.w - 1, w.h - 1);
    }
  }

  // 绘制停车位（非目标）
  drawParkingSpots(spots) {
    const ctx = this.ctx;
    for (const spot of spots) {
      if (spot.target) continue; // 目标位单独绘制

      ctx.save();
      ctx.translate(spot.x + spot.w / 2, spot.y + spot.h / 2);
      ctx.rotate((spot.angle || 0) * DEG2RAD);

      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(-spot.w / 2, -spot.h / 2, spot.w, spot.h);
      ctx.setLineDash([]);

      ctx.restore();
    }
  }

  // 绘制目标停车位（带脉冲高亮）
  drawTargetSpot(spot, time) {
    if (!spot) return;
    const ctx = this.ctx;

    const pulse = 0.3 + 0.2 * Math.sin(time * 3);

    ctx.save();
    ctx.translate(spot.x + spot.w / 2, spot.y + spot.h / 2);
    ctx.rotate((spot.angle || 0) * DEG2RAD);

    // 半透明绿色填充
    ctx.fillStyle = `rgba(46, 204, 113, ${pulse * 0.4})`;
    ctx.fillRect(-spot.w / 2, -spot.h / 2, spot.w, spot.h);

    // 绿色边框
    ctx.strokeStyle = `rgba(46, 204, 113, ${0.6 + pulse * 0.4})`;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 4]);
    ctx.strokeRect(-spot.w / 2, -spot.h / 2, spot.w, spot.h);
    ctx.setLineDash([]);

    // 车位中心 P 标志
    ctx.fillStyle = `rgba(46, 204, 113, ${0.5 + pulse * 0.3})`;
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('P', 0, 0);

    ctx.restore();
  }

  // 绘制已停车辆
  drawParkedCar(car) {
    const ctx = this.ctx;

    ctx.save();
    ctx.translate(car.x + car.w / 2, car.y + car.h / 2);
    ctx.rotate((car.angle || 0) * DEG2RAD);

    // 车身
    ctx.fillStyle = car.color || '#7f8c8d';
    ctx.fillRect(-car.w / 2, -car.h / 2, car.w, car.h);

    // 车窗
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(-car.w / 2 + 4, -car.h / 2 + 3, car.w - 8, car.h - 6);

    // 车身边框
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-car.w / 2, -car.h / 2, car.w, car.h);

    ctx.restore();
  }

  // 绘制玩家车辆（带轮胎转向指示）
  drawPlayerCar(car, time) {
    const ctx = this.ctx;
    const C = CAR_CONFIG;

    const hw = C.width / 2;
    const hl = C.length / 2;
    const tw = C.tireWidth;
    const tl = C.tireLength;

    // 轮胎位置（相对于车身中心）
    // 前轮在车头方向 1/3 处，后轮在车尾方向 1/3 处
    const frontAxle = hl * 0.35;   // 前轴距中心的距离
    const rearAxle = -hl * 0.35;   // 后轴距中心的距离
    const tireOffset = hw + tw / 2 + 1; // 轮胎外侧偏移

    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.heading);

    // ---- 轮胎（先画，被车身覆盖一部分）----

    // 后轮（固定不转）
    this._drawTire(ctx, rearAxle, -tireOffset, tw, tl, 0);
    this._drawTire(ctx, rearAxle, tireOffset, tw, tl, 0);

    // 前轮（随方向盘转动）
    const sa = car.steerAngle;
    this._drawTire(ctx, frontAxle, -tireOffset, tw, tl, sa);
    this._drawTire(ctx, frontAxle, tireOffset, tw, tl, sa);

    // ---- 车身阴影 ----
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    this._roundRect(ctx, -hl + 2, -hw + 2, C.length, C.width, 4);
    ctx.fill();

    // ---- 车身主体 ----
    const bodyColor = car.collisionTimer > 0 ? '#e74c3c' : '#3498db';
    ctx.fillStyle = bodyColor;
    this._roundRect(ctx, -hl, -hw, C.length, C.width, 4);
    ctx.fill();

    // 车身边框
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 1;
    this._roundRect(ctx, -hl, -hw, C.length, C.width, 4);
    ctx.stroke();

    // ---- 车窗 ----
    ctx.fillStyle = 'rgba(135, 206, 250, 0.4)';
    this._roundRect(ctx, -hl + 10, -hw + 4, C.length - 22, C.width - 8, 2);
    ctx.fill();

    // 车窗分隔线
    ctx.strokeStyle = 'rgba(0,0,0,0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -hw + 4);
    ctx.lineTo(0, hw - 4);
    ctx.stroke();

    // ---- 前灯 ----
    ctx.fillStyle = '#f1c40f';
    ctx.beginPath();
    ctx.arc(hl - 3, -hw + 4, 3, 0, Math.PI * 2);
    ctx.arc(hl - 3, hw - 4, 3, 0, Math.PI * 2);
    ctx.fill();

    // ---- 尾灯 ----
    ctx.fillStyle = car.brakeApplied ? '#ff4444' : '#c0392b';
    ctx.beginPath();
    ctx.arc(-hl + 3, -hw + 4, 3, 0, Math.PI * 2);
    ctx.arc(-hl + 3, hw - 4, 3, 0, Math.PI * 2);
    ctx.fill();

    // 刹车灯高亮
    if (car.brakeApplied) {
      ctx.fillStyle = 'rgba(255, 68, 68, 0.4)';
      ctx.beginPath();
      ctx.arc(-hl + 3, -hw + 4, 6, 0, Math.PI * 2);
      ctx.arc(-hl + 3, hw - 4, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // ---- 转向灯 ----
    if (car.turnSignal !== 0) {
      const blink = Math.sin(time * 10) > 0;
      if (blink) {
        ctx.fillStyle = '#f39c12';
        const ySide = car.turnSignal > 0 ? hw : -hw;
        ctx.beginPath();
        ctx.arc(hl - 5, ySide, 3, 0, Math.PI * 2);
        ctx.arc(-hl + 5, ySide, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // ---- 车顶方向标识 ----
    // 三角箭头指向车头方向
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-4, -5);
    ctx.lineTo(-4, 5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  // 绘制单个轮胎
  _drawTire(ctx, x, y, w, l, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // 轮胎主体
    ctx.fillStyle = '#2c3e50';
    ctx.fillRect(-l / 2, -w / 2, l, w);

    // 轮胎纹理（中间线条）
    ctx.strokeStyle = '#1a252f';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-l / 2 + 2, 0);
    ctx.lineTo(l / 2 - 2, 0);
    ctx.stroke();

    ctx.restore();
  }

  // 绘制 HUD（挡位、计时、碰撞、速度）
  drawHUD(car, gameState) {
    const ctx = this.ctx;
    const cw = this.cw;

    // 顶部信息栏背景
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, cw, 44);

    ctx.font = 'bold 15px sans-serif';
    ctx.textBaseline = 'middle';

    // 挡位（左侧）
    const gearColor = car.gear === 'D' ? '#2ecc71' : '#e74c3c';
    ctx.fillStyle = gearColor;
    ctx.textAlign = 'left';
    ctx.fillText(`${car.gear}挡`, 15, 22);

    // 碰撞次数
    ctx.fillStyle = car.collisions > 0 ? '#e74c3c' : '#ecf0f1';
    ctx.fillText(`碰撞: ${car.collisions}`, 80, 22);

    // 计时（居中）
    if (gameState.timeLimit > 0) {
      const elapsed = gameState.elapsed;
      const remaining = Math.max(0, gameState.timeLimit - elapsed);
      const min = Math.floor(remaining / 60);
      const sec = Math.floor(remaining % 60);
      ctx.fillStyle = remaining < 10 ? '#e74c3c' : '#ecf0f1';
      ctx.textAlign = 'center';
      ctx.fillText(`⏱ ${min}:${sec.toString().padStart(2, '0')}`, cw / 2, 22);
    }

    // 暂停按钮（右上角）
    const pauseBtnW = 50;
    const pauseBtnH = 28;
    const pauseBtnX = cw - pauseBtnW - 10;
    const pauseBtnY = 8;
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1;
    this._roundRect(ctx, pauseBtnX, pauseBtnY, pauseBtnW, pauseBtnH, 4);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⏸', pauseBtnX + pauseBtnW / 2, pauseBtnY + pauseBtnH / 2);
    this._pauseHudBtn = { x: pauseBtnX, y: pauseBtnY, w: pauseBtnW, h: pauseBtnH };

    // 速度指示（右侧，暂停按钮左边）
    const speedKmh = Math.abs(Math.round(car.speed * 0.36));
    ctx.fillStyle = '#ecf0f1';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${speedKmh} km/h`, pauseBtnX - 10, 22);

    // 方向盘角度指示条
    const barX = cw - 180;
    const barY = 38;
    const barW = 100;
    const barH = 4;
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(barX, barY, barW, barH);
    // 指针
    const ptrX = barX + barW / 2 + car.steerWheel * (barW / 2);
    ctx.fillStyle = Math.abs(car.steerWheel) > 0.7 ? '#e74c3c' : '#f39c12';
    ctx.fillRect(ptrX - 2, barY - 2, 4, barH + 4);

    // 底部操作提示
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, this.ch - 30, cw, 30);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('W/↑前进  S/↓后退  A/← D/→转向  Shift刹车  Space换挡  R重置', cw / 2, this.ch - 15);
  }

  // 绘制虚拟摇杆（移动端）
  drawTouchControls(inputManager) {
    if (!inputManager.isMobile) return;
    const ctx = this.ctx;
    const cw = this.cw;
    const ch = this.ch;

    ctx.globalAlpha = 0.25;

    // 左侧摇杆底座
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(80, ch - 100, 50, 0, Math.PI * 2);
    ctx.stroke();

    // 摇杆位置
    const js = inputManager._joystick;
    if (js.active) {
      const dx = js.x - js.startX;
      const dy = js.y - js.startY;
      const dist = Math.min(40, Math.sqrt(dx * dx + dy * dy));
      const angle = Math.atan2(dy, dx);
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(80 + Math.cos(angle) * dist, ch - 100 + Math.sin(angle) * dist, 18, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(80, ch - 100, 18, 0, Math.PI * 2);
      ctx.fill();
    }

    // 右侧前进/后退按钮
    const btnX = cw - 80;
    // 前进
    ctx.fillStyle = inputManager._forwardActive ? '#2ecc71' : '#fff';
    ctx.beginPath();
    ctx.arc(btnX, ch - 160, 35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#000';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('前进', btnX, ch - 160);

    // 后退
    ctx.fillStyle = inputManager._backwardActive ? '#e74c3c' : '#fff';
    ctx.beginPath();
    ctx.arc(btnX, ch - 70, 35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#000';
    ctx.fillText('后退', btnX, ch - 70);

    ctx.globalAlpha = 1;
  }

  // 绘制小地图
  drawMinimap(mapW, mapH, car, walls, spots) {
    const ctx = this.ctx;
    const cw = this.cw;
    const mmW = 120;
    const mmH = mmW * (mapH / mapW);
    const mmX = cw - mmW - 10;
    const mmY = 50;
    const scaleX = mmW / mapW;
    const scaleY = mmH / mapH;

    // 背景
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(mmX - 2, mmY - 2, mmW + 4, mmH + 4);

    ctx.fillStyle = '#2c3e50';
    ctx.fillRect(mmX, mmY, mmW, mmH);

    // 墙壁
    ctx.fillStyle = '#546e7a';
    for (const w of walls) {
      ctx.fillRect(mmX + w.x * scaleX, mmY + w.y * scaleY, Math.max(1, w.w * scaleX), Math.max(1, w.h * scaleY));
    }

    // 目标车位
    for (const s of spots) {
      if (s.target) {
        ctx.fillStyle = 'rgba(46, 204, 113, 0.6)';
        ctx.fillRect(mmX + s.x * scaleX, mmY + s.y * scaleY, s.w * scaleX, s.h * scaleY);
      }
    }

    // 玩家
    ctx.fillStyle = '#3498db';
    ctx.beginPath();
    ctx.arc(mmX + car.x * scaleX, mmY + car.y * scaleY, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // 绘制菜单画面
  drawMenu() {
    const ctx = this.ctx;
    const cw = this.cw;
    const ch = this.ch;

    // 背景
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, cw, ch);

    // 标题
    ctx.fillStyle = '#ecf0f1';
    ctx.font = 'bold 48px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🚗 模拟停车', cw / 2, ch * 0.25);

    ctx.font = '18px sans-serif';
    ctx.fillStyle = '#95a5a6';
    ctx.fillText('体验真实停车场景', cw / 2, ch * 0.33);

    // 菜单按钮
    const buttons = [
      { text: '开始游戏', y: 0.40 },
      { text: '自由练习', y: 0.52 },
      { text: '自定义关卡', y: 0.64 },
      { text: '操作说明', y: 0.76 },
    ];

    this._menuButtons = [];
    for (const btn of buttons) {
      const bx = cw / 2 - 100;
      const by = ch * btn.y - 22;
      const bw = 200;
      const bh = 44;

      ctx.fillStyle = 'rgba(52, 152, 219, 0.15)';
      ctx.strokeStyle = '#3498db';
      ctx.lineWidth = 2;
      this._roundRect(ctx, bx, by, bw, bh, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ecf0f1';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(btn.text, cw / 2, ch * btn.y);

      this._menuButtons.push({ x: bx, y: by, w: bw, h: bh, action: btn.text });
    }
  }

  // 绘制关卡选择画面
  drawLevelSelect(levels, unlockedLevel) {
    const ctx = this.ctx;
    const cw = this.cw;
    const ch = this.ch;

    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, cw, ch);

    ctx.fillStyle = '#ecf0f1';
    ctx.font = 'bold 32px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('选择关卡', cw / 2, 50);

    this._levelButtons = [];
    const cols = 4;
    const btnW = 140;
    const btnH = 80;
    const gap = 16;
    const startX = (cw - (cols * btnW + (cols - 1) * gap)) / 2;

    for (let i = 0; i < levels.length; i++) {
      const level = levels[i];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const bx = startX + col * (btnW + gap);
      const by = 100 + row * (btnH + gap);
      const locked = level.id > unlockedLevel;

      // 按钮背景
      ctx.fillStyle = locked ? 'rgba(100,100,100,0.3)' : 'rgba(52, 152, 219, 0.15)';
      ctx.strokeStyle = locked ? '#555' : '#3498db';
      ctx.lineWidth = 2;
      this._roundRect(ctx, bx, by, btnW, btnH, 8);
      ctx.fill();
      ctx.stroke();

      // 关卡编号
      ctx.fillStyle = locked ? '#555' : '#3498db';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText(locked ? '🔒' : `${level.id}`, bx + btnW / 2, by + 25);

      // 关卡名称
      ctx.fillStyle = locked ? '#555' : '#ecf0f1';
      ctx.font = '14px sans-serif';
      ctx.fillText(locked ? '未解锁' : level.name, bx + btnW / 2, by + 55);

      if (!locked) {
        this._levelButtons.push({ x: bx, y: by, w: btnW, h: btnH, levelId: level.id });
      }
    }

    // 返回按钮
    const backX = cw / 2 - 60;
    const backY = ch - 60;
    ctx.fillStyle = 'rgba(231, 76, 60, 0.15)';
    ctx.strokeStyle = '#e74c3c';
    ctx.lineWidth = 2;
    this._roundRect(ctx, backX, backY, 120, 40, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ecf0f1';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('返回', cw / 2, backY + 20);
    this._backButton = { x: backX, y: backY, w: 120, h: 40 };
  }

  // 绘制自定义关卡列表
  drawCustomMaps(maps) {
    const ctx = this.ctx;
    const cw = this.cw;
    const ch = this.ch;

    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, cw, ch);

    ctx.fillStyle = '#ecf0f1';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('自定义关卡', cw / 2, 40);

    this._customMapButtons = [];

    // 新建地图按钮
    const newBtnW = 140;
    const newBtnX = (cw - newBtnW) / 2;
    const newBtnY = 65;
    ctx.fillStyle = 'rgba(46, 204, 113, 0.2)';
    ctx.strokeStyle = '#2ecc71';
    ctx.lineWidth = 1.5;
    this._roundRect(ctx, newBtnX, newBtnY, newBtnW, 32, 6);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2ecc71';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+ 新建地图', newBtnX + newBtnW / 2, newBtnY + 16);
    this._customMapButtons.push({ x: newBtnX, y: newBtnY, w: newBtnW, h: 32, action: 'new' });

    // 批量导入/导出按钮
    const batchBtnW = 100;
    const batchBtnY = 65;
    const batchGap = 10;

    // 导出全部按钮
    const exportBtnX = newBtnX + newBtnW + batchGap;
    ctx.fillStyle = 'rgba(243, 156, 18, 0.2)';
    ctx.strokeStyle = '#f39c12';
    ctx.lineWidth = 1.5;
    this._roundRect(ctx, exportBtnX, batchBtnY, batchBtnW, 32, 6);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f39c12';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('📤 导出全部', exportBtnX + batchBtnW / 2, batchBtnY + 16);
    this._customMapButtons.push({ x: exportBtnX, y: batchBtnY, w: batchBtnW, h: 32, action: 'exportAll' });

    // 导入按钮
    const importBtnX = exportBtnX + batchBtnW + batchGap;
    ctx.fillStyle = 'rgba(26, 188, 156, 0.2)';
    ctx.strokeStyle = '#1abc9c';
    ctx.lineWidth = 1.5;
    this._roundRect(ctx, importBtnX, batchBtnY, batchBtnW, 32, 6);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1abc9c';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('📥 导入', importBtnX + batchBtnW / 2, batchBtnY + 16);
    this._customMapButtons.push({ x: importBtnX, y: batchBtnY, w: batchBtnW, h: 32, action: 'import' });

    const listStartY = 110;

    if (maps.length === 0) {
      ctx.fillStyle = '#7f8c8d';
      ctx.font = '15px sans-serif';
      ctx.fillText('还没有保存的地图，点击上方创建', cw / 2, listStartY + 40);
    } else {
      const itemH = 60;
      const maxW = 500;
      const startX = (cw - maxW) / 2;

      for (let i = 0; i < maps.length; i++) {
        const m = maps[i];
        const iy = listStartY + i * (itemH + 8);

        // 背景
        ctx.fillStyle = 'rgba(52, 152, 219, 0.1)';
        ctx.strokeStyle = '#3498db';
        ctx.lineWidth = 1.5;
        this._roundRect(ctx, startX, iy, maxW, itemH, 8);
        ctx.fill(); ctx.stroke();

        // 名称
        ctx.fillStyle = '#ecf0f1';
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(m.name || '未命名', startX + 15, iy + 20);

        // 信息
        ctx.fillStyle = '#7f8c8d';
        ctx.font = '12px sans-serif';
        const elemCount = (m.walls?.length || 0) + (m.parkedCars?.length || 0) + (m.cones?.length || 0);
        ctx.fillText(`${m.mapWidth}×${m.mapHeight}  元素:${elemCount}  车位:${m.parkingSpots?.length || 0}`, startX + 15, iy + 42);

        // 按钮
        const btnY = iy + 12;
        const btnH = 36;
        const btns = [
          { label: '▶ 玩', action: 'play', color: '#2ecc71', bx: startX + maxW - 230 },
          { label: '✏ 编辑', action: 'edit', color: '#3498db', bx: startX + maxW - 165 },
          { label: '🗑', action: 'delete', color: '#e74c3c', bx: startX + maxW - 85 },
        ];

        for (const b of btns) {
          const bw = b.action === 'delete' ? 40 : 65;
          ctx.fillStyle = b.bg || 'rgba(255,255,255,0.05)';
          ctx.strokeStyle = b.color;
          ctx.lineWidth = 1;
          this._roundRect(ctx, b.bx, btnY, bw, btnH, 5);
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#ecf0f1';
          ctx.font = '13px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(b.label, b.bx + bw / 2, btnY + btnH / 2);

          this._customMapButtons.push({
            x: b.bx, y: btnY, w: bw, h: btnH,
            action: b.action, mapId: m.id, name: m.name,
            levelData: this._mapToLevel(m),
          });
        }
      }
    }

    // 返回按钮
    const backX = cw / 2 - 60;
    const backY = ch - 60;
    ctx.fillStyle = 'rgba(231, 76, 60, 0.15)';
    ctx.strokeStyle = '#e74c3c';
    ctx.lineWidth = 2;
    this._roundRect(ctx, backX, backY, 120, 40, 8);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ecf0f1';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('返回', cw / 2, backY + 20);
    this._backButton = { x: backX, y: backY, w: 120, h: 40 };
  }

  // 地图数据转关卡格式
  _mapToLevel(m) {
    return {
      id: 99,
      name: m.name || '自定义地图',
      description: '自定义地图',
      hint: '',
      map: { width: m.mapWidth || 700, height: m.mapHeight || 550 },
      walls: (m.walls || []).map(w => ({ x: w.x, y: w.y, w: w.w, h: w.h })),
      parkedCars: (m.parkedCars || []).map(c => ({
        x: c.x, y: c.y, w: c.w, h: c.h, angle: c.angle,
        color: c.color, pushable: c.pushable,
      })),
      parkingSpots: (m.parkingSpots || []).map(s => ({
        x: s.x, y: s.y, w: s.w, h: s.h, angle: s.angle, target: s.target,
      })),
      cones: (m.cones || []).map(c => ({ x: c.x, y: c.y, radius: c.radius })),
      player: m.playerStart || { x: 100, y: 100, angle: 0 },
      timeLimit: 0,
      starThresholds: { three: 0, two: 0 },
      maxCollisions: 999,
      features: (m.parkedCars || []).some(c => c.pushable) ? ['pushable-cars'] : [],
    };
  }

  // 绘制结算画面
  drawResult(result, isCustom = false) {
    const ctx = this.ctx;
    const cw = this.cw;
    const ch = this.ch;

    // 半透明遮罩
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(0, 0, cw, ch);

    // 结果卡片
    const cardW = 320;
    const cardH = 310;
    const cx = (cw - cardW) / 2;
    const cy = (ch - cardH) / 2;

    ctx.fillStyle = '#1a1a2e';
    ctx.strokeStyle = '#3498db';
    ctx.lineWidth = 2;
    this._roundRect(ctx, cx, cy, cardW, cardH, 12);
    ctx.fill();
    ctx.stroke();

    // 标题
    ctx.fillStyle = result.success ? '#2ecc71' : '#e74c3c';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(result.success ? '🎉 停车成功！' : '💥 停车失败', cw / 2, cy + 40);

    // 星级
    if (result.success) {
      const stars = '⭐'.repeat(result.stars) + '☆'.repeat(3 - result.stars);
      ctx.font = 'bold 32px sans-serif';
      ctx.fillText(stars, cw / 2, cy + 85);
    }

    // 详情
    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#bdc3c7';
    ctx.fillText(`用时: ${result.time.toFixed(1)} 秒`, cw / 2, cy + 130);
    ctx.fillText(`碰撞: ${result.collisions} 次`, cw / 2, cy + 155);

    if (!result.success && result.reason) {
      ctx.fillStyle = '#e74c3c';
      ctx.fillText(result.reason, cw / 2, cy + 185);
    }

    // 按钮（三个，横向排列）
    this._resultButtons = [];
    const btnW = 88;
    const btnGap = 8;
    const totalW = btnW * 3 + btnGap * 2;
    const btnStartX = (cw - totalW) / 2;
    const btnY = cy + cardH - 55;

    ctx.font = 'bold 13px sans-serif';
    ctx.textBaseline = 'middle';

    const btnDefs = [
      { label: '重玩', action: 'retry', color: '#3498db', bg: 'rgba(52,152,219,0.2)' },
      { label: (result.success && !isCustom) ? '下一关' : '返回', action: (result.success && !isCustom) ? 'next' : 'back', color: '#2ecc71', bg: 'rgba(46,204,113,0.2)' },
      { label: '主菜单', action: 'quit', color: '#e67e22', bg: 'rgba(230,126,34,0.2)' },
    ];

    for (let i = 0; i < btnDefs.length; i++) {
      const b = btnDefs[i];
      const bx = btnStartX + i * (btnW + btnGap);
      ctx.fillStyle = b.bg;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 1.5;
      this._roundRect(ctx, bx, btnY, btnW, 34, 6);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ecf0f1';
      ctx.textAlign = 'center';
      ctx.fillText(b.label, bx + btnW / 2, btnY + 17);
      this._resultButtons.push({ x: bx, y: btnY, w: btnW, h: 34, action: b.action });
    }
  }

  // 绘制操作说明
  drawHelp() {
    const ctx = this.ctx;
    const cw = this.cw;
    const ch = this.ch;

    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, cw, ch);

    ctx.fillStyle = '#ecf0f1';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('操作说明', cw / 2, 50);

    const lines = [
      ['↑ / W', '油门前进'],
      ['↓ / S', '刹车'],
      ['← → / A D', '左右转向'],
      ['Shift', '切换 D/R 挡'],
      ['R', '重置当前关卡'],
      ['ESC', '暂停'],
      ['', ''],
      ['移动端', '左侧摇杆转向，右侧按钮油门刹车'],
      ['', ''],
      ['目标', '把车停入绿色高亮车位'],
      ['提示', '慢速操控，善用倒车'],
    ];

    ctx.font = '15px sans-serif';
    ctx.textAlign = 'left';
    let y = 110;
    for (const [key, desc] of lines) {
      if (key === '') { y += 8; continue; }
      ctx.fillStyle = '#3498db';
      ctx.fillText(key, cw / 2 - 140, y);
      ctx.fillStyle = '#ecf0f1';
      ctx.fillText(desc, cw / 2 - 20, y);
      y += 28;
    }

    // 返回按钮
    const backX = cw / 2 - 60;
    const backY = ch - 60;
    ctx.fillStyle = 'rgba(231, 76, 60, 0.15)';
    ctx.strokeStyle = '#e74c3c';
    ctx.lineWidth = 2;
    this._roundRect(ctx, backX, backY, 120, 40, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ecf0f1';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('返回', cw / 2, backY + 20);
    this._backButton = { x: backX, y: backY, w: 120, h: 40 };
  }

  // 绘制暂停画面（带按钮）
  drawPause() {
    const ctx = this.ctx;
    const cw = this.cw;
    const ch = this.ch;

    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(0, 0, cw, ch);

    // 卡片
    const cardW = 260;
    const cardH = 240;
    const cx = (cw - cardW) / 2;
    const cy = (ch - cardH) / 2;

    ctx.fillStyle = '#1a1a2e';
    ctx.strokeStyle = '#3498db';
    ctx.lineWidth = 2;
    this._roundRect(ctx, cx, cy, cardW, cardH, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ecf0f1';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⏸ 暂停', cw / 2, cy + 40);

    // 按钮
    const btns = [
      { label: '继续游戏', action: 'resume', color: '#2ecc71', bg: 'rgba(46,204,113,0.2)' },
      { label: '重玩本关', action: 'retry', color: '#3498db', bg: 'rgba(52,152,219,0.2)' },
      { label: '返回主菜单', action: 'quit', color: '#e74c3c', bg: 'rgba(231,76,60,0.2)' },
    ];

    this._pauseButtons = [];
    const btnW = 200;
    const btnH = 38;
    const btnX = (cw - btnW) / 2;
    let btnY = cy + 80;

    for (const b of btns) {
      ctx.fillStyle = b.bg;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 1.5;
      this._roundRect(ctx, btnX, btnY, btnW, btnH, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ecf0f1';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(b.label, cw / 2, btnY + btnH / 2);
      this._pauseButtons.push({ x: btnX, y: btnY, w: btnW, h: btnH, action: b.action });
      btnY += btnH + 12;
    }
  }

  // 圆角矩形辅助
  _roundRect(ctx, x, y, w, h, r) {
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

  // 检测点击按钮（支持数组或单个对象）
  hitTestButton(mx, my, buttons) {
    if (!buttons) return null;
    const list = Array.isArray(buttons) ? buttons : [buttons];
    for (const btn of list) {
      if (mx >= btn.x && mx <= btn.x + btn.w && my >= btn.y && my <= btn.y + btn.h) {
        return btn;
      }
    }
    return null;
  }
}
