// 车辆运动学模型（自行车模型）
// 前轮转向、后轮驱动

const DEG2RAD = Math.PI / 180;

export const CAR_CONFIG = {
  // 尺寸（像素，1单位约10cm）— 放大以提高可见度
  width: 26,
  length: 50,
  wheelBase: 38,

  // 轮胎尺寸
  tireWidth: 6,
  tireLength: 12,

  // 动力（降低速度，方便精细操控）
  maxForwardSpeed: 80,
  maxReverseSpeed: 35,
  acceleration: 90,
  reverseAccel: 50,
  brakeForce: 200,
  engineBrake: 25,

  // 转向
  maxSteerAngle: 35,   // 度
  steerSpeed: 120,     // 方向盘转速 度/秒
  centerSpeed: 200,    // 松手回正速度

  // 碰撞
  bounceFactor: 0.3,
  collisionStopTime: 0.15,
};

export class Car {
  constructor(x, y, angle = 0) {
    this.x = x;
    this.y = y;
    this.heading = angle * DEG2RAD; // 车身朝向（弧度）
    this.speed = 0;                  // 线速度（带符号）
    this.steerWheel = 0;             // 前轮转角（-1~1，归一化）
    this.steerAngle = 0;             // 实际前轮转角（弧度，用于渲染）
    this.gear = 'D';                 // D 或 R

    // 碰撞状态
    this.collisions = 0;
    this.collisionTimer = 0;

    // 转向灯
    this.turnSignal = 0; // -1=左, 0=无, 1=右
    this.signalTimer = 0;

    // 刹车灯
    this.brakeApplied = false;
  }

  reset(x, y, angle = 0) {
    this.x = x;
    this.y = y;
    this.heading = angle * DEG2RAD;
    this.speed = 0;
    this.steerWheel = 0;
    this.gear = 'D';
    this.collisions = 0;
    this.collisionTimer = 0;
  }

  update(dt, input) {
    // 碰撞停顿期间不更新运动
    if (this.collisionTimer > 0) {
      this.collisionTimer -= dt;
      return;
    }

    const C = CAR_CONFIG;

    // 1. 挡位切换（Shift 键切换 D/R）
    if (input.shiftGear && Math.abs(this.speed) < 5) {
      this.gear = this.gear === 'D' ? 'R' : 'D';
    }

    // 2. 转向输入
    if (input.steer !== 0) {
      this.steerWheel += input.steer * C.steerSpeed / C.maxSteerAngle * dt;
      this.steerWheel = Math.max(-1, Math.min(1, this.steerWheel));
    } else {
      // 松手回正
      if (Math.abs(this.steerWheel) > 0.01) {
        this.steerWheel -= Math.sign(this.steerWheel) * C.centerSpeed / C.maxSteerAngle * dt;
        if (Math.abs(this.steerWheel) < 0.01) this.steerWheel = 0;
      }
    }

    // 存储实际转角（弧度）供渲染使用
    this.steerAngle = this.steerWheel * C.maxSteerAngle * DEG2RAD;

    // 3. 油门/刹车 — 支持两种模式
    // 模式A（默认）：↑油门 ↓刹车 Shift换挡
    // 模式B：W前进 S后退 Shift刹车
    const driveDir = this.gear === 'D' ? 1 : -1;

    this.brakeApplied = false;

    if (input.brake > 0) {
      // 刹车（Shift 键或 ↓键，取决于输入映射）
      this.brakeApplied = true;
      if (Math.abs(this.speed) > 1) {
        this.speed -= C.brakeForce * Math.sign(this.speed) * dt;
      } else {
        this.speed = 0;
      }
    } else if (input.forward > 0) {
      // 前进
      if (this.speed < 0) {
        // 正在后退时按前进 = 刹车
        this.brakeApplied = true;
        this.speed += C.brakeForce * dt;
        if (this.speed > 0) this.speed = 0;
      } else {
        this.speed += C.acceleration * input.forward * dt;
      }
    } else if (input.backward > 0) {
      // 后退
      if (this.speed > 0) {
        // 正在前进时按后退 = 刹车
        this.brakeApplied = true;
        this.speed -= C.brakeForce * dt;
        if (this.speed < 0) this.speed = 0;
      } else {
        this.speed -= C.reverseAccel * input.backward * dt;
      }
    } else {
      // 自然摩擦
      if (Math.abs(this.speed) > 0.5) {
        this.speed -= C.engineBrake * Math.sign(this.speed) * dt;
        if (Math.abs(this.speed) < 0.5) this.speed = 0;
      }
    }

    // 4. 限速
    this.speed = Math.max(-C.maxReverseSpeed, Math.min(C.maxForwardSpeed, this.speed));

    // 5. 转向（运动中才转向，低速时给放大系数）
    if (Math.abs(this.speed) > 0.5) {
      let omega = this.speed * Math.tan(this.steerAngle) / C.wheelBase;

      // 低速放大：让停车时也能感受到转向
      const speedFactor = Math.min(1, Math.abs(this.speed) / 30);
      omega *= (0.3 + 0.7 * speedFactor);

      this.heading += omega * dt;
    }

    // 6. 位移
    this.x += this.speed * Math.cos(this.heading) * dt;
    this.y += this.speed * Math.sin(this.heading) * dt;

    // 7. 转向灯
    this.signalTimer += dt;
    if (this.steerWheel < -0.2) this.turnSignal = -1;
    else if (this.steerWheel > 0.2) this.turnSignal = 1;
    else this.turnSignal = 0;
  }

  // 获取 OBB 4 个顶点
  getOBB() {
    const C = CAR_CONFIG;
    const cos = Math.cos(this.heading);
    const sin = Math.sin(this.heading);
    const hw = C.width / 2;
    const hl = C.length / 2;

    return [
      { x: this.x + hl * cos - hw * sin, y: this.y + hl * sin + hw * cos }, // 左前
      { x: this.x + hl * cos + hw * sin, y: this.y + hl * sin - hw * cos }, // 右前
      { x: this.x - hl * cos + hw * sin, y: this.y - hl * sin - hw * cos }, // 右后
      { x: this.x - hl * cos - hw * sin, y: this.y - hl * sin + hw * cos }, // 左后
    ];
  }

  // 获取车身边界（AABB，用于粗筛）
  getAABB() {
    const verts = this.getOBB();
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    for (const v of verts) {
      if (v.x < minX) minX = v.x;
      if (v.x > maxX) maxX = v.x;
      if (v.y < minY) minY = v.y;
      if (v.y > maxY) maxY = v.y;
    }
    return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
  }
}
