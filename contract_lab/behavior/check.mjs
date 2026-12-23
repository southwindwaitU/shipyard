// ============================================================================
// check.mjs —— 行为级验证
//
// 运行：node check.mjs
// 每一行打印 PASS 或 FAIL；只要有一个 FAIL，退出码就是 1。
//
// 它检查两件事：
//   场景 1：依赖等待、自动启动、tick 顺序、拆 engine 后的惯性、重装后自动恢复
//   场景 2：安装失败只撤回本次登记，其他插件继续
// ============================================================================

import { createHost } from "./host.mjs"

let passed = 0
let failed = 0

// 比较 actual 和 expected 是否一样。
// 用 JSON.stringify 把它们变成字符串再比较（适合对象、数组、数字、字符串）。
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected)

  if (ok) {
    passed += 1
    console.log("PASS", label)
  } else {
    failed += 1
    console.log("FAIL", label)
    console.log("    期望:", JSON.stringify(expected))
    console.log("    实际:", JSON.stringify(actual))
  }
}


// ============================================================================
// 场景 1：整合后的 ship 小宿主
// ============================================================================
console.log("\n[场景 1] 依赖等待、自动启动、tick 顺序、惯性、重装")

const host = createHost()

// events 记录 effect 的“开始”和“清理”，用来检查清理顺序。
const events = []

// engine 插件：
// - inject: [] → 不依赖任何服务
// - 提供一个 engine 服务，里面是 { thrust }
// - onTick：每帧把 engine 自己的 thrust 加到船的速度上
host.define("engine", {
  inject: [],
  apply(ctx, config) {
    const engine = { thrust: config.thrust }
    ctx.provide("engine", engine)

    ctx.onTick((world) => {
      world.velocity = world.velocity + engine.thrust
    })

    ctx.effect(() => {
      events.push("engine 开始")
      return () => events.push("engine 清理")
    })
  },
})

// move 插件：
// - inject: [] → 不依赖 engine（船能靠惯性走）
// - onTick：按船自己的 velocity 移动 x，并把 tick 加 1
host.define("move", {
  inject: [],
  apply(ctx) {
    ctx.onTick((world) => {
      world.x = world.x + world.velocity
      world.tick = world.tick + 1
    })

    ctx.effect(() => {
      events.push("move 开始")
      return () => events.push("move 清理")
    })
  },
})

// monitor 插件：
// - inject: ["engine"] → 它依赖 engine 服务
// - 它只登记一个 effect，用来证明“依赖 engine”
host.define("monitor", {
  inject: ["engine"],
  apply(ctx) {
    ctx.effect(() => {
      events.push("monitor 开始，thrust=" + ctx.engine.thrust)
      return () => events.push("monitor 清理")
    })
  },
})

// --- 先装 move 和 monitor，engine 还没出现 ---
host.install("move")
host.install("monitor")

// move 没有 inject 任何服务，所以它立刻就 ACTIVE 了。
check("move 不依赖 engine，装上就 ACTIVE", host.stateOf("move"), "ACTIVE")

// monitor 的 inject 里要 engine，但 engine 服务还不存在，所以它只能等。
check("monitor 缺 engine 服务 → PENDING", host.stateOf("monitor"), "PENDING")

// --- 装 engine（thrust = 5） ---
host.install("engine", { thrust: 5 })

check("engine 装上 → ACTIVE", host.stateOf("engine"), "ACTIVE")
check("engine 出现后 move 仍是 ACTIVE", host.stateOf("move"), "ACTIVE")
check("engine 出现后 monitor 自动 ACTIVE", host.stateOf("monitor"), "ACTIVE")
check("effect 开始顺序", events, [
  "move 开始",
  "engine 开始",
  "monitor 开始，thrust=5",
])

// 走两帧。规则顺序由 host 按 define 顺序决定：engine 先，move 后。
// 第 1 帧：velocity 0+5=5，x 0+5=5，tick 1
host.step()
check("第 1 帧 world", host.world, { tick: 1, x: 5, velocity: 5 })

// 第 2 帧：velocity 5+5=10，x 5+10=15，tick 2
host.step()
check("第 2 帧 world", host.world, { tick: 2, x: 15, velocity: 10 })

// --- 拆掉 engine ---
events.length = 0 // 清空记录，只看接下来发生的事
host.remove("engine")

check("engine 拆掉 → NOT_INSTALLED", host.stateOf("engine"), "NOT_INSTALLED")
check("依赖 engine 的 monitor → PENDING", host.stateOf("monitor"), "PENDING")
check("不依赖 engine 的 move → 仍 ACTIVE", host.stateOf("move"), "ACTIVE")
check("engine 服务已注销", host.get("engine"), undefined)
check("清理顺序：monitor 先，engine 后", events, ["monitor 清理", "engine 清理"])

// 拆掉 engine 后走一帧：
// engine 的规则不再运行（不再加速），但 move 还在，用 velocity=10 继续走。
// 这就是惯性：x 15+10=25，tick 3，velocity 还是 10。
host.step()
check("拆 engine 后靠惯性继续走", host.world, { tick: 3, x: 25, velocity: 10 })

// --- 装新 engine（thrust = 10） ---
events.length = 0
host.install("engine", { thrust: 10 })

check("新 engine ACTIVE", host.stateOf("engine"), "ACTIVE")
check("monitor 自动恢复 ACTIVE", host.stateOf("monitor"), "ACTIVE")
check("重装后的 effect 事件", events, [
  "engine 开始",
  "monitor 开始，thrust=10",
])

// 重装后走一帧：规则顺序仍然是 engine 先、move 后（按 define 顺序，不是重装先后）。
// velocity 10+10=20，x 25+20=45，tick 4
host.step()
check("重装后 engine 先加速、move 再走", host.world, { tick: 4, x: 45, velocity: 20 })


// ============================================================================
// 场景 2：安装失败只撤回这次安装登记的东西
// ============================================================================
console.log("\n[场景 2] 安装失败只撤回本次登记")

const host2 = createHost()
const events2 = []

// good：装上就登记一条 tick 规则和一个 effect，证明它不受别人失败影响
host2.define("good", {
  inject: [],
  apply(ctx) {
    ctx.onTick((world) => {
      world.tick = world.tick + 1
    })

    ctx.effect(() => {
      events2.push("good 登记")
      return () => events2.push("good 清理")
    })
  },
})

// bad：先提供一个服务、再登记两个 effect，最后抛错
host2.define("bad", {
  inject: [],
  apply(ctx) {
    ctx.provide("badService", { ok: true })

    ctx.effect(() => {
      events2.push("bad 登记 1")
      return () => events2.push("bad 清理 1")
    })

    ctx.effect(() => {
      events2.push("bad 登记 2")
      return () => events2.push("bad 清理 2")
    })

    throw new Error("装不上")
  },
})

// needsBad：需要 badService；如果 bad 失败，它应该继续等
host2.define("needsBad", {
  inject: ["badService"],
  apply(ctx) {
    ctx.effect(() => {
      events2.push("needsBad 启动")
      return () => events2.push("needsBad 清理")
    })
  },
})

host2.install("good")
check("good 安装成功 → ACTIVE", host2.stateOf("good"), "ACTIVE")

host2.install("needsBad")
check("needsBad 等待 badService → PENDING", host2.stateOf("needsBad"), "PENDING")

events2.length = 0 // 只记录 bad 安装时发生的事
host2.install("bad")

check("bad 安装失败 → FAILED", host2.stateOf("bad"), "FAILED")
check("bad 提供的服务被撤回", host2.get("badService"), undefined)
check("needsBad 仍在等待 → PENDING", host2.stateOf("needsBad"), "PENDING")
check("bad 的两次清理倒序执行（后登记的先清）", events2, [
  "bad 登记 1",
  "bad 登记 2",
  "bad 清理 2",
  "bad 清理 1",
])

check("好插件仍 ACTIVE", host2.stateOf("good"), "ACTIVE")

// good 的 tick 规则还能跑：world.tick 0 → 1
host2.step()
check("bad 失败不影响 good 的规则", host2.world, { tick: 1, x: 0, velocity: 0 })

// good 之后可以正常卸载
events2.length = 0
host2.remove("good")
check("good 仍能正常卸载", events2, ["good 清理"])


// ============================================================================
// 汇总
// ============================================================================
console.log("")
console.log(`结果：${passed} 通过，${failed} 失败`)
if (failed > 0) {
  process.exitCode = 1
}
