# behavior/ · 行为级验证：整合的 JS 小宿主

日期：2026-12-23

这里把前面六个研究实验合到一个最小宿主里，验证“引擎可插拔”的行为：

```text
01-root        状态、规则、tick
02-effect      effect 登记 + dispose 倒序清理
03-state-ownership  船的状态归 simulation，engine 自己的状态归 engine 服务
04-inertia     拆掉 engine 后船靠 velocity 惯性继续走
05-failed-install   安装失败只撤回这次登记的效果
06-dependencies     inject、PENDING、依赖者先停、服务回来自动重载
```

## 文件

- `host.mjs`：小宿主本体
- `check.mjs`：黑盒行为验证脚本（不读内部状态，只看 simulation、服务值、外部副作用）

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
| `host.simulation` | 船的状态 `{ tick, x, velocity }` |
| `host.stateOf(name)` | 调试用的内部状态查询（行为验证不使用） |
| `host.get(name)` | 取当前服务值；没有就是 `undefined` |

插件在 `apply(ctx, config)` 里拿到的 `ctx`：

| 工具 | 作用 |
|---|---|
| `ctx.provide(name, value)` | 提供一个服务 |
| `ctx.effect(setup)` | 登记 effect：setup 立刻执行，它返回的函数在卸载时调用 |
| `ctx.onTick(rule)` | 登记一条规则：每次 `host.step()` 时调用 `rule(simulation)` |
| `ctx.xxx` | 本插件 `inject` 的服务，比如 `ctx.engine` |

## 这份行为约定

1. **船的状态归世界**：`simulation = { tick, x, velocity }` 由宿主保存。拆插件不会把 `simulation` 改回去。
2. **插件自己的状态归插件**：例如 engine 的 `thrust` 在 `apply` 里创建并放进它提供的服务；插件卸载，服务注销，`thrust` 也消失。
3. **一个插件一次安装一份记录**：状态、effect、服务、规则都记在 `installed[name]` 里。
4. **状态机**：装上后是 `PENDING`；`inject` 的服务齐了才 `ACTIVE`；`apply` 抛错变 `FAILED`；拆掉后 `NOT_INSTALLED`。
5. **依赖持续跟踪**：提供者被拆 → 依赖它的插件先变回 `PENDING` 并清理 → 提供者再清理自己的 effect → 最后注销服务。新提供者装回来 → 依赖者自动 `ACTIVE`。
6. **effect 用栈**：卸载或安装失败时，清理函数从最后登记的往回调用（后进先出）。
7. **安装失败只撤回本次登记**：`apply` 抛错时，清掉这次安装的 effect、规则、它提供的服务，标记 `FAILED`；其他插件继续，`simulation` 不动。
8. **tick 顺序按 define 顺序**：先 define 的插件先跑规则；同一个插件内部按 `onTick` 登记顺序。重装插件不会改变这个顺序。
9. **失败后不自动重试**：`FAILED` 的插件 `refresh` 不会重新启动它；目前用 `remove` 再 `install` 重新装。

## `check.mjs` 怎么验证（黑盒，不照实现写）

`check.mjs` 只用公开入口（`define / install / remove / step / simulation / get`）和插件自己产生的外部副作用（simulation 的值、服务有没有、资源计数器、事件日志）来断言。
它不调用 `stateOf`，也不断言 `PENDING / ACTIVE / FAILED` 这些内部状态名——那些是实现细节。

四种方式：

1. **行为场景**：先装 move 和 monitor（engine 还没出现）→ monitor 的 effect 没启动；装 engine(thrust=5) 后 monitor 才启动；走两帧得到 `{tick:1,x:5,velocity:5}`、`{tick:2,x:15,velocity:10}`；拆 engine 这一刻 simulation 不变、monitor 清理先于 engine 清理、engine 服务不存在；再走一帧 x=25、velocity=10（惯性）；装新 engine(thrust=10) 后 monitor 重新启动且读到 10（旧的 5 不再出现），再走一帧 `{tick:4,x:45,velocity:20}`。
2. **安装顺序无关性**：engine / move / monitor 的 6 种安装顺序，各走 3 帧，最终 simulation 都必须是 `{tick:3,x:30,velocity:15}`。
3. **疲劳（泄漏检查）**：同一个插件装拆 50 次后，外部资源计数回到 0、服务不存在、再走一帧没有残留规则。
4. **故障注入**：一个会提供坏服务、登记规则和两个 effect、然后抛错的插件，连续安装失败 30 次：外部资源计数为 0、坏服务不存在、依赖它的插件没启动、好插件只启动一次且规则继续工作、卸载后规则停止。

合计 27 条 PASS。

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

1. 保持同样的行为，把这个小宿主翻成 Rust 的最小 crate：已经搬到 [ship_core/](../../ship_core/README.md)（`cargo test` 5 个行为测试通过；先只做 core，不碰 WASM）
2. 或者继续做 JS 行为扩展（异步清理、显式恢复）
