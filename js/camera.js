// 摄像机：跟随玩家 + 缩放

export class Camera {
  constructor(canvasWidth, canvasHeight) {
    this.x = 0;
    this.y = 0;
    this.zoom = 1;
    this.canvasWidth = canvasWidth;
    this.canvasHeight = canvasHeight;

    // 平滑跟随
    this._lerpSpeed = 4;
  }

  resize(w, h) {
    this.canvasWidth = w;
    this.canvasHeight = h;
  }

  // 跟随目标（平滑插值）
  follow(targetX, targetY, dt) {
    const tx = targetX - this.canvasWidth / (2 * this.zoom);
    const ty = targetY - this.canvasHeight / (2 * this.zoom);

    const t = 1 - Math.exp(-this._lerpSpeed * dt);
    this.x += (tx - this.x) * t;
    this.y += (ty - this.y) * t;
  }

  // 限制摄像机不超出地图边界
  clamp(mapWidth, mapHeight) {
    const vw = this.canvasWidth / this.zoom;
    const vh = this.canvasHeight / this.zoom;

    this.x = Math.max(0, Math.min(mapWidth - vw, this.x));
    this.y = Math.max(0, Math.min(mapHeight - vh, this.y));

    // 如果地图比视口小，居中
    if (mapWidth < vw) this.x = (mapWidth - vw) / 2;
    if (mapHeight < vh) this.y = (mapHeight - vh) / 2;
  }

  // 应用摄像机变换到 Canvas context
  applyTransform(ctx) {
    ctx.save();
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.x, -this.y);
  }

  // 恢复变换
  restoreTransform(ctx) {
    ctx.restore();
  }

  // 屏幕坐标转世界坐标
  screenToWorld(sx, sy) {
    return {
      x: sx / this.zoom + this.x,
      y: sy / this.zoom + this.y,
    };
  }
}
