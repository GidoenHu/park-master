# 🚗 Park Master

> 浏览器端 2D 俯视图停车模拟游戏，让玩家在各种真实停车场景中练习空间感知和挪车技巧。

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![GitHub Pages](https://img.shields.io/badge/GitHub-Pages-blue)](https://gidoenhu.github.io/park-master/)

**[▶ 在线试玩](https://gidoenhu.github.io/park-master/)**

## ✨ 功能特性

### 🎮 核心玩法
- **8 个预设关卡**：从直进停车到终极挑战，循序渐进
- **自由练习场**：无限制自由驾驶
- **物理模拟**：基于自行车运动学模型的车辆操控
- **碰撞检测**：OBB-SAT 算法，精准碰撞反馈
- **星级评定**：三档时间阈值，鼓励重玩优化

### 🛠 地图编辑器
- **可视化编辑**：拖拽放置墙壁、车位、障碍物
- **障碍车辆**：可设置颜色，支持可推动属性
- **雪糕筒**：可被车辆推动的圆形障碍物
- **多地图管理**：支持保存、加载、删除多个自定义地图
- **地图导出/导入**：
  - 单个地图：编辑器内导出/导入
  - 批量操作：自定义关卡列表页一键导出全部/批量导入
- **即时测试**：编辑完成后直接试玩
- **社区分享**：[maps/](maps/) 目录存放社区地图，欢迎贡献！

### 📱 多平台支持
- **键盘操控**：WASD / 方向键 + 空格换挡
- **触屏操控**：虚拟摇杆 + 按钮，移动端友好
- **自适应界面**：自动检测输入方式

## 🎯 关卡列表

| # | 名称 | 核心挑战 |
|---|------|----------|
| 1 | 直进停车 | 基础操控，直着开进空位 |
| 2 | L 形弯道 | 学会转弯 |
| 3 | 倒车入库 | 两车之间倒进去 |
| 4 | 侧方停车 | 路边平行停车 |
| 5 | 窄巷穿行 | 极窄通道精细操控 |
| 6 | 极限掉头 | 死胡同里掉头 |
| 7 | 多步挪移 | 推开挡路车 |
| 8 | 终极挑战 | 综合场景限时挑战 |

## 🚀 快速开始

### 在线游玩

直接访问 **https://gidoenhu.github.io/park-master/**

### 本地运行

```bash
# 克隆仓库
git clone https://github.com/GidoenHu/park-master.git
cd park-master

# 启动本地服务器（ES modules 不支持 file:// 协议）
python3 -m http.server 8080
# 或
npx serve .

# 打开浏览器访问
open http://localhost:8080
```

### 部署到 GitHub Pages

1. Fork 本仓库
2. 进入仓库 Settings → Pages
3. Source 选择 `main` 分支
4. 访问 `https://你的用户名.github.io/park-master/`

## 🎮 操控说明

| 操作 | 键盘 | 触屏 |
|------|------|------|
| 前进 | `W` / `↑` | 右侧「前进」按钮 |
| 后退 | `S` / `↓` | 右侧「后退」按钮 |
| 左转 | `A` / `←` | 左侧摇杆 |
| 右转 | `D` / `→` | 左侧摇杆 |
| 刹车 | `Shift` | — |
| 切换 D/R 挡 | `Space` | — |
| 暂停 | `ESC` | 右上角 ⏸ |
| 重置 | `R` | — |

## 📁 项目结构

```
park-master/
├── index.html              # 入口文件
├── css/
│   └── style.css           # 样式
├── js/
│   ├── main.js             # 游戏循环、Canvas 初始化
│   ├── game.js             # 状态机、场景管理、关卡加载
│   ├── car.js              # 车辆运动学（自行车模型）
│   ├── renderer.js         # Canvas 2D 渲染
│   ├── input.js            # 键盘 + 触屏输入采集
│   ├── levels.js           # 8 关预设 + 自由练习场
│   ├── collision.js        # OBB-SAT 碰撞检测与响应
│   ├── camera.js           # 摄像机跟随、缩放
│   └── editor.js           # 地图编辑器
├── maps/                   # 社区分享的自定义地图
│   └── README.md           # 地图使用说明
├── docs/
│   ├── tech-notes.md       # 技术踩坑笔记
│   └── changelog.md        # 变更日志
├── PRD.md                  # 产品需求文档
├── CLAUDE.md               # 开发指南
└── README.md               # 项目说明
```

## 🔧 技术栈

- **渲染**：Canvas 2D（无框架依赖）
- **物理引擎**：自行车运动学模型 + OBB-SAT 碰撞检测
- **数据存储**：localStorage（游戏进度 + 自定义地图）
- **模块系统**：ES6 Modules
- **兼容性**：现代浏览器（Chrome、Firefox、Safari、Edge）

## 🛠 开发

### 本地开发

```bash
# 启动开发服务器
python3 -m http.server 8080

# 修改代码后刷新浏览器即可
```

### 代码规范

- 纯 ES6+ JavaScript，使用 `type="module"` 加载
- 类名：`PascalCase`
- 函数/方法：`camelCase`
- 常量：`UPPER_SNAKE_CASE`
- 2 空格缩进，分号结尾

详见 [CLAUDE.md](CLAUDE.md)

## 📄 许可证

本项目基于 [MIT License](LICENSE) 开源。

## 🙏 致谢

- 车辆物理模型参考：[自行车运动学模型](https://en.wikipedia.org/wiki/Bicycle_model)
- 碰撞检测算法：[分离轴定理 (SAT)](https://en.wikipedia.org/wiki/Hyperplane_separation_theorem)

---

**[⬆ 回到顶部](#-park-master)**
