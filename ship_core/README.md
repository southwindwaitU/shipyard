# ship_core/ · ship 的第一个 Rust crate（无头 Ship 核心）

日期：2026-12-23

## 这是什么

Rust 里一个“包 / 库”的单位叫 **crate**（字面意思“板条箱”）。这个目录就是一个 crate，名字叫 `ship_core`。

- 构建 / 测试工具：**Cargo**（`cargo run`、`cargo test`）
- 配置文件：`Cargo.toml`
- 库源码：`src/lib.rs`
- 无头可执行入口：`src/main.rs`
- 原生插件：`src/plugins.rs`
- 行为测试：`tests/behavior.rs`
- 多个 crate 放在一起叫 **workspace**（现在只有一个 crate，用不到）

它把 [contract_lab/behavior/](../contract_lab/behavior/README.md) 里验证过的 JS 小引擎行为搬到了 Rust。

## 文件

| 文件 | 放什么 |
|---|---|
| `src/lib.rs` | `ShipState`、`PluginDef`、`Ctx`、`Ship`：船的状态、插件声明、引擎运行实例 `Ship`（define/install/remove/step/服务/依赖/effect 清理） |
| `src/plugins.rs` | 原生插件 `engine`、`move`、`monitor`，以及 `native_plugins()` 声明清单 |
| `src/main.rs` | 无头入口：声明原生插件清单，跑一段演示（不写规则） |
| `src/cli.rs` | 无头 CLI 的命令循环：stdin 逐行读命令、stdout 逐行回 JSON |
| `tests/behavior.rs` | 黑盒行为测试（对应 JS 的 `check.mjs`） |
| `tests/cli.rs` | CLI 行为测试（喂命令、检查 JSON 输出） |
| `Cargo.toml` | crate 名、版本、edition |

## 运行

工具链装好后（本机是 rustc/cargo 1.100.1，GNU host），在 `ship_core/` 里：

```sh
cargo test
cargo run -- demo     # 固定演示
cargo run             # 无头 CLI：从 stdin 逐行读命令，每行回一行 JSON
```

不需要第三方依赖；也可以加 `--offline`。

### 无头 CLI

默认 `cargo run` 启动 CLI：从 stdin 逐行读命令，每行输出一行 JSON。
提示和插件日志写 stderr，stdout 只有 JSON。

| 命令 | 作用 |
|---|---|
| `install <插件名> [config]` | 装一个插件；config 默认 0（engine 的 config 是 thrust） |
| `remove <插件名>` | 拆一个插件 |
| `step [次数]` | 走 N 帧，默认 1 |
| `state` | 打印 `ShipState` |
| `plugins` | 列出已声明的插件 |
| `help` | 列出命令 |
| `exit` / `quit` | 退出 |

出错（未知插件、参数不对、插件安装失败）不回 exit，回一行：

```json
{"ok":false,"error":"..."}
```

示例：把命令从 stdin 喂进去（PowerShell）：

```powershell
@(
  "install move",
  "install engine 5",
  "step",
  "step",
  "remove engine",
  "step",
  "state",
  "exit"
) -join "`n" | cargo run --quiet
```

输出（stdout）：

```text
{"ok":true,"state":{"tick":0,"x":0,"velocity":0}}
{"ok":true,"state":{"tick":0,"x":0,"velocity":0}}
{"ok":true,"state":{"tick":1,"x":5,"velocity":5}}
{"ok":true,"state":{"tick":2,"x":15,"velocity":10}}
{"ok":true,"state":{"tick":2,"x":15,"velocity":10}}
{"ok":true,"state":{"tick":3,"x":25,"velocity":10}}
{"ok":true,"state":{"tick":3,"x":25,"velocity":10}}
{"ok":true,"bye":true}
```

### 固定演示

`cargo run -- demo` 的无头演示输出：

```text
== ship_core headless demo ==
  [move] 装上
-- 装 engine（thrust = 5）--
  [engine] 装上
  [monitor] 启动，读到 engine.thrust = 5
-- 走 2 帧 --
state = ShipState { tick: 1, x: 5, velocity: 5 }
state = ShipState { tick: 2, x: 15, velocity: 10 }
-- 拆掉 engine --
  [monitor] 清理
  [engine] 清理
state（拆的这一刻不变） = ShipState { tick: 2, x: 15, velocity: 10 }
-- 没有 engine，靠惯性走 1 帧 --
state = ShipState { tick: 3, x: 25, velocity: 10 }
-- 装新 engine（thrust = 10）--
  [engine] 装上
  [monitor] 启动，读到 engine.thrust = 10
state = ShipState { tick: 4, x: 45, velocity: 20 }
```

`cargo test`：9 个测试全部通过（5 个行为测试 + 4 个 CLI 测试）。

## Ship 对外提供什么

```rust
let mut ship = Ship::new();

// 原生插件声明清单：全都走统一的 PluginDef
for plugin in native_plugins() {
    ship.define(plugin);
}

ship.install("move", 0)?;     // config 现在是 i64（v0 简化）
ship.install("engine", 5)?;
ship.step();
println!("{:?}", ship.state());
ship.remove("engine");
```

`Ship` 的方法：

| 方法 | 作用 |
|---|---|
| `Ship::new()` | 新建引擎运行实例，`ShipState { tick: 0, x: 0, velocity: 0 }` |
| `ship.define(PluginDef)` | 登记一个插件说明书 |
| `ship.install(name, config)` | 装上（或换装）一个插件，返回 `Result<(), String>` |
| `ship.remove(name)` | 拆掉一个插件：先停依赖者，再清自己，再注销服务 |
| `ship.step()` | 走一帧：按 define 顺序执行所有 Active 插件的 tick 规则 |
| `ship.state()` | 看 `&ShipState { tick, x, velocity }` |
| `ship.get::<T>(name)` | 取服务（`Option<Arc<T>>`） |
| `ship.state_of(name)` | 调试用内部状态（Pending/Active/Failed）；行为测试不使用 |
| `ship.error_of(name)` | 调试用：apply 失败的错误文字 |

`PluginDef` 的声明方式：

```rust
let engine = PluginDef::new("engine")
    .inject(&[]) // 需要哪些服务
    .on_apply(|ctx, config| {
        ctx.provide("engine", Arc::new(EngineService { thrust: config }));
        ctx.on_tick(move |state| {
            state.velocity += config;
        });
        Ok(())
    });
```

`ctx` 提供的工具：

- `ctx.provide(name, Arc<T>)`：提供服务（apply 成功后才进入 Ship 的服务表）
- `ctx.service::<T>(name)`：取注入到的服务
- `ctx.effect(setup)`：setup 立刻执行，返回 `Cleanup`（`Box<dyn FnOnce()>`）供卸载/失败时倒序调用
- `ctx.on_tick(rule)`：登记每帧规则，参数是 `&mut ShipState`

## 行为约定

1. **船的状态归 Ship**：`ShipState { tick, x, velocity }` 由 Ship 保存，卸载不回滚。
2. **插件自己的状态归插件**：engine 的 `thrust` 放在它提供的 `EngineService` 里；卸载时服务注销。
3. **状态**：装上后 `Pending`；`inject` 的服务齐了才 `Active`；apply 返回 `Err` 变 `Failed`；拆掉后不在 `installed` 里。
4. **依赖持续跟踪**：提供者被拆 → 依赖者先变回 `Pending` 并清理 → 提供者再清理 effect → 最后注销服务；新提供者装回来后依赖者自动 `Active`。
5. **effect 用栈**：失败或卸载时后进先出。
6. **安装失败只撤回本次登记**：apply 返回 `Err` 时跑本次 effect、丢弃本次规则和服务；其他插件继续。
7. **tick 顺序按 define 顺序**：重装插件不改变顺序。
8. **失败不自动重试**：`Failed` 不会自动重新加载；目前 remove 再 install 重新装。

## 与 JS 版的对应

| JS（`contract_lab/behavior`） | Rust（`ship_core`） |
|---|---|
| `createShip()` | `Ship::new()` |
| `ship.define(name, { inject, apply })` | `ship.define(PluginDef::new(name).inject(...).on_apply(...))` |
| `ctx.effect(setup)` | `ctx.effect(setup)`（返回 `Cleanup`） |
| `ctx.onTick(rule)` | `ctx.on_tick(rule)` |
| `ship.state` | `ship.state()` |
| `ship.get(name)` | `ship.get::<T>(name)` |
| `stateOf`（只调试） | `state_of`（只调试） |

## 当前简化

- `Config` 先用 `i64`（例如 engine 的 thrust）；以后要更通用的配置再说。
- 服务用 `Arc<dyn Any + Send + Sync>` + 向下转型；服务种类多起来后再看更好的类型方案。
- 只有同步 apply / effect；还没有异步清理、事件、配置校验、作用域隔离。
- 原生插件编译进同一个二进制；运行中不能换代码。真正的热加载要等后面的 WASM 阶段。
- 失败后没有显式 `update()` 恢复；用 remove + install。

## 测试

`tests/behavior.rs` 对应 JS 的 `check.mjs`，用黑盒方式：

1. `behavior_scenario`：依赖等待、启动、加速、惯性、重装
2. `install_order_does_not_matter`：engine/move/monitor 6 种安装顺序
3. `fatigue_install_remove`：同一插件装拆 50 次不泄漏
4. `failed_install_does_not_leak_or_break_good_plugins`：坏插件失败 30 次不影响好插件
5. `native_plugins_run_through_the_same_plugin_system`：原生插件清单走同一套 PluginDef

`tests/cli.rs`：

1. `cli_runs_a_scripted_session`：装插件 → step → 拆 engine → 装新 engine → state / plugins / exit，逐行比对 JSON
2. `cli_reports_errors_and_keeps_going`：未知插件、step 次数不对、未知命令、config 不是整数都回 `ok:false`，之后 state 仍可用
3. `cli_lists_plugins_and_help`：`plugins`、`help` 的输出
4. `cli_reports_plugin_apply_failure`：插件 apply 失败时 CLI 回 `ok:false` 并带上错误
