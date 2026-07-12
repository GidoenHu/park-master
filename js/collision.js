// 碰撞检测系统
// OBB vs AABB / OBB vs OBB，使用分离轴定理（SAT）

export class CollisionDetector {
  constructor() {
    this.shakeAmount = 0;
    this.shakeTimer = 0;
  }

  // 向量点积
  _dot(a, b) {
    return a.x * b.x + a.y * b.y;
  }

  // 向量长度
  _len(v) {
    return Math.sqrt(v.x * v.x + v.y * v.y);
  }

  // 向量归一化
  _normalize(v) {
    const l = this._len(v);
    if (l === 0) return { x: 0, y: 0 };
    return { x: v.x / l, y: v.y / l };
  }

  // 边的法线（垂直向量）
  _edgeNormal(p1, p2) {
    const edge = { x: p2.x - p1.x, y: p2.y - p1.y };
    return this._normalize({ x: -edge.y, y: edge.x });
  }

  // 将多边形投影到轴上，返回 [min, max]
  _projectPolygon(verts, axis) {
    let min = Infinity, max = -Infinity;
    for (const v of verts) {
      const proj = this._dot(v, axis);
      if (proj < min) min = proj;
      if (proj > max) max = proj;
    }
    return { min, max };
  }

  // 将 AABB 投影到轴上
  _projectAABB(aabb, axis) {
    const corners = [
      { x: aabb.x, y: aabb.y },
      { x: aabb.x + aabb.w, y: aabb.y },
      { x: aabb.x + aabb.w, y: aabb.y + aabb.h },
      { x: aabb.x, y: aabb.y + aabb.h },
    ];
    return this._projectPolygon(corners, axis);
  }

  // 检测重叠量，返回 null 表示无重叠
  _getOverlap(proj1, proj2) {
    if (proj1.max < proj2.min || proj2.max < proj1.min) return null;
    return Math.min(proj1.max - proj2.min, proj2.max - proj1.min);
  }

  // OBB vs AABB 碰撞检测
  // 返回 null（无碰撞）或 { mtv: {x,y}, overlap }
  checkOBBvsAABB(obbVerts, aabb) {
    const axes = [
      this._edgeNormal(obbVerts[0], obbVerts[1]),
      this._edgeNormal(obbVerts[1], obbVerts[2]),
      { x: 1, y: 0 },
      { x: 0, y: 1 },
    ];

    let minOverlap = Infinity;
    let mtvAxis = null;

    for (const axis of axes) {
      const projOBB = this._projectPolygon(obbVerts, axis);
      const projAABB = this._projectAABB(aabb, axis);
      const overlap = this._getOverlap(projOBB, projAABB);

      if (overlap === null) return null; // 存在分离轴

      if (overlap < minOverlap) {
        minOverlap = overlap;
        mtvAxis = axis;
      }
    }

    return { mtv: mtvAxis, overlap: minOverlap };
  }

  // OBB vs OBB 碰撞检测
  checkOBBvsOBB(obb1, obb2) {
    const axes = [
      this._edgeNormal(obb1[0], obb1[1]),
      this._edgeNormal(obb1[1], obb1[2]),
      this._edgeNormal(obb2[0], obb2[1]),
      this._edgeNormal(obb2[1], obb2[2]),
    ];

    let minOverlap = Infinity;
    let mtvAxis = null;

    for (const axis of axes) {
      const proj1 = this._projectPolygon(obb1, axis);
      const proj2 = this._projectPolygon(obb2, axis);
      const overlap = this._getOverlap(proj1, proj2);

      if (overlap === null) return null;

      if (overlap < minOverlap) {
        minOverlap = overlap;
        mtvAxis = axis;
      }
    }

    return { mtv: mtvAxis, overlap: minOverlap };
  }

  // 点是否在 AABB 内
  pointInAABB(point, aabb) {
    return point.x >= aabb.x && point.x <= aabb.x + aabb.w &&
           point.y >= aabb.y && point.y <= aabb.y + aabb.h;
  }

  // 点是否在 OBB 内（用投影法）
  pointInOBB(point, obbVerts) {
    for (let i = 0; i < 4; i++) {
      const axis = this._edgeNormal(obbVerts[i], obbVerts[(i + 1) % 4]);
      const projPoint = this._dot(point, axis);
      const projOBB = this._projectPolygon(obbVerts, axis);
      if (projPoint < projOBB.min || projPoint > projOBB.max) return false;
    }
    return true;
  }

  // 处理碰撞响应
  resolveCarCollision(car, collision) {
    const { mtv, overlap } = collision;

    // 确保 MTV 方向正确（推开车辆）
    const carCenter = { x: car.x, y: car.y };
    const toCenter = this._dot(carCenter, mtv);
    const sign = toCenter > 0 ? 1 : -1;

    // 位置修正
    car.x += mtv.x * overlap * sign * 1.01;
    car.y += mtv.y * overlap * sign * 1.01;

    // 速度处理
    const velDot = this._dot(
      { x: car.speed * Math.cos(car.heading), y: car.speed * Math.sin(car.heading) },
      { x: mtv.x * sign, y: mtv.y * sign }
    );

    if (velDot < 0) { // 正在朝碰撞方向移动
      car.speed *= -0.2;
      if (Math.abs(car.speed) < 2) car.speed = 0;
    }

    // 记录碰撞
    car.collisions++;
    car.collisionTimer = 0.12;

    // 触发屏幕震动
    this.shakeAmount = 4;
    this.shakeTimer = 0.15;
  }

  // 更新震动效果
  updateShake(dt) {
    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
      if (this.shakeTimer <= 0) {
        this.shakeAmount = 0;
      }
    }
  }

  // 获取当前震动偏移
  getShakeOffset() {
    if (this.shakeAmount <= 0) return { x: 0, y: 0 };
    return {
      x: (Math.random() - 0.5) * this.shakeAmount * 2,
      y: (Math.random() - 0.5) * this.shakeAmount * 2,
    };
  }
}
