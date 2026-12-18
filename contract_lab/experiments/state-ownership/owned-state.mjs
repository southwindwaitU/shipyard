// 状态归属实验：world 是船本身的状态（宿主所有）；speed 是 engine 自己的状态。
// engine 通过 services.engine 对外提供自己；move 要读 engine 服务。

const world = { tick: 0, x: 0 } // 船本身的状态，始终归宿主
const services = {}             // 服务表：名字 → 部件提供的对象

function installEngine(speed) {
  const engine = { speed } // speed 归 engine 这个部件
  services.engine = engine // 登记 engine 服务
  console.log("装上 engine，speed =", speed)

  return function uninstallEngine() {
    delete services.engine // 注销服务；engine 对象和 speed 失去引用
    console.log("拆下 engine，engine 服务没了")
  }
}

function move(world) {
  const engine = services.engine
  if (!engine) {
    console.log("move：缺 engine，等待中")
    return
  }
  world.x = world.x + engine.speed
  world.tick = world.tick + 1
}

function step(world) {
  move(world)
  console.log("step 后 world:", world)
}

let uninstallEngine = installEngine(5)
step(world)
step(world)

uninstallEngine()
step(world) // 缺 engine：world 保持不变
console.log("拆 engine 后 services.engine:", services.engine)

uninstallEngine = installEngine(10)
step(world)

uninstallEngine()
