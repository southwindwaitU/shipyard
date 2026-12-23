// ============================================================================
// 依赖实验（dependencies.mjs）
//
// 这个文件要回答：
//   一个插件说“我需要 engine 服务”。如果 engine 还没装上，或者被拆掉了，会怎样？
//
// 先记住两个状态词：
//   PENDING（等待中）：它需要的服务还没齐，先不启动。
//   ACTIVE （运行中）：它需要的服务齐了，已经启动。
//
// 运行：node dependencies.mjs
//
// 参考的 DSH / Cordis 位置：
//   vendor/cordis/src/fiber.ts 的 _checkImpl / _refresh / _setEpoch / _unload
//   vendor/cordis/src/reflect.ts 的 provide / notify
// ============================================================================


// ---------- 三张表 ----------
// {} 是空对象，可以想成一排带名字的抽屉：表名["名字"] = 东西。

// defs：插件说明书。插件名 → { inject: 需要哪些服务, apply: 装上时做什么 }
const defs = {}

// installed：这次装上的插件。插件名 → 安装记录（状态、清理函数、它提供的服务）
const installed = {}

// services：现在能用的服务。服务名 → 服务的值（比如 { thrust: 5 }）
const services = {}


// ---------- 1. 登记一张插件说明书 ----------
// 参数 name：插件名（字符串）
// 参数 def ：说明书对象 { inject, apply }
function define(name, def) {
  defs[name] = def // 把说明书放进 defs 表，用插件名当钥匙
}


// ---------- 2. 这个插件需要的服务都齐了吗？ ----------
// 参数 inst：一次安装记录；inst.def 是它的说明书
// 返回 true = 都齐了；false = 还缺
function allReady(inst) {
  // for...of：把数组里的每个值依次拿出来，放到 name 里。
  // 例如 inject 是 ["engine"]，那 name 就是 "engine"。
  for (const name of inst.def.inject) {
    // name in services：检查 services 里有没有 name 这个键。
    // 前面加 ! 表示“没有”。没有，就立刻返回 false（不等了）。
    if (!(name in services)) return false
  }
  // 循环走完都没缺，就是都齐了。
  return true
}


// ---------- 3. 真正启动一个插件 ----------
// 参数 inst：要启动的那次安装记录
function load(inst) {
  // 先把状态改成“运行中”。
  inst.state = "ACTIVE"

  // 造一个 ctx 对象交给插件。
  // ctx 就是“宿主给插件的一盒工具”。
  // 这里只有两个工具：provide（提供服务）和 effect（登记清理）。
  const ctx = {
    // 作用：提供一个服务，让别的插件能 inject 它。
    // 参数 name：服务名；参数 value：服务的值
    provide(name, value) {
      // 放进 services 表：以后别人按 name 就能拿到 value
      services[name] = value
      // 记在“本次安装提供了哪些服务”的清单里（push = 放到数组末尾）
      inst.provided.push(name)
    },

    // 作用：登记一个 effect（装上时做设置，卸下时做清理）。
    // 参数 setup：一个函数；它的返回值必须是个“清理函数”。
    effect(setup) {
      // setup() 后面有括号，表示“现在就调用 setup 这个函数”。
      // 它返回的清理函数被 push 到 inst.cleanups 的末尾，等卸载时再用。
      inst.cleanups.push(setup())
    },
  }

  // 把注入的服务放到 ctx 上，让插件直接写 ctx.engine 就能用。
  // 举例：inject 是 ["engine"] → ctx.engine = services.engine = { thrust: 5 }
  for (const name of inst.def.inject) {
    ctx[name] = services[name]
  }

  // 调用说明书里的 apply 函数：插件从这里开始正式干活。
  // ctx 是工具盒；inst.config 是装它时传进来的配置（例如 { thrust: 5 }）。
  inst.def.apply(ctx, inst.config)

  // 只是打印给屏幕看，不是逻辑的一部分。
  console.log(`  → ${inst.name} 进入 ACTIVE`)
}


// ---------- 4. 把“能启动的”插件都启动起来 ----------
// 为什么要循环？因为 A 启动后可能提供了服务，B 就跟着能启动了。
// 所以扫一遍再扫一遍，直到这一轮没有任何新启动的插件为止。
function refresh() {
  // 标记：这一轮有没有新启动的插件。先假设没有。
  let changed = true

  // 只要上一轮有变化，就再来一轮。
  while (changed) {
    changed = false // 新一轮开始，先假设没变化

    // for...in：把对象里的每个“键”拿出来，放到 name 里。
    // installed 的键就是插件名："move"、"engine" ...
    for (const name in installed) {
      const inst = installed[name] // 按名字取出这次安装记录

      // 两个条件都满足才启动：
      //   inst.state === "PENDING"：它还在等待启动
      //   allReady(inst)：它 inject 的服务现在全齐了
      if (inst.state === "PENDING" && allReady(inst)) {
        load(inst) // 启动它！
        changed = true // 这一轮有变化，所以还要再扫一轮
      }
    }
  }
}


// ---------- 5. 安装一个插件 ----------
// 参数 name：插件名（必须先在 define 里说明过）
// 参数 config：配置对象，例如 { thrust: 5 }；没有传就是 undefined
function install(name, config) {
  // 在 installed 表里按名字放一条新的安装记录。
  // 对象里写 `name,` 就等于 `name: name,`（变量名和属性名相同时可以简写）。
  installed[name] = {
    name,
    def: defs[name],   // 从 defs 表里取出插件说明书
    config,            // 装载时传的配置
    state: "PENDING",  // 新装上的插件先放到“等待”状态，能不能启动交给 refresh 决定
    cleanups: [],      // 空数组：以后往这里面放清理函数
    provided: [],      // 空数组：以后记录它提供了哪些服务
  }

  // 装完立刻检查：有依赖齐了的就启动（也可能暂时都启动不了）。
  refresh()
}


// ---------- 6. 找出“依赖它”的插件 ----------
// 参数 inst：一个正在运行的插件
// 返回：list 数组，里面是所有“正在运行、并且需要 inst 提供的某个服务”的插件
function dependentsOf(inst) {
  const list = []

  // 检查每一个已安装的插件
  for (const name in installed) {
    const other = installed[name]

    // 没在运行（PENDING）的插件不用管：它本来就没跑，谈不上“要停”。
    // continue = 跳过本轮剩下的代码，直接看下一个。
    if (other.state !== "ACTIVE") continue

    // 看看 other 需要的每个服务（other.def.inject 是一个数组）
    for (const need of other.def.inject) {
      // includes：数组里有没有这一项？
      // inst.provided.includes(need) 就是问：
      // “other 需要的这个服务，是不是 inst 提供的？”
      if (inst.provided.includes(need)) {
        list.push(other) // 是的话，other 就是依赖者，记进名单
        break // 已经确认依赖了，不用再看 other 需要的其他服务（跳出里层循环）
      }
    }
  }
  return list
}


// ---------- 7. 卸载一个正在运行的插件 ----------
// 参数 inst：要卸载的安装记录
function unload(inst) {
  // 第一步：先停掉所有依赖它的插件。
  for (const dep of dependentsOf(inst)) {
    console.log(`  ${inst.name} 要走了，先通知依赖它的 ${dep.name}`)
    dep.state = "PENDING" // 依赖者先变回“等待”
    unload(dep) // 再递归卸载依赖者自己（先清它的 effect 等）
  }

  // 第二步：执行 inst 自己登记的清理函数。
  // 从数组末尾 pop（取出并删除最后一个）——和 core.mjs 一样是“栈”。
  // 后登记的清理函数先执行。
  while (inst.cleanups.length > 0) {
    const cleanup = inst.cleanups.pop()
    cleanup() // 调用这个清理函数
  }

  // 第三步：等依赖它的插件都停完了，才注销它的服务。
  for (const name of inst.provided) {
    delete services[name] // delete：把 services 里这一项删掉
    console.log(`  [${inst.name}] 注销服务 ${name}`)
  }
  inst.provided = [] // 清空“我提供了哪些服务”的记录
}


// ---------- 8. 拆掉一个插件 ----------
// 参数 name：插件名
function remove(name) {
  const inst = installed[name]
  if (!inst) return // 根本没装过这个名字，就什么都不做

  delete installed[name] // 先把它从“已安装表”里拿掉，防止 refresh 又把它启动
  unload(inst) // 卸载它（会先停依赖者）
  refresh() // 再看一遍：有没有别的 PENDING 插件现在能启动了
}


// ============================================================================
// 演示
// ============================================================================

// 先 define 两张说明书。

// 第一个插件：engine。
// - inject: [] 表示它不依赖任何服务。
// - apply(ctx, config)：装上时运行；config 里有 thrust。
define("engine", {
  inject: [],
  apply(ctx, config) {
    console.log(`  engine 启动：提供 engine 服务（thrust = ${config.thrust}）`)

    // 提供 engine 服务，值是对象 { thrust: 配置里的 thrust }。
    ctx.provide("engine", { thrust: config.thrust })

    // 登记一个清理 effect：装上时不做事情，只交出清理函数。
    // 这个箭头函数被 ctx.effect 立刻调用；它 return 的那个函数留到卸载时调用。
    ctx.effect(() => {
      return () => {
        console.log("  engine 清理完毕")
      }
    })
  },
})

// 第二个插件：move。
// - inject: ["engine"] 表示它必须等 engine 服务出现才能启动。
// - apply(ctx)：启动时读 ctx.engine（宿主已经把它放好了）。
define("move", {
  inject: ["engine"],
  apply(ctx) {
    ctx.effect(() => {
      // 这个函数在“装上时”跑一次。
      console.log(`  move 启动：读到 engine.thrust = ${ctx.engine.thrust}`)

      // 返回“卸下时”跑的清理函数：它现在只是被返回，还不会执行。
      return () => console.log("  move 停止（清理 effect）")
    })
  },
})

// 现在按下面的顺序操作，看看每一步发生什么。

console.log("1) 先装 move（engine 还没出现）")
install("move") // move 要 engine 服务，现在没有，所以保持 PENDING
console.log("   move 的状态:", installed.move.state)

console.log("2) 装 engine（thrust = 5）")
install("engine", { thrust: 5 }) // 装上 engine → 提供 engine 服务 → move 自动启动
console.log("   move 的状态:", installed.move.state)

console.log("3) 拆掉 engine")
remove("engine") // 先让 move 停下，再清 engine，最后注销 engine 服务
console.log("   move 的状态:", installed.move.state)

console.log("4) 装新 engine（thrust = 10）")
install("engine", { thrust: 10 }) // 新 engine 提供新服务 → move 自动重新启动
console.log("   move 的状态:", installed.move.state)
