// ============================================================================
// host.mjs —— ship 的整合小宿主（行为级验证）
//
// 这个文件把前面六个研究实验合到一起：
//   simulation + 规则 + tick          （01-root / 04-inertia）
//   effect 登记 + 卸载清理       （02-effect）
//   安装失败只撤回本次登记       （05-failed-install）
//   服务 + inject 依赖           （06-dependencies）
//   船的状态归 simulation、engine 的状态归 engine 服务（03-state-ownership）
//
// 范围：只做“引擎的可插拔”；simulation 是船自己的数据，卸载插件不会回滚它。
//
// 用法（在 check.mjs 里能看到完整例子）：
//   const host = createHost()
//   host.define(name, { inject?, apply(ctx, config) })
//   host.install(name, config)
//   host.remove(name)
//   host.step()
//   host.stateOf(name)  → "PENDING" | "ACTIVE" | "FAILED" | "NOT_INSTALLED"
//   host.get(name)      → 当前服务值，没有就是 undefined
// ============================================================================

export function createHost() {
  // 船自己的状态。只有插件的 tick 规则会改它；
  // 卸载插件、安装失败都不会把它改回去。
  const simulation = { tick: 0, x: 0, velocity: 0 }

  // 插件说明书：插件名 → { inject, apply }。
  // 用 define 的先后顺序存；step 时也按这个顺序找规则。
  const defs = {}

  // 当前装着的插件：插件名 → 一份安装记录（状态、effect、提供的服务、规则）。
  const installed = {}

  // 当前能用的服务：服务名 → 值。
  const services = {}

  // --------------------------------------------------------------------------
  // 定义一个插件（先写说明书，还没装上）
  // --------------------------------------------------------------------------
  // 参数 name：插件名
  // 参数 def ：{ inject?, apply }；inject 可以省略（= 不依赖服务）
  function define(name, def) {
    defs[name] = {
      inject: def.inject || [], // 没写 inject 就当空数组
      apply: def.apply,         // 装上时执行的函数
    }
  }

  // --------------------------------------------------------------------------
  // 这个安装需要的服务现在都齐了吗？
  // --------------------------------------------------------------------------
  // 返回 true = 都齐了；false = 还缺
  function allReady(inst) {
    for (const name of inst.def.inject) {
      if (!(name in services)) return false
    }
    return true
  }

  // --------------------------------------------------------------------------
  // 清掉一份安装记录名下的所有东西
  // --------------------------------------------------------------------------
  // 调用的场合：安装失败时；卸载时。
  function cleanupInstance(inst) {
    // 1) 倒序执行它登记的清理函数（栈：后进先出）
    while (inst.cleanups.length > 0) {
      const cleanup = inst.cleanups.pop()
      cleanup()
    }

    // 2) 清空它登记的 tick 规则（之后 step 不会再调用它们）
    inst.rules.length = 0

    // 3) 注销它提供的服务
    for (const name of inst.provided) {
      delete services[name]
    }
    inst.provided.length = 0
  }

  // --------------------------------------------------------------------------
  // 启动一份安装记录
  // --------------------------------------------------------------------------
  // 返回 true = 启动成功；false = apply 抛错了，已撤回并标成 FAILED
  function load(inst) {
    // 宿主给插件的“工具盒”。
    // 插件在 apply(ctx, config) 里通过 ctx 使用下面三个函数。
    const ctx = {
      // 提供一个服务。别的插件 inject 了这个名字，就能拿到 value。
      provide(name, value) {
        services[name] = value
        inst.provided.push(name) // 记下“这次安装提供了哪些服务”
      },

      // 登记一个 effect：setup 立刻执行，setup 返回的清理函数留给卸载时调用。
      effect(setup) {
        inst.cleanups.push(setup())
      },

      // 登记一条 tick 规则：每次 host.step() 时被调用，参数是 simulation。
      onTick(rule) {
        inst.rules.push(rule)
      },
    }

    // 把注入的服务放到 ctx 上：
    // inject 是 ["engine"] 时，插件里就能写 ctx.engine。
    for (const name of inst.def.inject) {
      ctx[name] = services[name]
    }

    try {
      // 执行插件的 apply：插件从这里开始干活。
      inst.def.apply(ctx, inst.config)

      // 没抛错，安装成功。
      inst.state = "ACTIVE"
      return true
    } catch (error) {
      // apply 抛错了：这次安装已经登记的东西全部撤回
      // （清理函数、tick 规则、它提供的服务）。
      cleanupInstance(inst)

      // 标成失败。refresh 只会再尝试 PENDING 的插件，不会自动重试 FAILED。
      inst.state = "FAILED"
      inst.error = error
      return false
    }
  }

  // --------------------------------------------------------------------------
  // 把所有“现在能启动的”插件启动起来
  // --------------------------------------------------------------------------
  // 反复扫：一个插件启动后可能提供了新服务，别的 PENDING 插件就能跟着启动。
  function refresh() {
    let changed = true
    while (changed) {
      changed = false
      for (const name in installed) {
        const inst = installed[name]
        if (inst.state === "PENDING" && allReady(inst)) {
          const loaded = load(inst)
          if (loaded) changed = true
        }
      }
    }
  }

  // --------------------------------------------------------------------------
  // 安装一个插件
  // --------------------------------------------------------------------------
  // 参数 name：插件名（必须先用 define 定义过）
  // 参数 config：传给插件 apply 的配置，比如 { thrust: 5 }
  function install(name, config) {
    if (!defs[name]) {
      throw new Error(`没有定义过插件：${name}`)
    }

    // 同名插件已经装着：先完整拆掉旧的，再装新的（相当于换一块板）。
    if (installed[name]) {
      remove(name)
    }

    installed[name] = {
      name,
      def: defs[name],
      config,
      state: "PENDING", // 先等待，依赖齐了 refresh 会让它 ACTIVE
      cleanups: [],     // effect 登记下来的清理函数
      provided: [],     // 它提供了哪些服务
      rules: [],        // 它登记的 tick 规则
      error: undefined,
    }

    refresh()
  }

  // --------------------------------------------------------------------------
  // 找出“依赖这份安装”的插件
  // --------------------------------------------------------------------------
  // 正在 ACTIVE、并且 inject 了它提供的某个服务的插件，就是依赖者。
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

  // --------------------------------------------------------------------------
  // 卸载一份安装记录
  // --------------------------------------------------------------------------
  // 顺序：先让依赖它的插件停（递归），再清它自己的 effect / 规则 / 服务。
  function unload(inst) {
    for (const dep of dependentsOf(inst)) {
      dep.state = "PENDING"
      unload(dep)
    }
    cleanupInstance(inst)
  }

  // --------------------------------------------------------------------------
  // 拆掉一个插件
  // --------------------------------------------------------------------------
  function remove(name) {
    const inst = installed[name]
    if (!inst) return // 没装过这个名字

    delete installed[name] // 先从“已安装表”里删掉，避免被 refresh 重新启动
    unload(inst)           // 先停依赖者，再清自己
    refresh()              // 看看有没有别的 PENDING 插件现在能启动了
  }

  // --------------------------------------------------------------------------
  // 走一帧
  // --------------------------------------------------------------------------
  function step() {
    // 规则顺序：按 define 的顺序，找每个 ACTIVE 插件登记的规则依次执行。
    // 比如先 define engine、再 define move，那么每帧总是：
    //   1) engine 的规则（加推力到 velocity）
    //   2) move 的规则（按 velocity 移动）
    // 这个顺序不受“后来重装某一个插件”的影响。
    for (const name in defs) {
      const inst = installed[name]
      if (!inst || inst.state !== "ACTIVE") continue
      for (const rule of inst.rules) {
        rule(simulation)
      }
    }
  }

  // 给检查脚本用的查询接口。
  function stateOf(name) {
    const inst = installed[name]
    if (!inst) return "NOT_INSTALLED"
    return inst.state
  }

  function get(name) {
    return services[name]
  }

  return { simulation, define, install, remove, step, stateOf, get }
}
