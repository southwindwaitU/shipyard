// ============================================================================
// 状态归属实验（owned-state.mjs）
//
// 要回答：拆掉 engine 后，speed 应该还在吗？它归谁？
//
// 这种实验里：
//   world    = 船自己的状态（宿主保存），一直留着
//   services = 服务表；services.engine 是 engine 这个部件提供的服务
//   engine 的 speed 放在 services.engine 里 → 归 engine，engine 拆了它也没了
//
// 运行：node owned-state.mjs
// ============================================================================

// 船本身的状态：tick（帧数）、x（位置）。
// const = 不能把这个变量换成另一个对象；但是对象里面的属性以后还能改。
const world = { tick: 0, x: 0 }

// 服务表：名字 → 部件提供的对象。
// 空对象 {} 就像一个空空的名字-东西抽屉。
const services = {}


// ---------- 装一个 engine ----------
// 参数 speed：这个 engine 的速度，比如 5。
// 返回值：一个函数；调用它就把这个 engine 拆掉。
function installEngine(speed) {
  // { speed } 是对象简写，等价于 { speed: speed }。
  // 也就是：造一个对象，里面有一个属性 speed，值是参数 speed。
  const engine = { speed }

  // 把 engine 对象登记到服务表里，名字叫 "engine"。
  services.engine = engine

  console.log("装上 engine，speed =", speed)

  // return 一个函数：以后调用 uninstallEngine() 就执行这个函数。
  // 这个函数也叫“卸载函数”或“清理函数”。
  return function uninstallEngine() {
    // delete：把 services 里的 engine 这一项删掉（注销服务）。
    // 删掉之后，services.engine 就是 undefined（没有这个服务了）；
    // 没有别人引用 engine 对象后，它和它的 speed 就一起被丢掉了。
    delete services.engine

    console.log("拆下 engine，engine 服务没了")
  }
}


// ---------- move 规则 ----------
// 参数 world：要改的那份船状态。
function move(world) {
  // 从服务表里拿 engine 服务。没有的话，它是 undefined。
  const engine = services.engine

  // if (!engine)：!engine 是“不是 truthy”，也就是“没有 engine”。
  if (!engine) {
    console.log("move：缺 engine，等待中")
    // return 会立刻结束 move，后面的代码不执行。
    // 所以没有 engine 时，move 什么都不改。
    return
  }

  // 有 engine：按 engine.speed 移动。
  world.x = world.x + engine.speed // 新 x = 旧 x + engine 的 speed
  world.tick = world.tick + 1      // 帧数加 1
}


// ---------- 走一帧 ----------
function step(world) {
  move(world) // 先让 move 按当前服务情况走一帧
  console.log("step 后 world:", world) // 打印结果
}


// ============================================================================
// 演示
// ============================================================================

// installEngine(5) 会：
//   1. 造一个 speed 是 5 的 engine 对象
//   2. 把它放进 services.engine
//   3. 返回 uninstallEngine 这个函数
// 把返回的函数存进变量 uninstallEngine，后面调用它就等于拆掉 engine。
let uninstallEngine = installEngine(5)

step(world) // 走一帧：x 变成 5，tick 变成 1
step(world) // 再走一帧：x 变成 10，tick 变成 2

// 调用卸载函数：拆除 engine。
uninstallEngine()

// 再走一帧：move 拿不到 engine，只打印“等待中”，world 保持 { tick: 2, x: 10 }。
step(world)

// 打印 services.engine，确认服务已经注销（显示 undefined）。
console.log("拆 engine 后 services.engine:", services.engine)

// 装一个新的 engine，speed 是 10。旧 engine 的 speed=5 已经不存在了。
uninstallEngine = installEngine(10)

step(world) // 走一帧：x = 10 + 10 = 20，tick = 3

// 最后再拆掉它。
uninstallEngine()
