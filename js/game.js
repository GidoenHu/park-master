// 游戏状态机与场景管理（重写版）

import { Car } from './car.js';
import { LEVELS, FREE_DRIVE_MAP } from './levels.js';
import { CollisionDetector } from './collision.js';
import { Camera } from './camera.js';
import { Renderer } from './renderer.js';
import { InputManager } from './input.js';
import { MapEditor } from './editor.js';

const DEG2RAD = Math.PI / 180;

export const STATE = {
  MENU: 'menu',
  LEVEL_SELECT: 'levelSelect',
  CUSTOM_MAPS: 'customMaps',
  PLAYING: 'playing',
  PAUSED: 'paused',
  RESULT: 'result',
  HELP: 'help',
  FREE_DRIVE: 'freeDrive',
  EDITOR: 'editor',
};

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.input = new InputManager(canvas);
    this.collision = new CollisionDetector();
    this.camera = new Camera(canvas.width, canvas.height);

    this.state = STATE.MENU;
    this._prevState = null; // 暂停前的状态
    this.unlockedLevel = 1;
    this.currentLevel = null;
    this.currentLevelIsCustom = false;

    // 编辑器
    this.editor = new MapEditor(canvas);
    this.editor.onTest = (levelData) => {
      this.currentLevelIsCustom = true;
      this._loadLevel(levelData);
      this.state = STATE.PLAYING;
    };
    this.editor.onBack = () => {
      this.state = STATE.CUSTOM_MAPS;
    };

    this.car = null;
    this.parkedCars = [];
    this.cones = []; // 雪糕筒
    this.elapsed = 0;
    this.result = null;

    this._escPressed = false;

    this._setupClicks();
    this._loadProgress();
  }

  // ---- 点击处理 ----

  _setupClicks() {
    this.canvas.addEventListener('click', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      this._handleClick(cx, cy);
    });

    // 鼠标追踪（用于 hover 效果）
    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.renderer.updateMouse(e.clientX - rect.left, e.clientY - rect.top);
    });
    this.canvas.addEventListener('mouseleave', () => {
      this.renderer.updateMouse(-1, -1);
    });
  }

  _handleClick(cx, cy) {
    const R = this.renderer;

    switch (this.state) {
      case STATE.MENU: {
        const btn = R.hitTestButton(cx, cy, R._menuButtons);
        if (btn) {
          switch (btn.action) {
            case '开始游戏':
              this.state = STATE.LEVEL_SELECT;
              break;
            case '自由练习':
              this.currentLevelIsCustom = false;
              this._loadLevel(FREE_DRIVE_MAP, true);
              this.state = STATE.FREE_DRIVE;
              break;
            case '自定义关卡':
              this.state = STATE.CUSTOM_MAPS;
              break;
            case '操作说明':
              this.state = STATE.HELP;
              break;
          }
        }
        break;
      }

      case STATE.LEVEL_SELECT: {
        const lb = R.hitTestButton(cx, cy, R._levelButtons);
        if (lb) {
          const level = LEVELS.find(l => l.id === lb.levelId);
          if (level) {
            this.currentLevelIsCustom = false;
            this._loadLevel(level);
            this.state = STATE.PLAYING;
          }
        }
        if (R.hitTestButton(cx, cy, R._backButton)) this.state = STATE.MENU;
        break;
      }

      case STATE.PLAYING:
      case STATE.FREE_DRIVE: {
        // 暂停按钮（HUD 右上角）
        if (R._pauseHudBtn && R.hitTestButton(cx, cy, [R._pauseHudBtn])) {
          this._prevState = this.state;
          this.state = STATE.PAUSED;
        }
        break;
      }

      case STATE.HELP: {
        if (R.hitTestButton(cx, cy, R._backButton)) this.state = STATE.MENU;
        break;
      }

      case STATE.CUSTOM_MAPS: {
        const mapBtn = R.hitTestButton(cx, cy, R._customMapButtons);
        if (mapBtn) {
          if (mapBtn.action === 'new') {
            this.editor.newMap();
            this.state = STATE.EDITOR;
          } else if (mapBtn.action === 'play') {
            this.currentLevelIsCustom = true;
            this._loadLevel(mapBtn.levelData);
            this.state = STATE.PLAYING;
          } else if (mapBtn.action === 'delete') {
            if (confirm(`删除「${mapBtn.name}」？`)) {
              MapEditor.deleteMap(mapBtn.mapId);
            }
          } else if (mapBtn.action === 'edit') {
            const maps = MapEditor.getAllMaps();
            const map = maps.find(m => m.id === mapBtn.mapId);
            if (map) {
              this.editor.loadMap(map);
              this.state = STATE.EDITOR;
            }
          } else if (mapBtn.action === 'exportAll') {
            const maps = MapEditor.getAllMaps();
            if (maps.length === 0) {
              alert('没有可导出的地图！');
              return;
            }
            const data = JSON.stringify(maps, null, 2);
            const blob = new Blob([data], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `park-master-maps-${new Date().toISOString().slice(0, 10)}.json`;
            a.click();
            URL.revokeObjectURL(url);
            alert(`已导出 ${maps.length} 个地图！`);
          } else if (mapBtn.action === 'import') {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = '.json';
            input.multiple = true;
            input.onchange = (e) => {
              const files = Array.from(e.target.files);
              if (files.length === 0) return;

              let importCount = 0;
              let errorCount = 0;

              const processFile = (file) => {
                return new Promise((resolve) => {
                  const reader = new FileReader();
                  reader.onload = (ev) => {
                    try {
                      const data = JSON.parse(ev.target.result);
                      const mapsToImport = Array.isArray(data) ? data : [data];
                      const existingMaps = MapEditor.getAllMaps();

                      for (const mapData of mapsToImport) {
                        // 确保有必要的字段
                        if (!mapData.name) mapData.name = '导入地图';
                        if (!mapData.id) mapData.id = Date.now() + Math.random();
                        mapData.savedAt = new Date().toISOString();
                        existingMaps.push(mapData);
                        importCount++;
                      }

                      localStorage.setItem('carpark_custom_maps', JSON.stringify(existingMaps));
                      resolve();
                    } catch (err) {
                      errorCount++;
                      resolve();
                    }
                  };
                  reader.readAsText(file);
                });
              };

              Promise.all(files.map(processFile)).then(() => {
                if (importCount > 0) {
                  alert(`成功导入 ${importCount} 个地图！${errorCount > 0 ? `\n${errorCount} 个文件解析失败` : ''}`);
                } else {
                  alert('导入失败：没有有效的地图数据');
                }
              });
            };
            input.click();
          }
        }
        if (R.hitTestButton(cx, cy, R._backButton)) this.state = STATE.MENU;
        break;
      }

      case STATE.PAUSED: {
        if (R.hitTestButton(cx, cy, R._pauseButtons)) {
          const btn = R.hitTestButton(cx, cy, R._pauseButtons);
          if (btn.action === 'resume') {
            this.state = this._prevState || STATE.PLAYING;
          } else if (btn.action === 'retry') {
            this._loadLevel(this.currentLevel, this.state === STATE.FREE_DRIVE);
            this.state = STATE.PLAYING;
          } else if (btn.action === 'quit') {
            this.state = STATE.MENU;
          }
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
            if (this.currentLevelIsCustom) {
              // 自定义地图没有「下一关」，回到列表
              this.state = STATE.CUSTOM_MAPS;
            } else {
              const nextId = this.currentLevel.id + 1;
              const nextLevel = LEVELS.find(l => l.id === nextId);
              if (nextLevel) {
                this.currentLevelIsCustom = false;
                this._loadLevel(nextLevel);
                this.state = STATE.PLAYING;
              } else {
                this.state = STATE.LEVEL_SELECT;
              }
            }
          } else if (btn.action === 'back') {
            this.state = this.currentLevelIsCustom ? STATE.CUSTOM_MAPS : STATE.LEVEL_SELECT;
          } else if (btn.action === 'quit') {
            this.state = STATE.MENU;
          }
        }
        break;
      }
    }
  }

  // ---- 关卡加载 ----

  _loadLevel(levelData, isFreeDrive = false) {
    this.currentLevel = levelData;
    this.elapsed = 0;
    this.result = null;

    const p = levelData.player;
    this.car = new Car(p.x, p.y, p.angle);

    this.parkedCars = (levelData.parkedCars || []).map(c => ({
      ...c, origX: c.x, origY: c.y, pushVx: 0, pushVy: 0,
    }));

    // 雪糕筒
    this.cones = (levelData.cones || []).map(c => ({ ...c }));

    this.camera.x = p.x - this.canvas.width / 2;
    this.camera.y = p.y - this.canvas.height / 2;
    this.camera.zoom = isFreeDrive ? 1.0 : 1.3;
    this.camera.clamp(levelData.map.width, levelData.map.height);
  }

  resize(w, h) {
    this.camera.resize(w, h);
    this.renderer.resize(w, h);
  }

  // ---- 更新 ----

  update(dt) {
    // ESC 暂停/继续
    if (this.input._keys['Escape'] && !this._escPressed) {
      this._escPressed = true;
      if (this.state === STATE.PLAYING || this.state === STATE.FREE_DRIVE) {
        this._prevState = this.state;
        this.state = STATE.PAUSED;
      } else if (this.state === STATE.PAUSED) {
        this.state = this._prevState || STATE.PLAYING;
      }
    }
    if (!this.input._keys['Escape']) this._escPressed = false;

    // 编辑器状态
    if (this.state === STATE.EDITOR) return;

    // R 重置
    if ((this.state === STATE.PLAYING || this.state === STATE.FREE_DRIVE) &&
        this.input._keys['KeyR'] && this.currentLevel) {
      this._loadLevel(this.currentLevel, this.state === STATE.FREE_DRIVE);
    }

    if (this.state !== STATE.PLAYING && this.state !== STATE.FREE_DRIVE) return;
    if (!this.car || !this.currentLevel) return;

    this.input.update();
    this.car.update(dt, this.input);

    // 推动车辆
    for (const pc of this.parkedCars) {
      if (pc.pushable) {
        pc.pushVx *= (1 - 3 * dt);
        pc.pushVy *= (1 - 3 * dt);
        if (Math.abs(pc.pushVx) < 0.5) pc.pushVx = 0;
        if (Math.abs(pc.pushVy) < 0.5) pc.pushVy = 0;
        pc.x += pc.pushVx * dt;
        pc.y += pc.pushVy * dt;
      }
    }

    this._checkCollisions();
    this._checkParking();

    this.elapsed += dt;

    if (this.currentLevel.timeLimit > 0 && this.elapsed >= this.currentLevel.timeLimit) {
      this._endGame(false, '时间到！');
    }
    if (this.car.collisions > this.currentLevel.maxCollisions) {
      this._endGame(false, '碰撞次数过多');
    }

    this.camera.follow(this.car.x, this.car.y, dt);
    this.camera.clamp(this.currentLevel.map.width, this.currentLevel.map.height);
    this.collision.updateShake(dt);
  }

  // ---- 碰撞 ----

  _checkCollisions() {
    const car = this.car;
    const obb = car.getOBB();
    const level = this.currentLevel;

    // vs 墙壁
    for (const wall of level.walls) {
      const hit = this.collision.checkOBBvsAABB(obb, wall);
      if (hit) {
        const wallCenter = { x: wall.x + wall.w / 2, y: wall.y + wall.h / 2 };
        this.collision.resolveCarCollision(car, hit, wallCenter);
        obb.splice(0, obb.length, ...car.getOBB());
      }
    }

    // vs 已停车辆
    for (const pc of this.parkedCars) {
      const angle = (pc.angle || 0) % 360;
      const swapped = (angle === 90 || angle === 270);
      // 旋转后交换宽高，但保持中心点不变
      const aabbW = swapped ? pc.h : pc.w;
      const aabbH = swapped ? pc.w : pc.h;
      const cx = pc.x + pc.w / 2;  // 原始中心
      const cy = pc.y + pc.h / 2;
      const pcAABB = {
        x: cx - aabbW / 2,
        y: cy - aabbH / 2,
        w: aabbW,
        h: aabbH,
      };
      const hit = this.collision.checkOBBvsAABB(obb, pcAABB);
      if (hit) {
        const pcCenter = { x: cx, y: cy };
        if (pc.pushable) {
          const pushDir = car.heading;
          const pushForce = Math.abs(car.speed) * 0.3;
          pc.pushVx += Math.cos(pushDir) * pushForce;
          pc.pushVy += Math.sin(pushDir) * pushForce;
          car.speed *= 0.7;
          car.collisions++;
          car.collisionTimer = 0.08;
        } else {
          this.collision.resolveCarCollision(car, hit, pcCenter);
        }
        obb.splice(0, obb.length, ...car.getOBB());
      }
    }

    // vs 雪糕筒
    for (const cone of this.cones) {
      const dx = car.x - cone.x;
      const dy = car.y - cone.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const minDist = cone.radius + 15; // 车半径约15
      if (dist < minDist && Math.abs(car.speed) > 2) {
        car.speed *= 0.5;
        car.collisions++;
        car.collisionTimer = 0.05;
        // 雪糕筒被撞飞
        cone.x += dx * 0.3;
        cone.y += dy * 0.3;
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
    const targetSpots = level.parkingSpots.filter(s => s.target);
    if (targetSpots.length === 0) return;

    const car = this.car;
    const carOBB = car.getOBB();

    // 检查是否停入任意一个目标车位
    for (const spot of targetSpots) {
      const spotCorners = this._getSpotCorners(spot);

      let allInside = true;
      for (const v of carOBB) {
        if (!this.collision.pointInOBB(v, spotCorners)) { allInside = false; break; }
      }
      if (!allInside) continue;

      let angleDiff = Math.abs(car.heading - (spot.angle || 0) * DEG2RAD);
      angleDiff = Math.min(angleDiff, 2 * Math.PI - angleDiff);
      if (angleDiff > 20 * DEG2RAD) continue;

      if (Math.abs(car.speed) > 5) continue;

      this._endGame(true);
      return;
    }
  }

  _getSpotCorners(spot) {
    const cx = spot.x + spot.w / 2;
    const cy = spot.y + spot.h / 2;
    const a = (spot.angle || 0) * DEG2RAD;
    const cos = Math.cos(a), sin = Math.sin(a);
    const hw = spot.w / 2, hh = spot.h / 2;
    return [
      { x: cx - hw * cos + hh * sin, y: cy - hw * sin - hh * cos },
      { x: cx + hw * cos + hh * sin, y: cy + hw * sin - hh * cos },
      { x: cx + hw * cos - hh * sin, y: cy + hw * sin + hh * cos },
      { x: cx - hw * cos - hh * sin, y: cy - hw * sin + hh * cos },
    ];
  }

  _endGame(success, reason = '') {
    if (this.state === STATE.FREE_DRIVE) return;

    const level = this.currentLevel;
    let stars = 0;
    if (success) {
      if (this.elapsed <= level.starThresholds.three) stars = 3;
      else if (this.elapsed <= level.starThresholds.two) stars = 2;
      else stars = 1;

      if (!this.currentLevelIsCustom && level.id >= this.unlockedLevel) {
        this.unlockedLevel = level.id + 1;
        this._saveProgress();
      }
    }

    this.result = {
      success, stars,
      time: this.elapsed,
      collisions: this.car.collisions,
      reason,
    };
    this.state = STATE.RESULT;
  }

  // ---- 渲染 ----

  render() {
    const R = this.renderer;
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

      case STATE.CUSTOM_MAPS:
        R.drawCustomMaps(MapEditor.getAllMaps());
        break;
      case STATE.EDITOR:
        this.editor.render(R.time);
        break;
      case STATE.PAUSED:
        this._renderGame();
        R.drawPause();
        break;
      case STATE.PLAYING:
      case STATE.FREE_DRIVE:
        this._renderGame();
        break;
      case STATE.RESULT:
        this._renderGame();
        R.drawResult(this.result, this.currentLevelIsCustom);
        break;
    }
  }

  _renderGame() {
    const R = this.renderer;
    const ctx = R.ctx;
    const level = this.currentLevel;
    if (!level) return;

    const shake = this.collision.getShakeOffset();

    this.camera.applyTransform(ctx);
    if (shake.x || shake.y) ctx.translate(shake.x, shake.y);

    R.drawGround(level.map.width, level.map.height);
    R.drawParkingSpots(level.parkingSpots);
    for (const spot of level.parkingSpots) {
      if (spot.target) R.drawTargetSpot(spot, R.time);
    }
    R.drawWalls(level.walls);

    // 雪糕筒
    for (const cone of this.cones) {
      ctx.fillStyle = '#e67e22';
      ctx.beginPath();
      ctx.arc(cone.x, cone.y, cone.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d35400';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cone.x, cone.y, cone.radius * 0.5, -0.5, 0.5);
      ctx.stroke();
    }

    for (const pc of this.parkedCars) R.drawParkedCar(pc);
    if (this.car) R.drawPlayerCar(this.car, R.time);

    this.camera.restoreTransform(ctx);

    // HUD
    if (this.car && (this.state === STATE.PLAYING || this.state === STATE.FREE_DRIVE)) {
      R.drawHUD(this.car, { timeLimit: level.timeLimit, elapsed: this.elapsed });
      R.drawMinimap(level.map.width, level.map.height, this.car, level.walls, level.parkingSpots);
      R.drawTouchControls(this.input);

      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(level.name, 10, 50);
    }
  }

  _saveProgress() {
    try { localStorage.setItem('carpark_unlocked', this.unlockedLevel.toString()); } catch (e) {}
  }

  _loadProgress() {
    try {
      const s = localStorage.getItem('carpark_unlocked');
      if (s) this.unlockedLevel = parseInt(s, 10) || 1;
    } catch (e) {}
  }
}
