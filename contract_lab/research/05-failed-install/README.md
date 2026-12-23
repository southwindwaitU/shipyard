# 失败安装实验：失败的插件不破坏引擎

日期：2026-12-18

问题：插件装上时已经登记了 effect（比如定时器、监听），然后抛错，会留下半安装吗？

## 文件与运行

`failed-install.mjs` 是这次的实验：

```sh
node failed-install.mjs
```

输出：

```text
好插件 安装成功
坏插件 安装失败： 装上时出错
坏插件登记的资源已清理
坏插件 本次登记的清理已撤回
tick
tick
tick
卸载剩余插件
好插件已清理
完成
```

## 代码在做什么

- `cleanups`：和 `core.mjs` 一样的清理清单（数组 + 栈）。
- `effect(setup)`：立刻执行 `setup()`，把它返回的清理函数 `push` 进 `cleanups`。
- `installPlugin(name, install)`：
  1. `checkpoint = cleanups.length`：记下这次安装开始前清单里已有多少条。
  2. `try { install() }`：调用这次安装的设置函数；成功就打印安装成功。
  3. `catch (error)`：安装失败时，只把清单 `pop` 回 `checkpoint`，并调用这次安装新增的清理函数；不碰别的插件已有的清理。
- 好插件先装：每 200ms 打印 `tick`。
- 坏插件先登记一个 500ms 的 `setTimeout`（清理是 `clearTimeout`），然后立刻 `throw Error`。
- 700ms 后把剩下的清理函数全部弹出执行（只剩好插件的）。

## 观察

- 坏插件已经登记的资源被清理了（`坏插件登记的资源已清理`），它没留下半安装。
- 好插件不受影响，继续每 200ms 打印 `tick`；之后也正常卸载。
- 这次安装/卸载发生在引擎的登记和资源上，`world` 的状态不参与，也没有被回滚。

## 和 Cordis 的对应

- `cleanups` 像 Fiber 的 `_disposables`；`effect(setup)` 像 `ctx.effect(setup)`。
- 安装时抛错会清理本次已登记的效果，对应 Cordis 的 Fiber：`apply` 抛错后进入 `FAILED`，并清掉它的效果（看 [教程第 2 章](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/cordis-tutorial/02-lifecycle-and-effects.zh.md) 的状态机和 [fiber.ts](https://github.com/deepseek-ai/deepseek-harness/blob/master/vendor/cordis/src/fiber.ts) 的 `_reload` / `_unload`）。
- Cordis 里失败的 Fiber 要显式 `update()` 才恢复（见 [vendor/cordis/README.md](https://github.com/deepseek-ai/deepseek-harness/blob/master/vendor/cordis/README.md)）；我们这版先只做“清理干净，不影响别人”，失败标记和恢复留给后续。
- 这里用 `checkpoint` 手工模拟“这次安装自己的登记”；真实 Cordis 用 Fiber owns effects。依赖、PENDING 见 [dependencies 实验](../06-dependencies/README.md)；异步清理并发等留给后续。

## 对 ship 的设想

- 部件安装/卸载是引擎登记表的事务：失败只撤回本次登记的 effect；其他部件继续运行。
- `world` 是宿主持有的世界数据，不因为插件安装失败而回滚；安装、卸载也不应该改 `world`。
- “插到一半失败——退回插之前”退的是引擎的登记和资源，不是世界历史。
