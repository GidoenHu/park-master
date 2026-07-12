// 统一输入管理器
// 输出：forward / backward / steer / brake / shiftGear
// 操控模式：
//   W/↑ = 前进    S/↓ = 后退    A/← = 左转    D/→ = 右转
//   Shift = 刹车    Space = 切换D/R挡

export class InputManager {
  constructor(canvas) {
    this.canvas = canvas;

    // 归一化输出（Game 层只读这些）
    this.forward = 0;    // 0~1（W 或 ↑）
    this.backward = 0;   // 0~1（S 或 ↓）
    this.brake = 0;       // 0~1（Shift）
    this.steer = 0;       // -1~1（左负右正）
    this.shiftGear = false; // 本帧是否触发换挡（脉冲，Space）

    // 键盘状态
    this._keys = {};
    this._shiftGearPending = false;

    // 触屏检测
    this.isMobile = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

    // 虚拟摇杆状态
    this._joystick = { active: false, startX: 0, startY: 0, x: 0, y: 0 };
    this._throttleActive = false;
    this._brakeActive = false;

    // 移动端触屏状态
    this._forwardActive = false;
    this._backwardActive = false;

    this._setupKeyboard();
    if (this.isMobile) {
      this._setupTouch();
    }
  }

  _setupKeyboard() {
    window.addEventListener('keydown', (e) => {
      this._keys[e.code] = true;
      if (e.code === 'Space') {
        this._shiftGearPending = true;
      }
      // 防止方向键滚动页面
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight'].includes(e.code)) {
        e.preventDefault();
      }
    });

    window.addEventListener('keyup', (e) => {
      this._keys[e.code] = false;
    });
  }

  _setupTouch() {
    const canvas = this.canvas;

    // 虚拟摇杆区域：左半屏
    // 油门/刹车区域：右半屏

    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      for (const touch of e.changedTouches) {
        const x = touch.clientX;
        const y = touch.clientY;
        const w = window.innerWidth;

        if (x < w * 0.4) {
          // 左侧：摇杆
          this._joystick.active = true;
          this._joystick.id = touch.identifier;
          this._joystick.startX = x;
          this._joystick.startY = y;
          this._joystick.x = x;
          this._joystick.y = y;
        } else if (x > w * 0.6) {
          // 右侧：前进/后退
          if (y < window.innerHeight * 0.5) {
            this._forwardActive = true;
          } else {
            this._backwardActive = true;
          }
        } else {
          // 中间区域：换挡
          this._shiftGearPending = true;
        }
      }
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const touch of e.changedTouches) {
        if (touch.identifier === this._joystick.id) {
          this._joystick.x = touch.clientX;
          this._joystick.y = touch.clientY;
        }
      }
    }, { passive: false });

    const endTouch = (e) => {
      for (const touch of e.changedTouches) {
        if (touch.identifier === this._joystick.id) {
          this._joystick.active = false;
          this._joystick.x = this._joystick.startX;
          this._joystick.y = this._joystick.startY;
        }
      }
      // 所有手指抬起时重置
      if (e.touches.length === 0) {
        this._forwardActive = false;
        this._backwardActive = false;
      }
    };

    canvas.addEventListener('touchend', endTouch);
    canvas.addEventListener('touchcancel', endTouch);
  }

  update() {
    const k = this._keys;

    // 前进（W 或 ↑）
    if (k['KeyW'] || k['ArrowUp']) {
      this.forward = 1;
    } else if (this._forwardActive) {
      this.forward = 1;
    } else {
      this.forward = 0;
    }

    // 后退（S 或 ↓）
    if (k['KeyS'] || k['ArrowDown']) {
      this.backward = 1;
    } else if (this._backwardActive) {
      this.backward = 1;
    } else {
      this.backward = 0;
    }

    // 刹车（Shift）
    if (k['ShiftLeft'] || k['ShiftRight']) {
      this.brake = 1;
    } else {
      this.brake = 0;
    }

    // 转向（A/← 左转，D/→ 右转）
    let steerVal = 0;
    if (k['KeyA'] || k['ArrowLeft']) steerVal -= 1;
    if (k['KeyD'] || k['ArrowRight']) steerVal += 1;

    // 摇杆转向
    if (this._joystick.active) {
      const dx = this._joystick.x - this._joystick.startX;
      const deadzone = 15;
      if (Math.abs(dx) > deadzone) {
        steerVal = Math.max(-1, Math.min(1, dx / 60));
      }
    }

    this.steer = steerVal;

    // 换挡（Space，脉冲信号）
    this.shiftGear = this._shiftGearPending;
    this._shiftGearPending = false;
  }
}
