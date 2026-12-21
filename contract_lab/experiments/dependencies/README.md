# 依赖实验：inject、等待（PENDING）、卸载顺序、自动重载

日期：2026-12-21

问题：Cordis 教程说依赖不是“启动时检查一次”，而是持续跟踪的。这到底是什么意思？

## 文件与运行

`dependencies.mjs` 是最小模型：

```sh
node dependencies.mjs
```

输出：

```text
1) 先装 move（engine 还没出现）
   move 的状态: PENDING
2) 装 engine（thrust = 5）
  engine 启动：提供 engine 服务（thrust = 5）
  → engine 进入 ACTIVE
  move 启动：读到 engine.thrust = 5
  → move 进入 ACTIVE
   move 的状态: ACTIVE
3) 拆掉 engine
  engine 要走了，先通知依赖它的 move
  move 停止（清理 effect）
  engine 清理完毕
  [engine] 注销服务 engine
   move 的状态: PENDING
4) 装新 engine（thrust = 10）
  engine 启动：提供 engine 服务（thrust = 10）
  → engine 进入 ACTIVE
  move 启动：读到 engine.thrust = 10
  → move 进入 ACTIVE
   move 的状态: ACTIVE
```

## 代码在做什么

三个小表：

- `defs`：插件定义——名字 → `{ inject, apply }`。`inject` 是它需要的服务名数组。
- `installed`：装上的插件——名字 → 这次安装（状态、`cleanups`、它提供的服务名 `provided`）。
- `services`：现在有哪些服务——服务名 → 值。

几个函数：

- `define(name, def)`：登记一个插件定义。
- `install(name, config)`：装上一个插件，初始状态 `PENDING`，然后 `refresh()` 看谁能启动。
- `allReady(inst)`：它 `inject` 的每个服务都在 `services` 里吗？
- `refresh()`：反复扫一遍所有装上的插件，谁在 `PENDING` 且依赖齐了就 `load()` 它；直到一轮没有新启动的为止。
- `load(inst)`：把状态改成 `ACTIVE`，给插件一个 `ctx`，里面有 `ctx.provide(name, value)`、`ctx.effect(setup)`，并把注入的服务放到 `ctx` 上（`ctx.engine` 就是 `services.engine`）；调用 `apply(ctx, config)`。
- `dependentsOf(inst)`：找出正在 `ACTIVE`、并且 `inject` 了 `inst` 提供的服务的插件。
- `unload(inst)`：先对依赖者调用自己（把依赖者状态改回 `PENDING`、清理它自己的 effect），然后倒序执行自己的 `cleanups`，最后才 `delete services[...]` 注销自己的服务。
- `remove(name)`：从 `installed` 里删掉，`unload(inst)`，再 `refresh()`。

`includes`：数组方法，`inst.provided.includes(need)` 意思是「`provided` 这个数组里有没有 `need`」，返回 true/false。

## 四步演示在看什么

1. **先装 move**：`move` 要 `engine` 服务，但还没人有 → `allReady` 为 false → 停在 `PENDING`，`apply` 不执行。
2. **装 engine**：`engine` 没有依赖，立刻 `ACTIVE` 并提供 `engine` 服务；`refresh` 再扫到 `move` 依赖齐了 → 自动启动并读到 `thrust = 5`。
3. **拆 engine**：`engine` 要走了，先通知依赖它的 `move` → `move` 先清理、变回 `PENDING`；然后 `engine` 自己的清理执行；最后才注销 `engine` 服务。顺序是**依赖者先停，提供者后清**。
4. **装新 engine**：新的 `engine` 提供了新的服务（`thrust = 10`）；`move` 自动重新 `ACTIVE`，读到新值。旧 engine 的推力已经不存在了。

## 和 Cordis 的对应

- 教程第 3 章（服务、`inject`、PENDING、依赖持续跟踪）：
  <https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/cordis-tutorial/03-services.zh.md>
- 教程第 2 章（Fiber 状态机 `PENDING → LOADING → ACTIVE → UNLOADING → DISPOSED`，失败为 `FAILED`）：
  <https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/cordis-tutorial/02-lifecycle-and-effects.zh.md>
- `fiber.ts`：<https://github.com/deepseek-ai/deepseek-harness/blob/master/vendor/cordis/src/fiber.ts>
  - `_checkImpl()` 和 `_refresh()`：把每个注入的服务记进 `_store`；任何一个缺失就把 epoch 设成 INACTIVE。
  - `_setEpoch()`：epoch 从 INACTIVE 变成可用 → `_reload()`；从可用变成 INACTIVE → `_unload()`。
  - `_unload()` 开头：`while ([...this.provisions].some(impl => impl.dependents.size)) await ...`——等所有依赖它的 fiber 卸载完，才清自己的 `_disposables`。
- `reflect.ts`：<https://github.com/deepseek-ai/deepseek-harness/blob/master/vendor/cordis/src/reflect.ts>
  - `provide()` 创建一个 `impl`，带 `dependents: new Set()`；它的 disposer 会 `notify([name])` 并等待 `impl.release`，即等依赖者卸载完才真正移除。
  - `notify()` 找到所有 `inject` 了这个服务名的 fiber，调用它们的 `_checkImpl(name)` 和 `_refresh()`——这就是“服务回来了自动重新加载”的地方。
  - `_reload()` 里把用到的 `impl.dependents.add(this)` 记下来。
- Cordis README（失败要显式恢复）：<https://github.com/deepseek-ai/deepseek-harness/blob/master/vendor/cordis/README.md>

## 这版简化了什么

- 用整表扫描的 `refresh()` 代替 Cordis 的 epoch/revision 增量判断。
- 依赖者的卸载是顺序的；Cordis 里多个异步清理可能并发，要严格顺序得写进同一个 disposer。
- 只有硬依赖（`inject`）；Cordis 的可选服务（`ctx.get('name')`）没有做。
- 没有 `FAILED` 和显式恢复、没有隔离作用域、没有 `Service` 类、没有事件和配置校验；这些等后面需要时再长。
- 只有一个简单的 `ctx`（`provide` + `effect`），不是 Cordis 的完整 `Context`。

## 对 ship 的设想

- 部件的依赖同样要**持续跟踪**：提供者被拆 → 依赖它的部件先停，提供者再清；新提供者装回来 → 依赖者自动恢复。这正好补上了之前状态归属实验里手工写的 `if (!engine)`。
- 卸载顺序由依赖决定：**依赖者先停，提供者后清，最后才注销服务**。
- 一个设计提醒：`move` 要不要 `inject: ['engine']` 是契约选择。如果 `move` 硬依赖 engine，拆掉 engine 时 `move` 也会停（船不再移动，尽管 `velocity` 还在）。要让船拆了 engine 还能靠惯性前进，`move` 应只读 `world.velocity`，不依赖 engine；engine 只是往 `velocity` 上加 `thrust` 的那条规则。
- 下一个要实验的：`FAILED` 状态和显式恢复（`update()`），以及并入 `world`/`tick` 后把这个宿主的最小版整理出来。
