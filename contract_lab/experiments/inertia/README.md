# 惯性实验：船的速度归船，推力归 engine

日期：2026-12-18

上次看到：拆掉 engine 后 `speed` 还在 `world` 里。因为当时把 engine 的输出当成了船的状态。

这次按 Cordis 的归属思路把它们分开：

- 船自己的状态 `tick`、`x`、`velocity`（速度）放在 `world`，归宿主
- engine 自己的推力 `thrust` 放在 `services.engine`，归 engine
- `engineRule` 用 thrust 给船加速；`move` 用船的速度移动

## 文件与运行

`inertia.mjs` 是这次的实验。运行：

```sh
node inertia.mjs
```

输出：

```text
初始 world: { tick: 0, x: 0, velocity: 0 }
装上 engine，thrust = 5
step 后 world: { tick: 1, x: 5, velocity: 5 }
step 后 world: { tick: 2, x: 15, velocity: 10 }
拆 engine 前 world: { tick: 2, x: 15, velocity: 10 }
拆下 engine，engine 服务没了
拆 engine 后 world: { tick: 2, x: 15, velocity: 10 }
拆 engine 后 services.engine: undefined
engineRule：缺 engine，等待中
step 后 world: { tick: 3, x: 25, velocity: 10 }
engineRule：缺 engine，等待中
step 后 world: { tick: 4, x: 35, velocity: 10 }
装上 engine，thrust = 10
step 后 world: { tick: 5, x: 55, velocity: 20 }
```

## 观察

- engine 的 `thrust` 是 engine 自己的状态：`delete services.engine` 后 `services.engine` 是 `undefined`，旧的推力不存在了。
- 船的 `velocity` 是船自己的状态：拆掉 engine 后它还在，`move` 继续让船前进（惯性）。这不是 engine 留下的幽灵状态，而是船本身的状态。
- 新 engine 的 thrust=10 接着从当前速度 10 往上加速到 20；新部件从船当前的状态继续，而不是从头开始。
- 拆掉 engine 后如果希望船停下来，需要有规则去改 `velocity`（比如刹车、阻力），或者 engine 卸载时用清理函数显式把 `velocity` 归零。拆掉 engine 只撤销它提供的能力和 effect。

## 第一条契约候选

> 船自己的状态（`tick`、`x`、`velocity`）归宿主 `world`，能进快照、换部件后仍在；部件自己的状态（如 engine 的 `thrust`）归部件的服务，随部件卸载而消失。部件只改它该改的东西；要让船停下，就用一条规则或清理函数去做，不靠删除部件自动发生。

## 和 Cordis 的对应

- `services.engine` 像 Cordis 的 Service：提供方卸下时注销（[教程第 3 章](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/cordis-tutorial/03-services.zh.md)）。
- `engineRule` 的 `if (!engine)` 是 `inject` 的简化：真实 Cordis 中缺少服务时插件停在 `PENDING`，服务消失时依赖它的插件会卸载并在恢复后重新加载。
- 这里仍然手工模拟依赖，还没有 Fiber/effect/PENDING/FAILED；这一版只验证状态归属带来的行为。

## 留下的问题

下一步做失败回滚：如果 `engineRule` 或 `move` 改了一半 world 再抛错，宿主怎么用快照退回去，并把这个部件标成失败？
