# 技术踩坑笔记

> 从开发过程中提取的典型问题与解决方案，适用于 Canvas 2D 游戏开发。

---

## 1. Canvas 坐标系与 DPR 缩放

### 问题

高分屏（DPR > 1）下，Canvas 渲染会出现以下症状：
- 画面模糊（未处理 DPR）
- 点击位置偏移（坐标系不匹配）
- 画面偏移到右下角（物理像素与 CSS 像素混用）

### 根因

Canvas 有三套坐标系：

```
CSS 像素：  canvas.style.width/height  → 屏幕上看到的大小
物理像素：  canvas.width/height        → 实际渲染分辨率
逻辑坐标：  ctx.scale(dpr) 后的坐标    → 代码中使用的坐标
```

`canvas.width/height` 设置后会**重置 context 的所有 transform**（包括 scale）。

### 解决方案

```js
// 1. 设置 canvas 物理像素 = CSS 像素 × DPR
canvas.width = cssWidth * dpr;
canvas.height = cssHeight * dpr;
canvas.style.width = cssWidth + 'px';
canvas.style.height = cssHeight + 'px';

// 2. 每帧开头重置并应用 DPR scale
ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
// 之后所有绘制都在 CSS 像素空间

// 3. 点击事件用 CSS 像素（不用乘 dpr）
canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;   // CSS 像素
  const y = e.clientY - rect.top;    // CSS 像素
  // x, y 直接与绘制坐标比较
});

// 4. Camera/游戏逻辑全部在 CSS 像素空间
game.resize(cssWidth, cssHeight);  // 传 CSS 像素，不是物理像素
```

### 关键点

- `canvas.width = N` 会重置 transform → 每帧必须重新 `setTransform`
- `getBoundingClientRect()` 返回 CSS 像素 → 事件坐标直接用，**不要乘 dpr**
- Camera 的 `canvasWidth/canvasHeight` 应该是 CSS 像素
- 如果传物理像素给 Camera，视口计算会偏移 dpr 倍

---

## 2. ES Modules 与 file:// 协议

### 问题

```html
<script type="module" src="js/main.js"></script>
```

直接用浏览器打开 `index.html`（`file://` 协议）时白屏，控制台报：

```
Access to script at 'file:///...' from origin 'null' has been blocked by CORS policy
```

### 原因

ES modules 的 `import` 需要 HTTP 请求，`file://` 被 CORS 策略阻止。

### 解决方案

**方案 A：本地 HTTP 服务器**
```bash
# Python（macOS 自带）
python3 -m http.server 8080

# 然后访问 http://localhost:8080
```

**方案 B：打包为单文件**（消除 import）
- 用 Vite/webpack 打包，输出单个 `bundle.js`
- 或手动合并所有 JS 到一个文件（用 IIFE 代替 import/export）

**方案 C：使用 importmap + 相对路径**（部分浏览器支持）
```html
<script type="importmap">
  { "imports": { "./js/main.js": "./js/main.js" } }
</script>
```

### 推荐

开发阶段用方案 A（简单），发布时用方案 B（用户零配置）。

---

## 3. 旋转物体的碰撞体

### 问题

一个 AABB 碰撞体（矩形）的物体被旋转 90° 后，视觉上宽高互换了，但碰撞检测仍用原始宽高，导致：
- 看起来没碰到，但判定碰撞了
- 或者看起来碰到了，但没检测到

### 场景

```js
// 已停车辆：w=50, h=26, angle=90
// 视觉上：宽26, 高50（旋转了）
// 但 AABB 碰撞体还是 {x, y, w:50, h:26} ← 错误！
```

### 解决方案

对旋转了 90° 或 270° 的 AABB 物体，交换宽高：

```js
function getCollisionAABB(obj) {
  const angle = (obj.angle || 0) % 360;
  const swapped = (angle === 90 || angle === 270);
  return {
    x: obj.x,
    y: obj.y,
    w: swapped ? obj.h : obj.w,
    h: swapped ? obj.w : obj.h,
  };
}
```

### 注意

- 只适用于 90° 倍数的旋转（AABB 不能表示任意角度）
- 任意角度旋转需要用 OBB（有向包围盒）替代 AABB
- OBB vs OBB 碰撞用 SAT（分离轴定理），4 条候选轴

---

## 4. MTV 碰撞响应方向

### 问题

SAT 检测返回的 MTV（最小平移向量）有一个方向，但需要确定往哪边推开车辆。如果方向搞反，车辆会被推进障碍物内部，下一帧又被推出，反复振荡（视觉上就是「闪烁」）。

### 错误做法

```js
// ❌ 用绝对坐标判断方向
const sign = (car.x > 0) ? 1 : -1;  // 毫无意义
```

```js
// ❌ 用 MTV 自身方向
car.x += mtv.x * overlap;  // MTV 方向可能是朝障碍物内部的
```

### 正确做法

用**车辆中心相对障碍物中心**的位置判断：

```js
function resolveCollision(car, collision, obstacleCenter) {
  const { mtv, overlap } = collision;

  // 车辆中心 → 障碍物中心的向量
  const dx = car.x - obstacleCenter.x;
  const dy = car.y - obstacleCenter.y;

  // 点积：正 = 车在障碍物的 MTV 正方向侧
  const dot = dx * mtv.x + dy * mtv.y;
  const sign = dot >= 0 ? 1 : -1;

  // 推开（多推 5% 防止下一帧再次碰撞）
  car.x += mtv.x * overlap * sign * 1.05;
  car.y += mtv.y * overlap * sign * 1.05;

  // 速度反弹
  const velX = car.speed * Math.cos(car.heading);
  const velY = car.speed * Math.sin(car.heading);
  const velDot = velX * mtv.x * sign + velY * mtv.y * sign;
  if (velDot < 0) {
    car.speed *= -0.15;
    if (Math.abs(car.speed) < 2) car.speed = 0;
  }
}
```

### 关键点

- MTV 方向是 SAT 候选轴之一，不代表推开方向
- 必须用相对位置（车心 - 障碍心）点积 MTV 来判定
- 推开距离要 > overlap（乘 1.05），否则下一帧继续碰撞
- 速度反弹系数不宜太大（0.1~0.3），否则弹飞

---

## 5. Canvas 2D 游戏的点击检测

### 问题

绘制了按钮，但点击没反应，或者点到了错误的位置。

### 常见原因

1. **坐标系不匹配**：绘制用 CSS 像素，点击用物理像素（或反之）
2. **transform 未还原**：在摄像机变换后检测点击，坐标被缩放/平移了
3. **绘制和检测的区域不一致**：按钮绘制时宽度自适应文字，但检测用固定宽度

### 解决方案

```js
// 绘制和检测用同一套坐标（CSS 像素）
// 绘制按钮时记录位置
this._buttons = [];
function drawButton(x, y, w, h, label) {
  ctx.fillRect(x, y, w, h);
  ctx.fillText(label, x + w/2, y + h/2);
  this._buttons.push({ x, y, w, h, action: label });
}

// 检测时用相同坐标
canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left;  // CSS 像素
  const my = e.clientY - rect.top;
  for (const btn of this._buttons) {
    if (mx >= btn.x && mx <= btn.x + btn.w &&
        my >= btn.y && my <= btn.y + btn.h) {
      handleAction(btn.action);
    }
  }
});
```

### 关键点

- 按钮的绘制区域和点击检测区域必须完全一致
- 如果按钮宽度根据文字计算，检测也要用同样的算法
- 摄像机变换后的元素检测要在世界坐标中做，或还原变换后在屏幕坐标做

---

## 6. Claude Code 安全分类器

### 问题

即使用户在 settings.json 中配置了自定义模型，Write/Bash 等写入工具仍报错：

```
claude-opus-4-6[1m] is temporarily unavailable,
so auto mode cannot determine the safety of Write right now.
```

### 原因

Claude Code 的安全分类器（auto mode classifier）是**硬编码使用 `claude-opus-4-6`** 的，不走用户配置的模型代理。它独立于主对话模型运行。

```
主对话模型：用户配置（如 mimo-v2.5-pro via 代理）  ← 可自定义
安全分类器：claude-opus-4-6（Anthropic 官方 API）  ← 不可配置
```

### 影响

- Write、Edit、Bash 等「有副作用」的工具依赖分类器审批
- Read、Glob、Grep 等只读工具不受影响
- 分类器不可用时，所有写入操作被拒绝

### 规避

1. **等待恢复**：通常是临时故障
2. **切换模型**：`/model` 可能切到不同的实例
3. **绕过**：用 Bash 的 `cat > file << 'EOF'` 写文件（如果 Bash 可用）
4. **预防**：在 settings 中配置 permissions.allow 跳过审批（降低安全性）

---

## 7. 自行车运动学模型调参

### 模型

```
转弯半径 R = wheelBase / tan(前轮转角)
角速度 ω = speed / R = speed × tan(steerAngle) / wheelBase
```

### 常见问题

| 症状 | 原因 | 调整 |
|------|------|------|
| 低速转向太灵敏 | ω 在 v 小时也小，但感知放大 | 低速放大系数：`omega *= 0.3 + 0.7 * min(1, speed/30)` |
| 高速转向太飘 | 速度高时 ω 大 | 高速限制最大转角：`maxSteer *= 1 - speed/maxSpeed * 0.5` |
| 停着打方向盘没反应 | v=0 时 ω=0 | 原地转向：v<5 时允许车身原地旋转 |
| 刹车后倒退 | 刹车不区分方向 | 刹车时 `speed -= brakeForce * sign(speed)` |

### 参数参考（停车游戏）

```js
{
  maxForwardSpeed: 80,   // ~29 km/h，停车场速度
  maxReverseSpeed: 35,   // ~13 km/h，倒车更慢
  acceleration: 90,      // 平缓加速
  brakeForce: 200,       // 刹车要有力
  maxSteerAngle: 35,     // 度，接近真实车辆
  wheelBase: 38,         // 轴距，影响转弯半径
}
```
