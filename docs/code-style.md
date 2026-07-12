# 代码规范

## 语言与模块

- 纯 ES6+ JavaScript，使用 `type="module"` 加载
- 每个 `.js` 文件导出一个类或一组函数，通过 `import/export` 组织
- 不使用 TypeScript、不使用打包工具

## 命名规范

| 类型 | 规范 | 示例 |
|------|------|------|
| 类名 | `PascalCase` | `Car`, `InputManager`, `CollisionDetector` |
| 函数/方法 | `camelCase` | `updatePosition`, `checkCollision` |
| 常量 | `UPPER_SNAKE_CASE` | `MAX_SPEED`, `WHEEL_BASE` |
| 文件名 | `camelCase.js` | `car.js`, `inputManager.js` |

## 代码风格

- 2 空格缩进
- 分号结尾
- 优先可读性，不追求过度压缩
- 关键算法处加注释（物理公式、碰撞数学）

## 建议的工具配置

虽然项目不强制使用构建工具，但可以使用以下工具辅助开发：

### ESLint（代码检查）

```json
// .eslintrc.json
{
  "env": { "browser": true, "es2021": true },
  "parserOptions": { "ecmaVersion": "latest", "sourceType": "module" },
  "rules": {
    "semi": ["error", "always"],
    "indent": ["error", 2],
    "no-unused-vars": "warn"
  }
}
```

### Prettier（代码格式化）

```json
// .prettierrc
{
  "semi": true,
  "singleQuote": true,
  "tabWidth": 2,
  "trailingComma": "es5"
}
```
