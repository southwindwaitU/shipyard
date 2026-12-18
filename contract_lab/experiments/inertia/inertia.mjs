// 惯性实验：船自己的状态（tick、x、velocity）归 world；
// engine 自己的推力（thrust）归 engine 服务。拆 engine 后看会发生什么。

const world = { tick: 0, x: 0, velocity: 0 }
const services = {}

function installEngine(thrust) {
  const engine = { thrust } // thrust 是 engine 自己的状态
  services.engine = engine // 登记 engine 服务
  console.log("装上 engine，thrust =", thrust)

  return function uninstallEngine() {
    delete services.engine
    console.log("拆下 engine，engine 服务没了")
  }
}

function engineRule(world) {
  const engine = services.engine
  if (!engine) {
    console.log("engineRule：缺 engine，等待中")
    return
  }
  world.velocity = world.velocity + engine.thrust
}

function move(world) {
  world.x = world.x + world.velocity
  world.tick = world.tick + 1
}

function step(world) {
  engineRule(world)
  move(world)
  console.log("step 后 world:", world)
}

console.log("初始 world:", world)

let uninstallEngine = installEngine(5)
step(world)
step(world)
console.log("拆 engine 前 world:", world)

uninstallEngine()
console.log("拆 engine 后 world:", world)
console.log("拆 engine 后 services.engine:", services.engine)
step(world)
step(world)

uninstallEngine = installEngine(10)
step(world)
