// 依赖实验：插件用 inject 声明自己需要哪些服务。
// 缺服务 → 等待（PENDING）；服务出现 → 自动加载（ACTIVE）；
// 服务消失 → 依赖它的插件先卸载；服务回来 → 自动重新加载。
// 参照 DSH 的 Cordis：vendor/cordis/src/fiber.ts 的
// _checkImpl / _refresh / _setEpoch / _unload，以及 reflect.ts 的 provide / notify。

const defs = {}       // 插件名 → 定义（inject、apply）
const installed = {}  // 插件名 → 当前这次安装
const services = {}   // 服务名 → 值

function define(name, def) {
  defs[name] = def
}

// 注入的服务都到位了吗？
function allReady(inst) {
  for (const name of inst.def.inject) {
    if (!(name in services)) return false
  }
  return true
}

function load(inst) {
  inst.state = "ACTIVE"

  const ctx = {
    // 提供一个服务：别的插件 inject 这个名字就能用到
    provide(name, value) {
      services[name] = value
      inst.provided.push(name)
    },
    // 登记一个 effect：setup 立刻跑，返回的清理函数在卸载时跑
    effect(setup) {
      inst.cleanups.push(setup())
    },
  }

  // 把注入的服务放到 ctx 上：ctx.engine 就是 services.engine
  for (const name of inst.def.inject) {
    ctx[name] = services[name]
  }

  inst.def.apply(ctx, inst.config)
  console.log(`  → ${inst.name} 进入 ACTIVE`)
}

// 把能装的都装起来；缺服务的保持 PENDING
function refresh() {
  let changed = true
  while (changed) {
    changed = false
    for (const name in installed) {
      const inst = installed[name]
      if (inst.state === "PENDING" && allReady(inst)) {
        load(inst)
        changed = true
      }
    }
  }
}

function install(name, config) {
  installed[name] = {
    name,
    def: defs[name],
    config,
    state: "PENDING",
    cleanups: [],
    provided: [],
  }
  refresh()
}

// 正在运行、并且 inject 了 inst 提供的服务的插件
function dependentsOf(inst) {
  const list = []
  for (const name in installed) {
    const other = installed[name]
    if (other.state !== "ACTIVE") continue
    for (const need of other.def.inject) {
      if (inst.provided.includes(need)) {
        list.push(other)
        break
      }
    }
  }
  return list
}

// 卸载一个实例：先停依赖它的插件，再清自己的 effect，最后注销服务
function unload(inst) {
  for (const dep of dependentsOf(inst)) {
    console.log(`  ${inst.name} 要走了，先通知依赖它的 ${dep.name}`)
    dep.state = "PENDING"
    unload(dep)
  }

  // 清理函数倒序执行（和 core.mjs 一样，从数组末尾 pop）
  while (inst.cleanups.length > 0) {
    inst.cleanups.pop()()
  }

  // 依赖它的插件都卸载完了，才注销服务
  for (const name of inst.provided) {
    delete services[name]
    console.log(`  [${inst.name}] 注销服务 ${name}`)
  }
  inst.provided = []
}

function remove(name) {
  const inst = installed[name]
  if (!inst) return
  delete installed[name]
  unload(inst)
  refresh()
}

// ---------- 演示 ----------

define("engine", {
  inject: [],
  apply(ctx, config) {
    console.log(`  engine 启动：提供 engine 服务（thrust = ${config.thrust}）`)
    ctx.provide("engine", { thrust: config.thrust })
    ctx.effect(() => () => console.log("  engine 清理完毕"))
  },
})

define("move", {
  inject: ["engine"],
  apply(ctx) {
    ctx.effect(() => {
      console.log(`  move 启动：读到 engine.thrust = ${ctx.engine.thrust}`)
      return () => console.log("  move 停止（清理 effect）")
    })
  },
})

console.log("1) 先装 move（engine 还没出现）")
install("move")
console.log("   move 的状态:", installed.move.state)

console.log("2) 装 engine（thrust = 5）")
install("engine", { thrust: 5 })
console.log("   move 的状态:", installed.move.state)

console.log("3) 拆掉 engine")
remove("engine")
console.log("   move 的状态:", installed.move.state)

console.log("4) 装新 engine（thrust = 10）")
install("engine", { thrust: 10 })
console.log("   move 的状态:", installed.move.state)
