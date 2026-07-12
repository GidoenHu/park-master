// 游戏状态机与场景管理

import { Car } from './car.js';
import { LEVELS, FREE_DRIVE_MAP } from './levels.js';
import { CollisionDetector } from './collision.js';
import { Camera } from './camera.js';
import { Renderer } from './renderer.js';
import { InputManager } from './input.js';

const DEG2RAD = Math.PI / 180;

// 游戏状态
export const STATE = {
  MENU: 'menu',
  LEVEL_SELECT: 'levelSelect',
  PLAYING: 'playing',
  PAUSED: 'paused',
  RESULT: 'result',
  HELP: 'help',
  FREE_DRIVE: 'freeDrive',
};

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.input = new InputManager(canvas);
    this.collision = new CollisionDetector();
    this.camera = new Camera(canvas.width, canvas.height);

    this.state = STATE.MENU;
    this.unlockedLevel = 1;
    this.currentLevel = null;
    this.car = null;
    this.parkedCars = []; // 已停车辆（可推动的）
    this.elapsed = 0;
    this.result = null;
    this.lastResult = null;

    // 按 ESC 切换暂停
    this._escPressed = false;

    // 菜单按钮点击
    this._setupClicks();

    // 加载存档
    this._loadProgress();
  }

  _setupClicks() {
    this.canvas.addEventListener('click', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      // 缩放坐标到 canvas 实际分辨率
      const scaleX = this.canvas.width / rect.width;
      const scaleY = this.canvas.height / rect.height;
      const cx = mx * scaleX;
      const cy = my * scaleY;

      this._handleClick(cx, cy);
    });
  }

  _handleClick(cx, cy) {
    const R = this.renderer;

    switch (this.state) {
      case STATE.MENU: {
        const btn = R.hitTestButton(cx, cy, R._menuButtons);
        if (btn) {
          if (btn.action === '开始游戏') {
            this.state = STATE.LEVEL_SELECT;
          } else if (btn.action === '自由练习') {
            this._loadLevel(FREE_DRIVE_MAP, true);
            this.state = STATE.FREE_DRIVE;
          } else if (btn.action === '操作说明') {
            this.state = STATE.HELP;
          }
        }
        break;
      }

      case STATE.LEVEL_SELECT: {
        const levelBtn = R.hitTestButton(cx, cy, R._levelButtons);
        if (levelBtn) {
          const level = LEVELS.find(l => l.id === levelBtn.levelId);
          if (level) {
            this._loadLevel(level);
            this.state = STATE.PLAYING;
          }
        }
        const backBtn = R.hitTestButton(cx, cy, R._backButton);
        if (backBtn) {
          this.state = STATE.MENU;
        }
        break;
      }

      case STATE.HELP: {
        const backBtn = R.hitTestButton(cx, cy, R._backButton);
        if (backBtn) {
          this.state = STATE.MENU;
        }
        break;
      }

      case STATE.RESULT: {
        const btn = R.hitTestButton(cx, cy, R._resultButtons);
        if (btn) {
          if (btn.action === 'retry') {
            this._loadLevel(this.currentLevel);
            this.state = STATE.PLAYING;
          } else if (btn.action === 'next') {
            const nextId = this.currentLevel.id + 1;
            const nextLevel = LEVELS.find(l => l.id === nextId);
            if (nextLevel) {
              this._loadLevel(nextLevel);
              this.state = STATE.PLAYING;
            } else {
              this.state = STATE.LEVEL_SELECT;
            }
          } else if (btn.action === 'back') {
            this.state = STATE.LEVEL_SELECT;
          }
        }
        break;
      }
    }
  }

  _loadLevel(levelData, isFreeDrive = false) {
    this.currentLevel = levelData;
    this.elapsed = 0;
    this.result = null;

    // 创建玩家车辆
    const p = levelData.player;
    this.car = new Car(p.x, p.y, p.angle);

    // 创建已停车辆（支持推动的）
    this.parkedCars = (levelData.parkedCars || []).map(c => ({
      ...c,
      origX: c.x,
      origY: c.y,
      pushVx: 0,
      pushVy: 0,
    }));

    // 重设摄像机
    this.camera.x = p.x - this.canvas.width / 2;
    this.camera.y = p.y - this.canvas.height / 2;
    this.camera.zoom = isFreeDrive ? 1.0 : 1.3;
    this.camera.clamp(levelData.map.width, levelData.map.height);
  }

  resize(w, h) {
    this.canvas.width = w;
    this.canvas.height = h;
    this.camera.resize(w, h);
  }

  update(dt) {
    // ESC 暂停/继续
    if (this.input._keys['Escape'] && !this._escPressed) {
      this._escPressed = true;
      if (this.state === STATE.PLAYING || this.state === STATE.FREE_DRIVE) {
        this.state = STATE.PAUSED;
      } else if (this.state === STATE.PAUSED) {
        this.state = STATE.PLAYING;
      }
    }
    if (!this.input._keys['Escape']) {
      this._escPressed = false;
    }

    // R 重置
    if ((this.state === STATE.PLAYING || this.state === STATE.FREE_DRIVE) &&
        this.input._keys['KeyR'] && this.currentLevel) {
      this._loadLevel(this.currentLevel, this.state === STATE.FREE_DRIVE);
    }

    if (this.state !== STATE.PLAYING && this.state !== STATE.FREE_DRIVE) return;
    if (!this.car || !this.currentLevel) return;

    // 输入
    this.input.update();

    // 更新车辆
    this.car.update(dt, this.input);

    // 更新可推动的已停车辆
    for (const pc of this.parkedCars) {
      if (pc.pushable) {
        // 摩擦力减速
        pc.pushVx *= (1 - 3 * dt);
        pc.pushVy *= (1 - 3 * dt);
        if (Math.abs(pc.pushVx) < 0.5) pc.pushVx = 0;
        if (Math.abs(pc.pushVy) < 0.5) pc.pushVy = 0;
        pc.x += pc.pushVx * dt;
        pc.y += pc.pushVy * dt;
      }
    }

    // 碰撞检测
    this._checkCollisions();

    // 停车判定
    this._checkParking();

    // 计时
    this.elapsed += dt;

    // 时间限制检查
    if (this.currentLevel.timeLimit > 0 && this.elapsed >= this.currentLevel.timeLimit) {
      this._endGame(false, '时间到！');
    }

    // 碰撞次数检查
    if (this.car.collisions > this.currentLevel.maxCollisions) {
      this._endGame(false, '碰撞次数过多');
    }

    // 摄像机跟随
    this.camera.follow(this.car.x, this.car.y, dt);
    this.camera.clamp(this.currentLevel.map.width, this.currentLevel.map.height);

    // 震动更新
    this.collision.updateShake(dt);
  }

  _checkCollisions() {
    const car = this.car;
    const obb = car.getOBB();
    const level = this.currentLevel;

    // vs 墙壁
    for (const wall of level.walls) {
      const hit = this.collision.checkOBBvsAABB(obb, wall);
      if (hit) {
        this.collision.resolveCarCollision(car, hit);
        obb.splice(0, obb.length, ...car.getOBB()); // 更新 OBB
      }
    }

    // vs 已停车辆
    for (const pc of this.parkedCars) {
      // 旋转90°/270°时交换宽高，让碰撞体匹配视觉
      const angle = (pc.angle || 0) % 360;
      const swapped = (angle === 90 || angle === 270);
      const pcAABB = { x: pc.x, y: pc.y, w: swapped ? pc.h : pc.w, h: swapped ? pc.w : pc.h };
      const hit = this.collision.checkOBBvsAABB(obb, pcAABB);
      if (hit) {
        if (pc.pushable) {
          // 推动效果
          const pushDir = car.heading;
          const pushForce = Math.abs(car.speed) * 0.3;
          pc.pushVx += Math.cos(pushDir) * pushForce;
          pc.pushVy += Math.sin(pushDir) * pushForce;

          // 轻微减速
          car.speed *= 0.7;
          car.collisions++;
          car.collisionTimer = 0.08;
        } else {
          this.collision.resolveCarCollision(car, hit);
        }
        obb.splice(0, obb.length, ...car.getOBB());
      }
    }

    // vs 地图边界
    const mapW = level.map.width;
    const mapH = level.map.height;
    const margin = 5;
    if (car.x < margin || car.x > mapW - margin || car.y < margin || car.y > mapH - margin) {
      car.x = Math.max(margin, Math.min(mapW - margin, car.x));
      car.y = Math.max(margin, Math.min(mapH - margin, car.y));
      car.speed *= -0.2;
      if (Math.abs(car.speed) < 2) car.speed = 0;
      car.collisions++;
      car.collisionTimer = 0.1;
      this.collision.shakeAmount = 3;
      this.collision.shakeTimer = 0.1;
    }
  }

  _checkParking() {
    const level = this.currentLevel;
    const targetSpot = level.parkingSpots.find(s => s.target);
    if (!targetSpot) return;

    const car = this.car;
    const carOBB = car.getOBB();

    // 获取车位4个角
    const spotCorners = this._getSpotCorners(targetSpot);

    // 条件1：车辆4顶点都在车位内
    let allInside = true;
    for (const v of carOBB) {
      if (!this.collision.pointInOBB(v, spotCorners)) {
        allInside = false;
        break;
      }
    }
    if (!allInside) return;

    // 条件2：朝向偏差 < 20°
    let angleDiff = Math.abs(car.heading - (targetSpot.angle || 0) * DEG2RAD);
    angleDiff = Math.min(angleDiff, 2 * Math.PI - angleDiff);
    if (angleDiff > 20 * DEG2RAD) return;

    // 条件3：速度接近0
    if (Math.abs(car.speed) > 5) return;

    // 停车成功！
    this._endGame(true);
  }

  _getSpotCorners(spot) {
    const cx = spot.x + spot.w / 2;
    const cy = spot.y + spot.h / 2;
    const angle = (spot.angle || 0) * DEG2RAD;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const hw = spot.w / 2;
    const hh = spot.h / 2;

    return [
      { x: cx - hw * cos + hh * sin, y: cy - hw * sin - hh * cos },
      { x: cx + hw * cos + hh * sin, y: cy + hw * sin - hh * cos },
      { x: cx + hw * cos - hh * sin, y: cy + hw * sin + hh * cos },
      { x: cx - hw * cos - hh * sin, y: cy - hw * sin + hh * cos },
    ];
  }

  _endGame(success, reason = '') {
    if (this.state === STATE.FREE_DRIVE) return; // 自由驾驶不结算

    const level = this.currentLevel;
    let stars = 0;
    if (success) {
      if (this.elapsed <= level.starThresholds.three) stars = 3;
      else if (this.elapsed <= level.starThresholds.two) stars = 2;
      else stars = 1;

      // 解锁下一关
      if (level.id >= this.unlockedLevel) {
        this.unlockedLevel = level.id + 1;
        this._saveProgress();
      }
    }

    this.result = {
      success,
      stars,
      time: this.elapsed,
      collisions: this.car.collisions,
      reason,
    };
    this.lastResult = this.result;
    this.state = STATE.RESULT;
  }

  render() {
    const R = this.renderer;
    const ctx = R.ctx;

    R.clear();

    switch (this.state) {
      case STATE.MENU:
        R.drawMenu();
        break;

      case STATE.LEVEL_SELECT:
        R.drawLevelSelect(LEVELS, this.unlockedLevel);
        break;

      case STATE.HELP:
        R.drawHelp();
        break;

      case STATE.PAUSED:
        // 先画游戏画面
        this._renderGame();
        R.drawPause();
        break;

      case STATE.PLAYING:
      case STATE.FREE_DRIVE:
        this._renderGame();
        break;

      case STATE.RESULT:
        this._renderGame();
        R.drawResult(this.result);
        break;
    }
  }

  _renderGame() {
    const R = this.renderer;
    const ctx = R.ctx;
    const level = this.currentLevel;
    if (!level) return;

    // 摄像机震动偏移
    const shake = this.collision.getShakeOffset();

    // 应用摄像机变换
    this.camera.applyTransform(ctx);

    // 震动
    if (shake.x !== 0 || shake.y !== 0) {
      ctx.translate(shake.x, shake.y);
    }

    // 1. 地面
    R.drawGround(level.map.width, level.map.height);

    // 2. 车位线
    R.drawParkingSpots(level.parkingSpots);

    // 3. 目标车位（高亮）
    const targetSpot = level.parkingSpots.find(s => s.target);
    R.drawTargetSpot(targetSpot, R.time);

    // 4. 墙壁
    R.drawWalls(level.walls);

    // 5. 已停车辆
    for (const pc of this.parkedCars) {
      R.drawParkedCar(pc);
    }

    // 6. 玩家车辆
    if (this.car) {
      R.drawPlayerCar(this.car, R.time);
    }

    // 恢复变换
    this.camera.restoreTransform(ctx);

    // 7. HUD（屏幕空间）
    if (this.car && (this.state === STATE.PLAYING || this.state === STATE.FREE_DRIVE)) {
      R.drawHUD(this.car, {
        timeLimit: level.timeLimit,
        elapsed: this.elapsed,
      });

      // 小地图
      R.drawMinimap(level.map.width, level.map.height, this.car, level.walls, level.parkingSpots);

      // 虚拟摇杆
      R.drawTouchControls(this.input);

      // 关卡信息
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(`${level.name}`, 10, 50);
    }
  }

  _saveProgress() {
    try {
      localStorage.setItem('carpark_unlocked', this.unlockedLevel.toString());
    } catch (e) { /* ignore */ }
  }

  _loadProgress() {
    try {
      const saved = localStorage.getItem('carpark_unlocked');
      if (saved) this.unlockedLevel = parseInt(saved, 10) || 1;
    } catch (e) { /* ignore */ }
  }
}
