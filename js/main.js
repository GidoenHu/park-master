// 游戏入口
import { Game } from './game.js';

const canvas = document.getElementById('gameCanvas');
const game = new Game(canvas);

// Canvas 全屏适配
function resize() {
  const dpr = window.devicePixelRatio || 1;
  const w = window.innerWidth;
  const h = window.innerHeight;

  // 设置 canvas 物理像素尺寸
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';

  // Camera 和所有游戏逻辑都在 CSS 像素空间
  game.resize(w, h);
}

window.addEventListener('resize', resize);
resize();

// 游戏循环
let lastTime = 0;
const MAX_DT = 0.033; // 最大帧间隔（防止跳帧）

function loop(timestamp) {
  const dt = Math.min((timestamp - lastTime) / 1000, MAX_DT);
  lastTime = timestamp;

  const ctx = game.renderer.ctx;
  const dpr = window.devicePixelRatio || 1;

  // 每帧重置 transform 并应用 DPR 缩放
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  game.renderer.time = timestamp / 1000;

  game.update(dt);
  game.render();

  requestAnimationFrame(loop);
}

requestAnimationFrame((timestamp) => {
  lastTime = timestamp;
  loop(timestamp);
});
