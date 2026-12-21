# 时间线 / Timeline

[中文](#中文) · [English](#english)

## 中文

这里记几个关键节点，细节看 git 历史和每个实验的 README。项目从 2026-12-14 建仓开始：先补 JS 基础，再用 JS 做契约实验，最后进入 Rust。

| 时间（+08:00） | 发生了什么 | 留下的东西 |
|---|---|---|
| 2026-12-14 | 建仓：愿景、README、开始 JS 基础 | [VISION.md](VISION.md)、[js_learn/](js_learn/README.md) |
| 2026-12-18 15:15 | 进入契约实验室：用 JS 小实验找 ship 的契约 | [contract_lab/](contract_lab/README.md) |
| 2026-12-18 16:32 | 根实验 0：状态、规则、tick；换 engine、快照、失败观察 | [note.md](contract_lab/experiments/root0/note.md) |
| 2026-12-18 18:34 | Cordis 核心动作的最小读本：effect 登记 + dispose 清理 | [cordis-effect](contract_lab/experiments/cordis-effect/README.md) |
| 2026-12-18 18:45 | 状态归属实验：engine 的 speed 归 engine，move 缺 engine 时停 | [state-ownership](contract_lab/experiments/state-ownership/README.md) |
| 2026-12-18 19:05 | 惯性实验：船的速度归 world，engine 的推力归 engine；拆 engine 后船靠惯性继续走 | [inertia](contract_lab/experiments/inertia/README.md) |
| 2026-12-18 19:10 | 失败安装实验：坏插件登记了 effect 后抛错，宿主只撤回这次登记的 effect；world 不动 | [failed-install](contract_lab/experiments/failed-install/README.md) |
| 2026-12-21 14:10 | 依赖实验：inject 缺服务就 PENDING，服务消失时依赖者先停，服务回来自动重载 | [dependencies](contract_lab/experiments/dependencies/README.md) |

## English

Key milestones only; details live in git history and each experiment's README. The repo started on 2026-12-14: JS basics first, then JS contract experiments, then Rust.

| Time (+08:00) | Milestone | Where |
|---|---|---|
| 2026-12-14 | Repo created: vision, README, JS basics | [VISION.md](VISION.md), [js_learn/](js_learn/README.md) |
| 2026-12-18 15:15 | Contract lab started | [contract_lab/](contract_lab/README.md) |
| 2026-12-18 16:32 | Root experiment 0: state, rules, tick, engine swap, snapshot, failure | [note.md](contract_lab/experiments/root0/note.md) |
| 2026-12-18 18:34 | Smallest Cordis primer: effect + dispose | [cordis-effect](contract_lab/experiments/cordis-effect/README.md) |
| 2026-12-18 18:45 | State ownership experiment | [state-ownership](contract_lab/experiments/state-ownership/README.md) |
| 2026-12-18 19:05 | Inertia experiment: ship velocity in world, engine thrust in the engine service | [inertia](contract_lab/experiments/inertia/README.md) |
| 2026-12-18 19:10 | Failed-install experiment: a bad plugin's registered effects are withdrawn; world untouched | [failed-install](contract_lab/experiments/failed-install/README.md) |
| 2026-12-21 14:10 | Dependency experiment: inject waits as PENDING, dependents unload before providers, reload when the service returns | [dependencies](contract_lab/experiments/dependencies/README.md) |
