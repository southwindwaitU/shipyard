# Cordis 核心动作：effect 登记 + dispose 清理

日期：2026-12-18

这里用二十几行纯 JS 写一个最小参考模型，把 Cordis 的一个核心动作单独跑起来：**装上时登记清理函数，卸载时由宿主倒着调用它们。**

## 参考的 DSH / Cordis 位置

- 教程第 2 章（heartbeat 例子、effect、Fiber 状态机）：
  <https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/cordis-tutorial/02-lifecycle-and-effects.zh.md>
- Cordis 源码 `fiber.ts`（搜 `effect(execute:` 和 `private async _unload()`）：
  <https://github.com/deepseek-ai/deepseek-harness/blob/master/vendor/cordis/src/fiber.ts>
- Cordis README（Quick Start、Effects/listeners/services removed when their owning fiber is disposed）：
  <https://github.com/deepseek-ai/deepseek-harness/blob/master/vendor/cordis/README.md>

目前的范围是这个核心动作；事件、logger、loader、依赖注入、热更新留到后续需要时再看。

## 文件

- `core.mjs`：全部代码——一个最小清理清单 + 一次清理演示。

运行（在本文件夹里）：

```sh
node core.mjs
```

输出：

```text
插件装上
tick
tick
tick
开始卸载
清理：定时器已停
卸载完成
```

## 代码在做什么

1. `const cleanups = []`：一个数组，装所有“以后要调用的清理函数”。
2. `effect(setup)`：`setup` 是一个函数；`effect` 马上调用它（装上时做什么），把它返回的清理函数 `push` 进 `cleanups`。
3. `dispose()`：`while` 循环里用 `pop()` 每次取出数组最后一个清理函数并调用，直到数组空。所以后登记的清理先执行。
4. 末尾的演示：`effect` 里启动每 200ms 打印 `tick` 的 `setInterval`，返回的清理函数调用 `clearInterval(timer)`；700ms 后 `setTimeout` 调 `dispose()`，定时器就停了。

这个最小读本约定 `setup` 返回一个清理函数，并且只做同步清理。

## 对应关系

| 这里的最小模型 | DSH 的 Cordis |
|---|---|
| `effect(setup)` | `ctx.effect(setup)`：setup 立刻执行，返回 disposer |
| `cleanups` 数组 | `Fiber` 的 `_disposables` 清单 |
| `dispose()` 倒着调用 | `Fiber._unload()` 清理 `_disposables`，`fiber.dispose()` 等它完成 |
| 这版的范围 | 同步清理 + 一次演示；异步清理、依赖、Service、PENDING/FAILED、事件、配置、子插件在后续需要时再加 |

## 对 ship 的设想

- **每个部件装上 = 一个 owner（类似 Cordis 的 Fiber）**。部件产生的定时器、监听、资源都登记成 effect；卸载时由宿主执行清理。
- **部件自己的状态跟着它的服务/状态切片走**：engine 卸载时，声明依赖它的 `move` 先停，engine 的 `speed` 随服务注销；船的 `tick`、`x` 留在宿主的世界状态里。
- **世界快照/回滚由 ship 宿主自己加**：Cordis 只清理登记过的 effect，插件直接改共享数据的部分不会自动改回去。所以失败时要回到操作前的世界快照、标记 failed、显式恢复。
- **核心保持小**：先借 effect + owner + 以后需要的依赖；其余按需要长。

后续实验：[03-state-ownership](../03-state-ownership/README.md)（状态归属）与 [04-inertia](../04-inertia/README.md)（船的速度 vs engine 的推力）。
