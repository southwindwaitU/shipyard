// 根实验 0：状态、规则、tick

function engine(thisWorld) {
    thisWorld.speed = 5
}

function move(thisWorld) {
    thisWorld.x = thisWorld.x + thisWorld.speed
    thisWorld.tick = thisWorld.tick + 1
}

function step(thisWorld) {
    engine(thisWorld)
    move(thisWorld)
}

function engine2(thisWorld) {
    thisWorld.speed = 10
}

function bad(thisWorld) {
    thisWorld.x = 999
    throw new Error("boom")
}

let world = {
    tick: 0,
    x: 0,
    speed: 0
}

console.log("起点:", world)

console.log("\n走 3 帧:")
for (let i = 0; i < 3; i++) {
    step(world)
    console.log(world)
}

console.log("\n拿掉 engine，只调用 move 两次:")
move(world)
console.log(world)
move(world)
console.log(world)

console.log("\n换 engine2（speed=10），走一帧:")
engine2(world)
move(world)
console.log(world)

console.log("\n快照:")
let snapshot = JSON.stringify(world)
console.log("JSON 字符串:", snapshot)

let copy = JSON.parse(snapshot)
copy.x = 123
console.log("改 JSON 副本 copy.x = 123 后，world 还是:", world)

world.x = 999
console.log("故意改 world.x = 999 后:", world)

world = JSON.parse(snapshot)
console.log("用快照恢复后:", world)

step(world)
console.log("恢复后再走一帧:", world)

console.log("\n规则中途失败:")
let beforeBad = JSON.stringify(world)
try {
    bad(world)
} catch (e) {
    console.log("接住错误:", e.message)
}
console.log("catch 之后的 world:", world)
console.log("抛错前的快照:", beforeBad)
