// 地图编辑器（重写版）
// 元素：墙壁、标准车位、障碍车辆、雪糕筒
// 操作：选择模式拖拽移动/调整大小，放置模式点击创建

import { CAR_CONFIG } from './car.js';

const DEG2RAD = Math.PI / 180;
const GRID = 10;

export class MapEditor {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');

    // 地图
    this.mapWidth = 700;
    this.mapHeight = 550;
    this.mapName = '自定义地图';

    // 元素
    this.walls = [];
    this.parkingSpots = [];
    this.parkedCars = [];
    this.cones = [];
    this.playerStart = { x: 100, y: 100, angle: 0 };

    // 工具
    this.tool = 'select'; // select / wall / spot / car / cone
    this.activeElement = null;

    // 拖拽
    this._drag = null; // { type: 'move'|'resize'|'create', element, ... }

    // 视口
    this.viewX = -50;
    this.viewY = -50;
    this.zoom = 1.2;
    this._panning = false;
    this._panStart = { x: 0, y: 0, vx: 0, vy: 0 };

    // 鼠标
    this.mouse = { x: 0, y: 0, wx: 0, wy: 0, down: false, button: 0 };

    // UI 尺寸
    this.toolbarH = 50;

    // 回调
    this.onTest = null;
    this.onBack = null;

    // 工具栏按钮缓存
    this._tbBtns = {};

    this._setupInput();
  }

  // ---- 输入 ----

  _setupInput() {
    const c = this.canvas;

    c.addEventListener('mousedown', (e) => {
      e.preventDefault();
      this.mouse.down = true;
      this.mouse.button = e.button;

      const { sx, sy } = this._evtPos(e);
      this.mouse.x = sx;
      this.mouse.y = sy;

      // 右键平移
      if (e.button === 2) {
        this._panning = true;
        this._panStart = { x: sx, y: sy, vx: this.viewX, vy: this.viewY };
        return;
      }

      // 工具栏区域
      if (sy < this.toolbarH) {
        this._onToolbarClick(sx, sy);
        return;
      }

      // 属性面板区域
      const panelX = this._panelX();
      if (sx >= panelX) {
        this._onPanelClick(sx, sy);
        return;
      }

      // 画布区域
      const w = this._screenToWorld(sx, sy);

      if (this.tool === 'select') {
        // 选中元素
        const hit = this._hitTest(w.x, w.y);
        this.activeElement = hit;
        if (hit) {
          this._drag = {
            type: 'move',
            element: hit,
            ox: w.x - hit.x,
            oy: w.y - hit.y,
          };
        }
      } else {
        // 放置新元素
        const el = this._createElement(this._snap(w.x), this._snap(w.y));
        if (el) {
          this.activeElement = el;
          this._drag = {
            type: 'create',
            element: el,
            sx: this._snap(w.x),
            sy: this._snap(w.y),
          };
        }
      }
    });

    c.addEventListener('mousemove', (e) => {
      const { sx, sy } = this._evtPos(e);
      const w = this._screenToWorld(sx, sy);
      this.mouse.x = sx;
      this.mouse.y = sy;
      this.mouse.wx = w.x;
      this.mouse.wy = w.y;

      if (!this.mouse.down) return;

      // 平移视口
      if (this._panning) {
        this.viewX = this._panStart.vx - (sx - this._panStart.x) / this.zoom;
        this.viewY = this._panStart.vy - (sy - this._panStart.y) / this.zoom;
        return;
      }

      if (!this._drag) return;

      const el = this._drag.element;

      if (this._drag.type === 'move') {
        el.x = this._snap(w.x - this._drag.ox);
        el.y = this._snap(w.y - this._drag.oy);
      } else if (this._drag.type === 'create') {
        // 拖拽创建：根据拖拽距离设置尺寸
        const ex = this._snap(w.x);
        const ey = this._snap(w.y);
        const dx = ex - this._drag.sx;
        const dy = ey - this._drag.sy;

        if (Math.abs(dx) > GRID || Math.abs(dy) > GRID) {
          if (el.type === 'cone') {
            el.radius = Math.max(5, Math.round(Math.sqrt(dx * dx + dy * dy) / GRID) * GRID);
          } else {
            // 从起点到当前点的矩形
            el.x = Math.min(this._drag.sx, ex);
            el.y = Math.min(this._drag.sy, ey);
            el.w = Math.max(GRID * 2, Math.abs(dx));
            el.h = Math.max(GRID * 2, Math.abs(dy));
          }
        }
      }
    });

    c.addEventListener('mouseup', (e) => {
      this.mouse.down = false;
      this._panning = false;

      // 如果是 create 拖拽且没移动过，保持默认尺寸
      if (this._drag && this._drag.type === 'create') {
        // 元素已创建，默认尺寸OK
      }

      this._drag = null;
    });

    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 0.9 : 1.1;
      this.zoom = Math.max(0.3, Math.min(3, this.zoom * factor));
    });

    c.addEventListener('contextmenu', (e) => e.preventDefault());

    // 键盘
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Delete' || e.code === 'Backspace') {
        if (this.activeElement) {
          this._deleteElement(this.activeElement);
          this.activeElement = null;
        }
      }
      // 数字键切换工具
      if (e.code === 'Digit1') this.tool = 'select';
      if (e.code === 'Digit2') this.tool = 'wall';
      if (e.code === 'Digit3') this.tool = 'spot';
      if (e.code === 'Digit4') this.tool = 'car';
      if (e.code === 'Digit5') this.tool = 'cone';
    });
  }

  _evtPos(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      sx: e.clientX - rect.left,
      sy: e.clientY - rect.top,
    };
  }

  _screenToWorld(sx, sy) {
    return {
      x: sx / this.zoom + this.viewX,
      y: (sy - this.toolbarH) / this.zoom + this.viewY,
    };
  }

  _snap(v) { return Math.round(v / GRID) * GRID; }

  _panelX() {
    const dpr = window.devicePixelRatio || 1;
    return this.canvas.width / dpr - 220;
  }

  // ---- 工具栏 ----

  _onToolbarClick(sx, sy) {
    const tools = ['select', 'wall', 'spot', 'car', 'cone'];
    const btnW = 65;
    const gap = 5;
    const startX = 8;

    for (let i = 0; i < tools.length; i++) {
      const bx = startX + i * (btnW + gap);
      if (sx >= bx && sx <= bx + btnW) {
        this.tool = tools[i];
        return;
      }
    }

    // 功能按钮区（宽度与 _drawToolbar 一致）
    let fx = startX + tools.length * (btnW + gap) + 15;
    const fns = [
      { label: '▶ 测试', w: 60, action: () => this.onTest && this.onTest(this.exportLevel()) },
      { label: '💾 保存', w: 66, action: () => {
        if (!this._mapId) {
          const name = prompt('地图名称：', this.mapName);
          if (!name) return;
          this.mapName = name;
        }
        this.save();
        alert(`「${this.mapName}」已保存！`);
      }},
      { label: '📄 新建', w: 60, action: () => {
        if (this.walls.length + this.parkingSpots.length + this.parkedCars.length + this.cones.length > 0) {
          if (!confirm('当前地图未保存，确定新建？')) return;
        }
        this.newMap();
      }},
      { label: '清空', w: 46, action: () => { if (confirm('清空所有元素？')) { this.walls=[]; this.parkingSpots=[]; this.parkedCars=[]; this.cones=[]; this.activeElement=null; } } },
      { label: '📤 导出', w: 66, action: () => {
        const data = JSON.stringify(this.exportLevel(), null, 2);
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${this.mapName || 'map'}.json`;
        a.click();
        URL.revokeObjectURL(url);
        alert('地图已导出！');
      }},
      { label: '📥 导入', w: 66, action: () => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.onchange = (e) => {
          const file = e.target.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = (ev) => {
            try {
              const data = JSON.parse(ev.target.result);
              this.loadMap(data);
              this.mapName = data.name || '导入地图';
              alert('地图导入成功！');
            } catch (err) {
              alert('导入失败：文件格式错误');
            }
          };
          reader.readAsText(file);
        };
        input.click();
      }},
      { label: '← 返回', w: 56, action: () => { this.save(); this.onBack && this.onBack(); } },
    ];
    for (const f of fns) {
      if (sx >= fx && sx <= fx + f.w) { f.action(); return; }
      fx += f.w + gap;
    }
  }

  // ---- 属性面板 ----

  _onPanelClick(sx, sy) {
    if (!this.activeElement) return;

    const px = this._panelX();
    const rx = sx - px;  // 相对于面板的坐标
    const ry = sy - this.toolbarH;

    const el = this.activeElement;

    // 旋转按钮行
    if (ry >= 150 && ry <= 174) {
      if (rx >= 10 && rx <= 55) { this._rotateElement(el, -45); return; }
      if (rx >= 65 && rx <= 110) { this._rotateElement(el, 45); return; }
      if (rx >= 120 && rx <= 165) { this._rotateElement(el, 90); return; }
    }

    // 可推动/目标位切换
    if (ry >= 195 && ry <= 215) {
      if (el.type === 'car') { el.pushable = !el.pushable; return; }
      if (el.type === 'spot') { el.target = !el.target; return; }
    }

    // 删除按钮
    if (ry >= 240 && ry <= 266) {
      this._deleteElement(el);
      this.activeElement = null;
      return;
    }
  }

  // ---- 元素操作 ----

  _createElement(x, y) {
    const id = Date.now() + Math.random();
    switch (this.tool) {
      case 'wall': {
        const el = { type: 'wall', x, y, w: 60, h: 10, id };
        this.walls.push(el);
        return el;
      }
      case 'spot': {
        const el = { type: 'spot', x, y, w: 65, h: 36, angle: 0, target: true, id };
        this.parkingSpots.push(el);
        return el;
      }
      case 'car': {
        const el = { type: 'car', x, y, w: 50, h: 26, angle: 0, color: this._randomColor(), pushable: false, id };
        this.parkedCars.push(el);
        return el;
      }
      case 'cone': {
        const el = { type: 'cone', x, y, radius: 8, id };
        this.cones.push(el);
        return el;
      }
    }
    return null;
  }

  _deleteElement(el) {
    const arr = this._getArray(el.type);
    const idx = arr.indexOf(el);
    if (idx >= 0) arr.splice(idx, 1);
  }

  _getArray(type) {
    if (type === 'wall') return this.walls;
    if (type === 'spot') return this.parkingSpots;
    if (type === 'car') return this.parkedCars;
    if (type === 'cone') return this.cones;
    return [];
  }

  _rotateElement(el, deg) {
    if (el.angle !== undefined) {
      el.angle = (el.angle + deg + 360) % 360;
    }
  }

  _hitTest(wx, wy) {
    // 优先级：锥桶 > 车位 > 车 > 墙（小的优先）
    for (const c of this.cones) {
      const dx = wx - c.x, dy = wy - c.y;
      if (dx * dx + dy * dy <= (c.radius + 5) * (c.radius + 5)) return c;
    }
    for (const s of this.parkingSpots) {
      if (this._ptInRotatedRect(wx, wy, s)) return s;
    }
    for (const c of this.parkedCars) {
      if (this._ptInRotatedRect(wx, wy, c)) return c;
    }
    for (const w of this.walls) {
      if (wx >= w.x && wx <= w.x + w.w && wy >= w.y && wy <= w.y + w.h) return w;
    }
    return null;
  }

  _ptInRotatedRect(px, py, el) {
    const cx = el.x + el.w / 2;
    const cy = el.y + el.h / 2;
    const a = -(el.angle || 0) * DEG2RAD;
    const cos = Math.cos(a), sin = Math.sin(a);
    const dx = px - cx, dy = py - cy;
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    return Math.abs(lx) <= el.w / 2 && Math.abs(ly) <= el.h / 2;
  }

  _randomColor() {
    const c = ['#e74c3c', '#3498db', '#2ecc71', '#f39c12', '#9b59b6', '#e67e22', '#1abc9c', '#95a5a6'];
    return c[Math.floor(Math.random() * c.length)];
  }

  // ---- 导出 ----

  exportLevel() {
    return {
      id: 99,
      name: this.mapName,
      description: '自定义地图',
      hint: '',
      map: { width: this.mapWidth, height: this.mapHeight },
      walls: this.walls.map(w => ({ x: w.x, y: w.y, w: w.w, h: w.h })),
      parkedCars: this.parkedCars.map(c => ({
        x: c.x, y: c.y, w: c.w, h: c.h, angle: c.angle,
        color: c.color, pushable: c.pushable,
      })),
      parkingSpots: this.parkingSpots.map(s => ({
        x: s.x, y: s.y, w: s.w, h: s.h, angle: s.angle, target: s.target,
      })),
      cones: this.cones.map(c => ({ x: c.x, y: c.y, radius: c.radius })),
      player: { ...this.playerStart },
      timeLimit: 0,
      starThresholds: { three: 0, two: 0 },
      maxCollisions: 999,
      features: this.parkedCars.some(c => c.pushable) ? ['pushable-cars'] : [],
    };
  }

  // ---- 保存/加载（多地图支持）----

  // 获取所有自定义地图列表
  static getAllMaps() {
    try {
      const raw = localStorage.getItem('carpark_custom_maps');
      return raw ? JSON.parse(raw) : [];
    } catch (e) { return []; }
  }

  // 保存当前地图
  save() {
    const mapData = {
      id: this._mapId || Date.now(),
      name: this.mapName,
      mapWidth: this.mapWidth,
      mapHeight: this.mapHeight,
      walls: this.walls,
      parkingSpots: this.parkingSpots,
      parkedCars: this.parkedCars,
      cones: this.cones,
      playerStart: this.playerStart,
      savedAt: new Date().toISOString(),
    };

    const maps = MapEditor.getAllMaps();
    const existIdx = maps.findIndex(m => m.id === mapData.id);
    if (existIdx >= 0) {
      maps[existIdx] = mapData;
    } else {
      maps.push(mapData);
    }
    this._mapId = mapData.id;

    try { localStorage.setItem('carpark_custom_maps', JSON.stringify(maps)); } catch (e) {}
  }

  // 加载指定地图
  loadMap(mapData) {
    this._mapId = mapData.id;
    this.mapName = mapData.name || '自定义地图';
    this.mapWidth = mapData.mapWidth || 700;
    this.mapHeight = mapData.mapHeight || 550;
    this.walls = mapData.walls || [];
    this.parkingSpots = mapData.parkingSpots || [];
    this.parkedCars = mapData.parkedCars || [];
    this.cones = mapData.cones || [];
    this.playerStart = mapData.playerStart || { x: 100, y: 100, angle: 0 };
  }

  // 新建空白地图
  newMap() {
    this._mapId = null;
    this.mapName = '新地图';
    this.mapWidth = 700;
    this.mapHeight = 550;
    this.walls = [];
    this.parkingSpots = [];
    this.parkedCars = [];
    this.cones = [];
    this.playerStart = { x: 100, y: 100, angle: 0 };
    this.activeElement = null;
  }

  // 删除地图
  static deleteMap(mapId) {
    const maps = MapEditor.getAllMaps().filter(m => m.id !== mapId);
    try { localStorage.setItem('carpark_custom_maps', JSON.stringify(maps)); } catch (e) {}
  }

  // ---- 渲染 ----

  render(time) {
    const ctx = this.ctx;
    const dpr = window.devicePixelRatio || 1;
    const cw = this.canvas.width / dpr;
    const ch = this.canvas.height / dpr;

    // 注意：主循环已应用 dpr scale，这里不需要再应用

    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, cw, ch);

    // 画布区域（工具栏以下）
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, this.toolbarH, cw, ch - this.toolbarH);
    ctx.clip();

    // 视口变换
    ctx.save();
    ctx.translate(0, this.toolbarH);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.viewX, -this.viewY);

    // 地面
    ctx.fillStyle = '#2c3e50';
    ctx.fillRect(0, 0, this.mapWidth, this.mapHeight);

    // 网格
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1 / this.zoom;
    for (let x = 0; x <= this.mapWidth; x += GRID) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, this.mapHeight); ctx.stroke();
    }
    for (let y = 0; y <= this.mapHeight; y += GRID) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(this.mapWidth, y); ctx.stroke();
    }

    // 墙壁
    for (const w of this.walls) {
      ctx.fillStyle = '#546e7a';
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = 'rgba(255,255,255,0.1)';
      ctx.lineWidth = 1 / this.zoom;
      ctx.strokeRect(w.x, w.y, w.w, w.h);
      this._drawSelection(ctx, w);
    }

    // 车位
    for (const s of this.parkingSpots) {
      ctx.save();
      ctx.translate(s.x + s.w / 2, s.y + s.h / 2);
      ctx.rotate((s.angle || 0) * DEG2RAD);
      ctx.fillStyle = 'rgba(46, 204, 113, 0.15)';
      ctx.fillRect(-s.w / 2, -s.h / 2, s.w, s.h);
      ctx.strokeStyle = '#2ecc71';
      ctx.lineWidth = 2 / this.zoom;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(-s.w / 2, -s.h / 2, s.w, s.h);
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(46, 204, 113, 0.5)';
      ctx.font = `bold ${12 / this.zoom}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(s.target ? 'P✓' : 'P', 0, 0);
      ctx.restore();
      this._drawSelection(ctx, s);
    }

    // 障碍车
    for (const c of this.parkedCars) {
      ctx.save();
      ctx.translate(c.x + c.w / 2, c.y + c.h / 2);
      ctx.rotate((c.angle || 0) * DEG2RAD);
      ctx.fillStyle = c.color || '#7f8c8d';
      ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(-c.w / 2 + 4, -c.h / 2 + 3, c.w - 8, c.h - 6);
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.lineWidth = 1 / this.zoom;
      ctx.strokeRect(-c.w / 2, -c.h / 2, c.w, c.h);
      if (c.pushable) {
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.font = `bold ${9 / this.zoom}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('可推', 0, 0);
      }
      ctx.restore();
      this._drawSelection(ctx, c);
    }

    // 雪糕筒
    for (const c of this.cones) {
      ctx.fillStyle = '#e67e22';
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d35400';
      ctx.lineWidth = 1.5 / this.zoom;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2 / this.zoom;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.radius * 0.5, -0.5, 0.5);
      ctx.stroke();
      if (this.activeElement === c) {
        ctx.strokeStyle = '#f1c40f';
        ctx.lineWidth = 2 / this.zoom;
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.radius + 4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 玩家起点
    ctx.save();
    ctx.translate(this.playerStart.x, this.playerStart.y);
    ctx.rotate(this.playerStart.angle * DEG2RAD);
    ctx.fillStyle = 'rgba(52, 152, 219, 0.3)';
    ctx.fillRect(-25, -13, 50, 26);
    ctx.strokeStyle = '#3498db';
    ctx.lineWidth = 1.5 / this.zoom;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(-25, -13, 50, 26);
    ctx.setLineDash([]);
    ctx.fillStyle = '#3498db';
    ctx.font = `bold ${10 / this.zoom}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('起点', 0, 0);
    ctx.restore();

    ctx.restore(); // 视口
    ctx.restore(); // clip

    // ---- UI 层 ----

    this._drawToolbar(ctx, cw);
    this._drawPanel(ctx, cw, ch);

    // 坐标提示
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`(${Math.round(this.mouse.wx)}, ${Math.round(this.mouse.wy)})  缩放:${this.zoom.toFixed(1)}x`, 10, ch - 5);
  }

  _drawSelection(ctx, el) {
    if (this.activeElement !== el) return;
    ctx.strokeStyle = '#f1c40f';
    ctx.lineWidth = 2 / this.zoom;
    if (el.type === 'cone') {
      ctx.beginPath();
      ctx.arc(el.x, el.y, el.radius + 4, 0, Math.PI * 2);
      ctx.stroke();
    } else if (el.angle) {
      ctx.save();
      ctx.translate(el.x + el.w / 2, el.y + el.h / 2);
      ctx.rotate(el.angle * DEG2RAD);
      ctx.strokeRect(-el.w / 2 - 2, -el.h / 2 - 2, el.w + 4, el.h + 4);
      ctx.restore();
    } else {
      ctx.strokeRect(el.x - 2, el.y - 2, el.w + 4, el.h + 4);
    }
  }

  _drawToolbar(ctx, cw) {
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(0, 0, cw, this.toolbarH);

    const tools = [
      { id: 'select', label: '选择 [1]' },
      { id: 'wall', label: '墙壁 [2]' },
      { id: 'spot', label: '车位 [3]' },
      { id: 'car', label: '障碍车 [4]' },
      { id: 'cone', label: '雪糕筒 [5]' },
    ];

    const btnW = 65;
    const gap = 5;
    let x = 8;

    ctx.font = 'bold 12px sans-serif';
    ctx.textBaseline = 'middle';

    for (const t of tools) {
      const active = this.tool === t.id;
      ctx.fillStyle = active ? 'rgba(52,152,219,0.4)' : 'rgba(255,255,255,0.08)';
      ctx.strokeStyle = active ? '#3498db' : '#444';
      ctx.lineWidth = 1.5;
      this._rr(ctx, x, 8, btnW, 34, 6);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = active ? '#ecf0f1' : '#999';
      ctx.textAlign = 'center';
      ctx.fillText(t.label, x + btnW / 2, 25);
      x += btnW + gap;
    }

    // 功能按钮（宽度与 _onToolbarClick 一致）
    x += 15;
    const fns = [
      { label: '▶ 测试', w: 60, color: '#2ecc71', bg: 'rgba(46,204,113,0.25)' },
      { label: '💾 保存', w: 66, color: '#3498db', bg: 'rgba(52,152,219,0.25)' },
      { label: '📄 新建', w: 60, color: '#9b59b6', bg: 'rgba(155,89,182,0.2)' },
      { label: '清空', w: 46, color: '#e74c3c', bg: 'rgba(231,76,60,0.2)' },
      { label: '📤 导出', w: 66, color: '#f39c12', bg: 'rgba(243,156,18,0.2)' },
      { label: '📥 导入', w: 66, color: '#1abc9c', bg: 'rgba(26,188,156,0.2)' },
      { label: '← 返回', w: 56, color: '#aaa', bg: 'rgba(255,255,255,0.08)' },
    ];
    for (const f of fns) {
      ctx.fillStyle = f.bg;
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 1.5;
      this._rr(ctx, x, 8, f.w, 34, 6);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = f.color;
      ctx.textAlign = 'center';
      ctx.fillText(f.label, x + f.w / 2, 25);
      x += f.w + gap;
    }
  }

  _drawPanel(ctx, cw, ch) {
    const pw = 220;
    const px = cw - pw;

    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(px, this.toolbarH, pw, ch - this.toolbarH);

    ctx.fillStyle = '#ecf0f1';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('属性面板', px + 10, this.toolbarH + 10);

    ctx.fillStyle = '#7f8c8d';
    ctx.font = '12px sans-serif';
    ctx.fillText(`地图: ${this.mapWidth}×${this.mapHeight}`, px + 10, this.toolbarH + 35);
    ctx.fillText(`墙${this.walls.length} 车位${this.parkingSpots.length} 车${this.parkedCars.length} 锥${this.cones.length}`, px + 10, this.toolbarH + 55);

    if (!this.activeElement) {
      ctx.fillStyle = '#566573';
      ctx.fillText('选择元素查看属性', px + 10, this.toolbarH + 85);
      ctx.fillText('右键拖拽平移视口', px + 10, this.toolbarH + 105);
      ctx.fillText('滚轮缩放', px + 10, this.toolbarH + 125);
      return;
    }

    const el = this.activeElement;
    const ty = { wall: '墙壁', spot: '停车位', car: '障碍车', cone: '雪糕筒' };
    ctx.fillStyle = '#f1c40f';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(`选中: ${ty[el.type]}`, px + 10, this.toolbarH + 85);

    ctx.fillStyle = '#bdc3c7';
    ctx.font = '12px sans-serif';
    if (el.type === 'cone') {
      ctx.fillText(`半径: ${el.radius}`, px + 10, this.toolbarH + 110);
    } else {
      ctx.fillText(`尺寸: ${el.w} × ${el.h}`, px + 10, this.toolbarH + 110);
    }

    // 旋转按钮
    if (el.angle !== undefined) {
      ctx.fillText(`角度: ${el.angle}°`, px + 10, this.toolbarH + 130);
      const btnY = this.toolbarH + 150;
      const btns = [
        { label: '-45°', bx: px + 10 },
        { label: '+45°', bx: px + 65 },
        { label: '+90°', bx: px + 120 },
      ];
      for (const b of btns) {
        ctx.fillStyle = 'rgba(52,152,219,0.2)';
        ctx.strokeStyle = '#3498db';
        ctx.lineWidth = 1;
        this._rr(ctx, b.bx, btnY, 45, 24, 4);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ecf0f1';
        ctx.textAlign = 'center';
        ctx.fillText(b.label, b.bx + 22, btnY + 12);
        ctx.textAlign = 'left';
      }
    }

    // 可推动/目标位切换
    if (el.type === 'car') {
      const sy = this.toolbarH + 195;
      ctx.fillStyle = el.pushable ? '#2ecc71' : '#7f8c8d';
      ctx.fillText(`可推动: ${el.pushable ? '✓ 是' : '✗ 否'}`, px + 10, sy);
    }
    if (el.type === 'spot') {
      const sy = this.toolbarH + 195;
      ctx.fillStyle = el.target ? '#2ecc71' : '#7f8c8d';
      ctx.fillText(`目标位: ${el.target ? '✓ 是' : '✗ 否'}`, px + 10, sy);
    }

    // 删除
    const dy = this.toolbarH + 240;
    ctx.fillStyle = 'rgba(231,76,60,0.2)';
    ctx.strokeStyle = '#e74c3c';
    ctx.lineWidth = 1;
    this._rr(ctx, px + 10, dy, 80, 26, 4);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e74c3c';
    ctx.textAlign = 'center';
    ctx.fillText('删除 [Del]', px + 50, dy + 13);
    ctx.textAlign = 'left';
  }

  _rr(ctx, x, y, w, h, r) {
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
}
