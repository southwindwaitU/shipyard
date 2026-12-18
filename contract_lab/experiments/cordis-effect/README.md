# Cordis 核心动作：effect 登记 + dispose 清理

这里用几十行纯 JS 写一个最小参考模型，把 Cordis 的一个核心动作单独拎出来跑：**装上时登记设置和清理函数，卸载时由宿主执行清理。**

## 参考的 DSH / Cordis 位置

- 教程第 2 章（heartbeat 例子、effect、Fiber 状态机）：
  <https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/cordis-tutorial/02-lifecycle-and-effects.zh.md>
- Cordis 源码 `fiber.ts`（搜 `effect(execute:` 和 `private async _unload()`）：
  <https://github.com/deepseek-ai/deepseek-harness/blob/master/vendor/cordis/src/fiber.ts>
- Cordis README（Quick Start、Effects/listeners/services removed when their owning fiber is disposed）：
  <https://github.com/deepseek-ai/deepseek-harness/blob/master/vendor/cordis/README.md>

目前的范围是这个核心动作；事件、logger、loader、依赖注入、热更新留到后续需要时再看。

## 文件

- `mini-fiber.mjs`：最小模型，导出 `createFiber(name)`，得到一个有 `effect(setup)` 和 `dispose()` 的对象。
- `demo.mjs`：按教程第 2 章的 heartbeat 例子写：每 200ms 打印 `tick`，700ms 后卸载，定时器被清掉。

运行（在本文件夹里）：

```sh
node demo.mjs
```

输出：

```text
heartbeat plugin loading
tick
tick
tick
heartbeat cleaned up
disposed
```

## 代码在做什么

`mini-fiber.mjs` 的核心只有两件事：

1. `effect(setup)`：**立刻**调用 `setup()`，把它返回的函数（disposer）存进列表。`setup` 里一般写“装上时做什么”，返回的函数写“卸下时怎么收尾”。
2. `dispose()`：倒着把列表里的 disposer 逐个 `await` 调用，然后清空列表。

`demo.mjs` 的两个 effect：

- effect 1 的 setup 启动 `setInterval`，返回的 disposer 调 `clearInterval(timer)` 并打印 `heartbeat cleaned up`。`timer` 被闭包带进了 disposer。
- effect 2 的 setup 设一个 700ms 的 `setTimeout`，到时间后调用 `heartbeat.dispose()`；它返回的 disposer 是 `clearTimeout`，用于提前卸载时取消这个等待。它先登记、后清理，所以卸载时先跑它，再跑 effect 1 的清理。

## 对应关系

| 这里的最小模型 | DSH 的 Cordis |
|---|---|
| `createFiber("heartbeat")` 得到的对象 | 插件挂载后的 `Fiber`（同时用它自己的 `ctx`） |
| `heartbeat.effect(setup)` | `ctx.effect(setup)` |
| 返回一个 disposer，存进 `disposers` | Cordis 的 `Fiber.effect` 把 disposer 收进 `_disposables` |
| `heartbeat.dispose()` 倒着执行 disposer | `Fiber._unload()` 清理 `_disposables`，`fiber.dispose()` 等它完成 |
| 当前范围 | 已实现 effect 登记 + dispose 清理；`PENDING`/`FAILED` 状态、依赖 `inject`/Service、事件、配置、子插件递归、多个异步 disposer 并发等留到后续实验 |

## 对 ship 的设想

- **每个部件装上 = 一个 owner（类似这里的 Fiber）**。部件产生的定时器、监听、服务、资源都用 effect 登记；卸载时由宿主执行清理。
- **部件自己的状态跟着它走**：比如 engine 的 `speed` 如果放在 engine 的服务/状态切片里，engine 卸载时服务注销，`move` 声明依赖 engine，它就会先停。船的 `tick`、`x` 留在宿主的世界状态里。
- **清理顺序靠登记和依赖**：先让依赖者停，再清提供者；清理函数逆序执行。Cordis 里多个异步清理会并发，若需要严格先后，要放进同一个清理函数里依次 `await`。
- **世界快照/回滚要 ship 自己加**：Cordis 只负责清理登记过的 effect，插件直接改共享数据的部分它不会自动改回去。所以失败时回到操作前的世界快照、标记 failed、显式恢复，这一层由 ship 宿主负责。
- **核心保持小**：先只借 effect + owner/清理 + 以后需要的依赖；其余等真的需要再长。

下一步的候选实验：把 `root0` 的 `speed` 挪进 engine 自己的一块状态/服务里，让 `move` 依赖它，再拆 engine、让它抛错，看“幽灵速度”是否消失、宿主回滚是否生效。
