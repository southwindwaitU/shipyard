# behavior/ · 行为级验证：整合的 JS 小宿主

日期：2026-12-23

这里把前面六个研究实验合到一个最小宿主里，验证“引擎可插拔”的行为：

```text
01-root        状态、规则、tick
02-effect      effect 登记 + dispose 倒序清理
03-state-ownership  船的状态归 world，engine 自己的状态归 engine 服务
04-inertia     拆掉 engine 后船靠 velocity 惯性继续走
05-failed-install   安装失败只撤回这次登记的效果
06-dependencies     inject、PENDING、依赖者先停、服务回来自动重载
```

## 文件

- `host.mjs`：小宿主本体
- `check.mjs`：断言脚本，把行为约定变成 PASS/FAIL

运行：

```sh
node check.mjs
```

末尾应看到：

```text
结果：27 通过，0 失败
```

## 宿主对外提供什么

入口：`createHost()`，得到：

| 方法 / 属性 | 作用 |
|---|---|
| `host.define(name, { inject?, apply })` | 登记一个插件说明书，还没装上 |
| `host.install(name, config)` | 装上（或换装）一个插件，立即尝试启动 |
| `host.remove(name)` | 拆掉一个插件：先停依赖者，再清自己，再注销服务 |
| `host.step()` | 走一帧：按 define 顺序执行所有 ACTIVE 插件的 tick 规则 |
| `host.world` | 船的状态 `{ tick, x, velocity }` |
| `host.stateOf(name)` | `PENDING` / `ACTIVE` / `FAILED` / `NOT_INSTALLED` |
| `host.get(name)` | 取当前服务值；没有就是 `undefined` |

插件在 `apply(ctx, config)` 里拿到的 `ctx`：

| 工具 | 作用 |
|---|---|
| `ctx.provide(name, value)` | 提供一个服务 |
| `ctx.effect(setup)` | 登记 effect：setup 立刻执行，它返回的函数在卸载时调用 |
| `ctx.onTick(rule)` | 登记一条规则：每次 `host.step()` 时调用 `rule(world)` |
| `ctx.xxx` | 本插件 `inject` 的服务，比如 `ctx.engine` |

## 这份行为约定

1. **船的状态归世界**：`world = { tick, x, velocity }` 由宿主保存。拆插件不会把 `world` 改回去。
2. **插件自己的状态归插件**：例如 engine 的 `thrust` 在 `apply` 里创建并放进它提供的服务；插件卸载，服务注销，`thrust` 也消失。
3. **一个插件一次安装一份记录**：状态、effect、服务、规则都记在 `installed[name]` 里。
4. **状态机**：装上后是 `PENDING`；`inject` 的服务齐了才 `ACTIVE`；`apply` 抛错变 `FAILED`；拆掉后 `NOT_INSTALLED`。
5. **依赖持续跟踪**：提供者被拆 → 依赖它的插件先变回 `PENDING` 并清理 → 提供者再清理自己的 effect → 最后注销服务。新提供者装回来 → 依赖者自动 `ACTIVE`。
6. **effect 用栈**：卸载或安装失败时，清理函数从最后登记的往回调用（后进先出）。
7. **安装失败只撤回本次登记**：`apply` 抛错时，清掉这次安装的 effect、规则、它提供的服务，标记 `FAILED`；其他插件继续，`world` 不动。
8. **tick 顺序按 define 顺序**：先 define 的插件先跑规则；同一个插件内部按 `onTick` 登记顺序。重装插件不会改变这个顺序。
9. **失败后不自动重试**：`FAILED` 的插件 `refresh` 不会重新启动它；目前用 `remove` 再 `install` 重新装。

## `check.mjs` 检查了什么

场景 1（依赖 / 惯性 / 重装）：

- move 先装（无依赖）→ ACTIVE；monitor 依赖 engine → PENDING
- 装 engine(thrust=5) → engine ACTIVE，monitor 自动 ACTIVE
- 走两帧：`{tick:1,x:5,velocity:5}`、`{tick:2,x:15,velocity:10}`
- 拆 engine → monitor PENDING、move 仍 ACTIVE、engine 服务没了
- 清理顺序：monitor 清理先、engine 清理后
- 再走一帧：x=25、tick=3、velocity=10（惯性）
- 装新 engine(thrust=10) → monitor 自动恢复；再走一帧 x=45、tick=4、velocity=20（仍按 engine 先、move 后）

场景 2（失败安装）：

- good ACTIVE；needsBad 依赖 badService → PENDING
- 装 bad：提供 badService、登记两个 effect、抛错 → FAILED
- badService 被撤回；两个清理倒序执行（清理 2 → 清理 1）；needsBad 仍 PENDING
- good 仍 ACTIVE；`host.step()` 后 `world.tick` 变 1，证明 good 的规则没受影响
- 之后 good 仍能正常卸载

## 与 DSH / Cordis 的对应

- Cordis 教程第 2 章（effect / Fiber 状态机）：<https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/cordis-tutorial/02-lifecycle-and-effects.zh.md>
- Cordis 教程第 3 章（服务 / inject / PENDING）：<https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/cordis-tutorial/03-services.zh.md>
- `fiber.ts`（`effect` / `_reload` / `_unload` / `_refresh` / `_setEpoch`）：<https://github.com/deepseek-ai/deepseek-harness/blob/master/vendor/cordis/src/fiber.ts>
- `reflect.ts`（`provide` / `notify` / `dependents`）：<https://github.com/deepseek-ai/deepseek-harness/blob/master/vendor/cordis/src/reflect.ts>

这是按 DSH 的 Cordis 思路写的最小模型，不是 Cordis 源码的复制。简化掉了：

- 异步 `apply` / 异步 disposer 并发（这里全是同步）
- 事件总线、logger、配置校验、作用域隔离
- 可选服务（Cordis 的 `ctx.get('name')`）
- `FAILED` 的显式 `update()` 恢复（这里用 remove 再 install）
- 多层子插件 / 嵌套上下文

## 下一步

行为已经在 JS 里跑通并有了断言。下一步可以：

1. 保持同样的行为，把这个小宿主翻成 Rust 的最小 crate（先只做 core，不碰 WASM）
2. 或者继续做 JS 行为扩展（异步清理、显式恢复）
