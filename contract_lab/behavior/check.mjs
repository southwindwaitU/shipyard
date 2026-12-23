// ============================================================================
// check.mjs —— 行为可靠性验证（黑盒方式）
//
// 运行：node check.mjs
// 每一行打印 PASS 或 FAIL；只要有一个 FAIL，退出码就是 1。
//
// 和上一版的区别：
//   之前用 stateOf(name) 断言内部状态（PENDING/ACTIVE/FAILED），那是照着实现写的检查。
//   现在不看内部状态，只从外面观察：
//     - host.simulation 变了什么
//     - host.get(服务名) 现在有没有服务
//     - 插件自己登记的外部计数器（资源有没有泄漏）
//     - 插件 effect 什么时候开始/清理（外部副作用）
//   再用四种方式反复验证：
//     1) 行为场景
//     2) 把所有安装顺序都试一遍（顺序无关性）
//     3) 反复装拆 50 次（疲劳/泄漏）
//     4) 反复安装失败的插件 30 次（故障注入/泄漏）
// ============================================================================

import { createHost } from "./host.mjs"

let passed = 0
let failed = 0

// 比较 actual 和 expected 是否一样。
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

// 造一个全新的宿主，并 define 好三个测试插件：
//   engine  ：提供 engine 服务，每帧给船加速
//   move    ：每帧按船自己的速度移动
//   monitor ：依赖 engine 服务，启动/清理时往 events 里记一笔
// events 是数组，宿主外面用来观察副作用的顺序。
function makeShip() {
  const host = createHost()
  const events = []

  host.define("engine", {
    inject: [],
    apply(ctx, config) {
      const engine = { thrust: config.thrust }
      ctx.provide("engine", engine)

      ctx.onTick((simulation) => {
        simulation.velocity = simulation.velocity + engine.thrust
      })

      ctx.effect(() => {
        events.push("engine 开始")
        return () => events.push("engine 清理")
      })
    },
  })

  host.define("move", {
    inject: [],
    apply(ctx) {
      ctx.onTick((simulation) => {
        simulation.x = simulation.x + simulation.velocity
        simulation.tick = simulation.tick + 1
      })

      ctx.effect(() => {
        events.push("move 开始")
        return () => events.push("move 清理")
      })
    },
  })

  host.define("monitor", {
    inject: ["engine"],
    apply(ctx) {
      ctx.effect(() => {
        events.push("monitor 开始，thrust=" + ctx.engine.thrust)
        return () => events.push("monitor 清理")
      })
    },
  })

  return { host, events }
}


// ============================================================================
// 1. 行为场景：依赖、启动、加速、惯性、重新装回
// ============================================================================
console.log("\n[1] 行为场景")

const { host, events } = makeShip()

// 先装 move（不依赖任何东西）和 monitor（依赖 engine，但 engine 还没出现）。
host.install("move")
host.install("monitor")

// 外部能观察到：move 启动了；monitor 还没启动（events 里没有它）。
check("monitor 在 engine 出现前没有启动", events.includes("monitor 开始，thrust=5"), false)

// 装 engine（thrust=5）。
host.install("engine", { thrust: 5 })

// monitor 现在应该已经启动，并且从服务里读到了 thrust=5。
check("engine 出现后 monitor 启动了", events.includes("monitor 开始，thrust=5"), true)

// 走两帧。
host.step()
check("第 1 帧：加速 5、移动 5、tick 1", host.simulation, { tick: 1, x: 5, velocity: 5 })
host.step()
check("第 2 帧：加速 5、移动 10、tick 2", host.simulation, { tick: 2, x: 15, velocity: 10 })

// 拆 engine。拆的这一刻 simulation 应该保持原样。
events.length = 0
host.remove("engine")

check("拆 engine 这一刻 simulation 不变", host.simulation, { tick: 2, x: 15, velocity: 10 })
check("engine 服务没了", host.get("engine"), undefined)
check("依赖 engine 的 monitor 先清理，engine 后清理", events, ["monitor 清理", "engine 清理"])

// 拆掉 engine 后再走一帧：没有加速，但 move 照常按 velocity=10 走（惯性）。
host.step()
check("拆 engine 后靠惯性继续走", host.simulation, { tick: 3, x: 25, velocity: 10 })

// 装新 engine（thrust=10）。
events.length = 0
host.install("engine", { thrust: 10 })

check("新 engine 的 thrust=10 注入给 monitor", events.includes("monitor 开始，thrust=10"), true)
check("旧 engine 的 thrust=5 没有留下来", events.includes("monitor 开始，thrust=5"), false)

// 再走一帧：新 engine 加速 10，move 用新速度移动。
// 规则顺序仍是 engine 先、move 后 → velocity 10+10=20，x 25+20=45，tick 4。
host.step()
check("重装后：先加速到 20，再移动到 45", host.simulation, { tick: 4, x: 45, velocity: 20 })


// ============================================================================
// 2. 安装顺序无关性：engine / move / monitor 的 6 种安装顺序
// ============================================================================
console.log("\n[2] 安装顺序无关性（6 种顺序）")

const orders = [
  ["engine", "move", "monitor"],
  ["engine", "monitor", "move"],
  ["move", "engine", "monitor"],
  ["move", "monitor", "engine"],
  ["monitor", "engine", "move"],
  ["monitor", "move", "engine"],
]

for (const order of orders) {
  const { host: h } = makeShip()

  for (const name of order) {
    if (name === "engine") {
      h.install(name, { thrust: 5 })
    } else {
      h.install(name)
    }
  }

  h.step()
  h.step()
  h.step()

  // 3 帧后：velocity = 5*3 = 15；x = 5 + 10 + 15 = 30；tick = 3。
  check("安装顺序 " + order.join(" → "), h.simulation, { tick: 3, x: 30, velocity: 15 })
}


// ============================================================================
// 3. 疲劳测试：反复装拆同一个插件 50 次，看资源/规则/服务有没有泄漏
// ============================================================================
console.log("\n[3] 疲劳测试：50 次装拆")

const host3 = createHost()

let openResources = 0 // 当前还开着的资源（effect 的 setup 加一，清理减一）

host3.define("ticker", {
  inject: [],
  apply(ctx) {
    openResources += 1
    ctx.provide("ticker", { open: true })
    ctx.onTick((simulation) => {
      simulation.tick = simulation.tick + 1
    })
    ctx.effect(() => {
      return () => {
        openResources -= 1
      }
    })
  },
})

for (let i = 0; i < 50; i++) {
  host3.install("ticker")
  host3.remove("ticker")
}

check("装拆 50 次后，资源数回到 0", openResources, 0)
check("装拆 50 次后，服务不存在", host3.get("ticker"), undefined)

// 再走一帧：如果还有残留的 tick 规则，simulation.tick 会变成 1。
host3.step()
check("装拆 50 次后，没有残留的 tick 规则", host3.simulation, { tick: 0, x: 0, velocity: 0 })


// ============================================================================
// 4. 故障注入：反复安装一个必然失败的插件 30 次
// ============================================================================
console.log("\n[4] 故障注入：30 次安装失败")

const host4 = createHost()

let goodStarts = 0
let goodStops = 0
let openBadResources = 0
let needsBadStarts = 0

// good：一个正常插件，每帧把 x 加 1
host4.define("good", {
  inject: [],
  apply(ctx) {
    ctx.onTick((simulation) => {
      simulation.x = simulation.x + 1
    })
    ctx.effect(() => {
      goodStarts += 1
      return () => {
        goodStops += 1
      }
    })
  },
})

// bad：提供 badService、登记一条会改 tick 的规则、登记两个 effect，然后抛错
host4.define("bad", {
  inject: [],
  apply(ctx) {
    ctx.provide("badService", { ok: true })
    ctx.onTick((simulation) => {
      simulation.tick = simulation.tick + 100
    })
    ctx.effect(() => {
      openBadResources += 1
      return () => {
        openBadResources -= 1
      }
    })
    ctx.effect(() => {
      openBadResources += 1
      return () => {
        openBadResources -= 1
      }
    })
    throw new Error("bad install")
  },
})

// needsBad：依赖 badService，看 bad 失败后它会不会错误启动
host4.define("needsBad", {
  inject: ["badService"],
  apply(ctx) {
    ctx.effect(() => {
      needsBadStarts += 1
      return () => {
        needsBadStarts -= 1
      }
    })
  },
})

host4.install("good")
host4.install("needsBad")

for (let i = 0; i < 30; i++) {
  host4.install("bad")
}

check("30 次失败安装后，坏插件的资源数回到 0", openBadResources, 0)
check("30 次失败安装后，坏服务不存在", host4.get("badService"), undefined)
check("依赖坏服务的插件从未启动", needsBadStarts, 0)
check("好插件只启动了一次", goodStarts, 1)

// 走一帧：good 的规则应该还在跑（x: 0 → 1）；bad 的规则不能留下（tick 应该还是 0）。
host4.step()
check("失败安装没留下规则，好插件照常工作", host4.simulation, { tick: 0, x: 1, velocity: 0 })

// 拆掉 good：清理函数执行，规则也应该停。
host4.remove("good")
check("good 的清理函数执行了一次", goodStops, 1)
host4.step()
check("good 拆掉后规则停止", host4.simulation, { tick: 0, x: 1, velocity: 0 })


// ============================================================================
// 汇总
// ============================================================================
console.log("")
console.log(`结果：${passed} 通过，${failed} 失败`)
if (failed > 0) {
  process.exitCode = 1
}
