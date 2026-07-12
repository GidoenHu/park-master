// 车辆运动学模型（自行车模型）
// 前轮转向、后轮驱动

const DEG2RAD = Math.PI / 180;

export const CAR_CONFIG = {
  // 尺寸（像素，1单位约10cm）
  width: 18,
  length: 38,
  wheelBase: 28,

  // 动力
  maxForwardSpeed: 150,
  maxReverseSpeed: 50,
  acceleration: 180,
  reverseAccel: 90,
  brakeForce: 350,
  engineBrake: 40,

  // 转向
  maxSteerAngle: 35,   // 度
  steerSpeed: 150,     // 方向盘转速 度/秒
  centerSpeed: 250,    // 松手回正速度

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
    this.gear = 'D';                 // D 或 R

    // 碰撞状态
    this.collisions = 0;
    this.collisionTimer = 0;

    // 转向灯
    this.turnSignal = 0; // -1=左, 0=无, 1=右
    this.signalTimer = 0;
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

    // 1. 挡位切换
    if (input.shiftGear && Math.abs(this.speed) < 5) {
      this.gear = this.gear === 'D' ? 'R' : 'D';
    }

    // 2. 转向输入
    if (input.steer !== 0) {
      // 按下转向
      this.steerWheel += input.steer * C.steerSpeed / C.maxSteerAngle * dt;
      this.steerWheel = Math.max(-1, Math.min(1, this.steerWheel));
    } else {
      // 松手回正
      if (Math.abs(this.steerWheel) > 0.01) {
        this.steerWheel -= Math.sign(this.steerWheel) * C.centerSpeed / C.maxSteerAngle * dt;
        if (Math.abs(this.steerWheel) < 0.01) this.steerWheel = 0;
      }
    }

    // 3. 油门/刹车
    const driveDir = this.gear === 'D' ? 1 : -1;

    if (input.throttle > 0) {
      const accel = this.gear === 'D' ? C.acceleration : C.reverseAccel;
      this.speed += accel * driveDir * input.throttle * dt;
    }

    if (input.brake > 0) {
      if (Math.abs(this.speed) > 1) {
        this.speed -= C.brakeForce * Math.sign(this.speed) * dt;
      } else {
        this.speed = 0;
      }
    }

    // 4. 自然摩擦
    if (input.throttle === 0 && input.brake === 0 && Math.abs(this.speed) > 0.5) {
      this.speed -= C.engineBrake * Math.sign(this.speed) * dt;
      if (Math.abs(this.speed) < 0.5) this.speed = 0;
    }

    // 5. 限速
    const maxSpeed = this.gear === 'D' ? C.maxForwardSpeed : C.maxReverseSpeed;
    this.speed = Math.max(-maxSpeed, Math.min(maxSpeed, this.speed));

    // 6. 转向（运动中才转向，低速时给放大系数）
    if (Math.abs(this.speed) > 0.5) {
      const steerAngle = this.steerWheel * C.maxSteerAngle * DEG2RAD;
      let omega = this.speed * Math.tan(steerAngle) / C.wheelBase;

      // 低速放大：让停车时也能感受到转向
      const speedFactor = Math.min(1, Math.abs(this.speed) / 30);
      omega *= (0.3 + 0.7 * speedFactor);

      this.heading += omega * dt;
    }

    // 7. 位移
    this.x += this.speed * Math.cos(this.heading) * dt;
    this.y += this.speed * Math.sin(this.heading) * dt;

    // 8. 转向灯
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
