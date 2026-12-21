// ============================================================================
// 惯性实验（inertia.mjs）
//
// 这次把两种“速度”分开：
//   world.velocity   = 船自己的速度（归船，拆 engine 后还在，所以船会继续滑行）
//   engine.thrust    = engine 自己的推力（归 engine，engine 拆了它就没了）
//
// engineRule：读过 engine 的推力，把它加到船的速度上（加速）。
// move      ：按船自己的速度移动位置。
//
// 运行：node inertia.mjs
// ============================================================================

// 船本身的状态：帧数 tick、位置 x、速度 velocity。
const world = { tick: 0, x: 0, velocity: 0 }

// 服务表：名字 → 部件提供的对象。
const services = {}


// ---------- 装一个 engine ----------
// 参数 thrust：这个 engine 的推力，比如 5。
// 返回值：一个卸载函数，调用它就拆掉 engine。
function installEngine(thrust) {
  // { thrust } 是简写，等价于 { thrust: thrust }。
  // 这个 thrust 是 engine 自己的状态，不属于 world。
  const engine = { thrust }

  // 登记 engine 服务：services.engine = { thrust: 5 } 这种。
  services.engine = engine

  console.log("装上 engine，thrust =", thrust)

  // 返回卸载函数：以后调用它就从服务表里删掉 engine。
  return function uninstallEngine() {
    delete services.engine // 注销服务；engine 对象和它的 thrust 一起失去引用
    console.log("拆下 engine，engine 服务没了")
  }
}


// ---------- 规则 1：engineRule ----------
// 有 engine 时：船的速度 += engine 的推力（这就是加速度）。
function engineRule(world) {
  // 从服务表里取 engine。
  const engine = services.engine

  // 没有 engine（undefined）就打印“等待中”，然后立刻 return。
  if (!engine) {
    console.log("engineRule：缺 engine，等待中")
    return
  }

  // 新 velocity = 旧 velocity + engine 的推力。
  // 注意：改的是 world.velocity（船自己的速度），不是 engine 的 thrust。
  world.velocity = world.velocity + engine.thrust
}


// ---------- 规则 2：move ----------
// 不管 engine 在不在，move 都用船自己的 velocity 移动。
function move(world) {
  world.x = world.x + world.velocity // 位置加上当前速度
  world.tick = world.tick + 1        // 过了一帧
}


// ---------- 一帧 ----------
function step(world) {
  engineRule(world) // 第 1 步：engine 规则（有 engine 才加速）
  move(world)       // 第 2 步：按船的速度移动
  console.log("step 后 world:", world)
}


// ============================================================================
// 演示
// ============================================================================

console.log("初始 world:", world)

// 装一个推力 5 的 engine；卸载函数存进 uninstallEngine。
let uninstallEngine = installEngine(5)

// 走两帧：
//   第 1 帧：velocity 0+5=5，x 0+5=5，tick 1
//   第 2 帧：velocity 5+5=10，x 5+10=15，tick 2
step(world)
step(world)

console.log("拆 engine 前 world:", world)

// 拆掉 engine：services.engine 被删除，engine 的 thrust 也没了。
// 但 world.velocity 还是 10（这是船自己的速度）。
uninstallEngine()

console.log("拆 engine 后 world:", world)
console.log("拆 engine 后 services.engine:", services.engine) // 打印 undefined，确认 engine 服务没了

// 没有 engine 的两帧：
// engineRule 缺 engine 只打印“等待中”，不动 velocity；
// move 照常用 velocity=10 移动：x 15→25→35，tick 3、4。
step(world)
step(world)

// 装一个新 engine，推力 10。
uninstallEngine = installEngine(10)

// 走一帧：
//   velocity 10+10=20，x 35+20=55，tick 5
step(world)
