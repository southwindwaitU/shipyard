# 时间线 / Timeline

[中文](#中文) · [English](#english)

## 中文

这里记几个关键节点，细节看 git 历史和每个实验的 README。项目从 2026-12-14 建仓开始：先补 JS 基础，再用 JS 做契约实验，最后进入 Rust。

| 时间（+08:00） | 发生了什么 | 留下的东西 |
|---|---|---|
| 2026-12-14 | 建仓：愿景、README、开始 JS 基础 | [VISION.md](VISION.md)、[js_learn/](js_learn/README.md) |
| 2026-12-18 15:15 | 进入契约实验室：用 JS 小实验找 ship 的契约 | [contract_lab/](contract_lab/README.md) |
| 2026-12-18 16:32 | 根实验 0：状态、规则、tick；换 engine、快照、失败观察 | [01-root](contract_lab/research/01-root/note.md) |
| 2026-12-18 18:34 | Cordis 核心动作的最小读本：effect 登记 + dispose 清理 | [02-effect](contract_lab/research/02-effect/README.md) |
| 2026-12-18 18:45 | 状态归属实验：engine 的 speed 归 engine，move 缺 engine 时停 | [03-state-ownership](contract_lab/research/03-state-ownership/README.md) |
| 2026-12-18 19:05 | 惯性实验：船的速度归 world，engine 的推力归 engine；拆 engine 后船靠惯性继续走 | [04-inertia](contract_lab/research/04-inertia/README.md) |
| 2026-12-18 19:10 | 失败安装实验：坏插件登记了 effect 后抛错，宿主只撤回这次登记的 effect；world 不动 | [05-failed-install](contract_lab/research/05-failed-install/README.md) |
| 2026-12-21 14:10 | 依赖实验：inject 缺服务就 PENDING，服务消失时依赖者先停，服务回来自动重载 | [06-dependencies](contract_lab/research/06-dependencies/README.md) |
| 2026-12-23 15:40 | 整合 JS 小宿主：把前面六项研究合成一个可检查的 host，做行为级验证 | [behavior](contract_lab/behavior/README.md) |
| 2026-12-23 15:47 | 验证改为黑盒行为方式：行为场景 + 6 种安装顺序 + 50 次装拆 + 30 次失败注入，共 27 条断言 | [check.mjs](contract_lab/behavior/check.mjs) |
| 2026-12-23 15:53 | 新建 Rust crate `ship_core` 骨架（后续再补 Rust 代码） | [ship_core](ship_core/README.md) |
| 2026-12-23 16:12 | `ship_core` 实现完成：无头宿主 + 原生插件清单 + 5 个 Rust 行为测试全部通过 | [ship_core](ship_core/README.md) |
| 2026-12-23 16:22 | 命名定稿：引擎运行实例 `Host` → `Ship`；运行时状态 `World` → `ShipState`（ship 就是整个引擎，`Ship` 是它的运行实例） | [ship_core](ship_core/README.md) |
| 2026-12-23 16:28 | `ship_core` 加无头 CLI：stdin 逐行读 `install/remove/step/state/plugins/help/exit`，逐行回 JSON；9 个 Rust 测试通过 | [cli.rs](ship_core/src/cli.rs) |

## English

Key milestones only; details live in git history and each experiment's README. The repo started on 2026-12-14: JS basics first, then JS contract experiments, then Rust.

| Time (+08:00) | Milestone | Where |
|---|---|---|
| 2026-12-14 | Repo created: vision, README, JS basics | [VISION.md](VISION.md), [js_learn/](js_learn/README.md) |
| 2026-12-18 15:15 | Contract lab started | [contract_lab/](contract_lab/README.md) |
| 2026-12-18 16:32 | Root experiment 0: state, rules, tick, engine swap, snapshot, failure | [01-root](contract_lab/research/01-root/note.md) |
| 2026-12-18 18:34 | Smallest Cordis primer: effect + dispose | [02-effect](contract_lab/research/02-effect/README.md) |
| 2026-12-18 18:45 | State ownership experiment | [03-state-ownership](contract_lab/research/03-state-ownership/README.md) |
| 2026-12-18 19:05 | Inertia experiment: ship velocity in world, engine thrust in the engine service | [04-inertia](contract_lab/research/04-inertia/README.md) |
| 2026-12-18 19:10 | Failed-install experiment: a bad plugin's registered effects are withdrawn; world untouched | [05-failed-install](contract_lab/research/05-failed-install/README.md) |
| 2026-12-21 14:10 | Dependency experiment: inject waits as PENDING, dependents unload before providers, reload when the service returns | [06-dependencies](contract_lab/research/06-dependencies/README.md) |
| 2026-12-23 15:40 | Integrated JS mini-host: behavior-level verification of the six studies | [behavior](contract_lab/behavior/README.md) |
| 2026-12-23 15:47 | Verification switched to black-box behavior: scenarios + 6 install orders + 50 install/remove cycles + 30 failed installs | [check.mjs](contract_lab/behavior/check.mjs) |
| 2026-12-23 15:53 | Rust crate `ship_core` skeleton created; Rust code to be added next | [ship_core](ship_core/README.md) |
| 2026-12-23 16:12 | `ship_core` implemented: headless host + native plugin list + 5 Rust behavior tests pass | [ship_core](ship_core/README.md) |
| 2026-12-23 16:22 | Naming settled: engine instance `Host` → `Ship`; runtime state `World` → `ShipState` (ship is the whole engine; `Ship` is its running instance) | [ship_core](ship_core/README.md) |
| 2026-12-23 16:28 | `ship_core` gains a headless CLI: line-based stdin commands (`install/remove/step/state/plugins/help/exit`), one JSON line per reply; 9 Rust tests pass | [cli.rs](ship_core/src/cli.rs) |
