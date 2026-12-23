# 状态归属实验

日期：2026-12-18

问题：拆掉 engine 后，为什么 `speed` 还留在 `world` 里？按 Cordis 的归属方式，engine 自己的状态应该放在哪？

## 文件与运行

`owned-state.mjs` 是一个最小模型：`world` 只有船本身的 `tick`、`x`；engine 的 `speed` 放在 `services.engine` 里，move 要读 engine 服务。

```sh
node owned-state.mjs
```

输出：

```text
装上 engine，speed = 5
step 后 world: { tick: 1, x: 5 }
step 后 world: { tick: 2, x: 10 }
拆下 engine，engine 服务没了
move：缺 engine，等待中
step 后 world: { tick: 2, x: 10 }
拆 engine 后 services.engine: undefined
装上 engine，speed = 10
step 后 world: { tick: 3, x: 20 }
拆下 engine，engine 服务没了
```

## 代码在做什么

1. `const world = { tick: 0, x: 0 }`：船的持久状态，归宿主。
2. `installEngine(speed)`：创建一个 `engine` 对象，`speed` 是它自己的字段；把它登记到 `services.engine`。返回一个卸载函数，调用时 `delete services.engine`。
3. `move(world)`：从 `services.engine` 取 engine；没有就在等待，不去改 world；有就按 `engine.speed` 修改 `world.x` 和 `world.tick`。
4. 流程：
   - 装 speed=5 的 engine，走两帧：world 到 `{ tick: 2, x: 10 }`。
   - 拆 engine：服务注销，`services.engine` 变 `undefined`；move 缺服务，等待；world 的 `tick`、`x` 保持原值。
   - 再装 speed=10 的新 engine：move 恢复，world 继续走到 `{ tick: 3, x: 20 }`；旧 engine 的 speed=5 不再存在。

## 和 Cordis 的对应

- `services.engine` 对应 Cordis 的服务（[教程第 3 章](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/cordis-tutorial/03-services.zh.md)）：`Service` 子类在 `super(ctx, 'engine')` 时注册，卸载提供方时注销。
- `move` 取不到 engine 就等待，对应 `inject: ['engine']`：服务不存在时插件停在 `PENDING`；服务消失时依赖它的插件也卸载，服务回来后再加载。
- Cordis 里服务属于提供它的 Fiber；[fiber.ts](https://github.com/deepseek-ai/deepseek-harness/blob/master/vendor/cordis/src/fiber.ts) 的 `_unload()` 会先等依赖方卸载完，再清理提供方的效果。
- 这个实验用 `if (!engine)` 手工模拟上面的依赖行为；还没有 Fiber、effect、PENDING/FAILED、异步这些机制，只验证状态归属带来的后果。

## 观察到什么

- `world` 里的 `tick`、`x` 是船自己的状态：拆掉 engine 后还在。
- `speed` 是 engine 自己的状态：engine 服务注销后，`services.engine` 为 `undefined`，旧的 speed 不再存在。
- 谁依赖 engine，谁就要检查 engine 是否还在：不在就停在等待状态，不能拿着不存在的服务继续跑。

## 接下来的问题

- 船的“惯性速度”和 engine 自己的推力怎么分开：见 [inertia 实验](../04-inertia/README.md)。
- 插件装上时登记了 effect 后抛错，已经登记的东西怎么撤回：见 [failed-install 实验](../05-failed-install/README.md)。
