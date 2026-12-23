// ============================================================================
// 根实验 0（root0.mjs）
//
// 问的是：一艘船最少由什么组成？
// 这次的假设是：
//   状态 world（纯数据） + 规则函数（改 world） + 时间步 step（按顺序跑规则）。
//
// 运行：node root0.mjs
//
// 演示顺序：
//   走 3 帧 → 拿掉 engine 只 move 两次 → 换 engine2 走一帧 →
//   JSON 快照、副本、恢复 → 让 bad 改一半再抛错，看状态留下没有。
// ============================================================================

// ---------- 规则 1：engine ----------
// 参数 thisWorld：传进来的那份 world 对象。
// 这里把它的 speed 改成 5。
// 说明：对象是“引用”，所以这里改的就是外面那个 world，不是副本。
function engine(thisWorld) {
    thisWorld.speed = 5 // 点号 . 取对象里的属性；= 5 把它改成数字 5
}

// ---------- 规则 2：move ----------
// 按当前速度移动，帧数加 1。
function move(thisWorld) {
    // 新 x = 旧 x + 当前速度
    thisWorld.x = thisWorld.x + thisWorld.speed
    // 新 tick = 旧 tick + 1（走完一帧）
    thisWorld.tick = thisWorld.tick + 1
}

// ---------- 一帧：step ----------
// 先跑 engine，再跑 move。这个先后顺序就是“规则的顺序”。
function step(thisWorld) {
    engine(thisWorld) // 第 1 步：engine 决定速度
    move(thisWorld)   // 第 2 步：move 按速度移动
}

// ---------- 另一个引擎：engine2 ----------
// 和 engine 一样是一条规则，只是把速度设成 10。
function engine2(thisWorld) {
    thisWorld.speed = 10
}

// ---------- 一个会出错的规则：bad ----------
function bad(thisWorld) {
    // 先把 x 改成 999。注意：这一步已经真的改了 world。
    thisWorld.x = 999

    // throw new Error("boom")：抛出一个错误，里面写着 "boom"。
    // 这行之后的代码不会执行，程序会跳到最近的 catch。
    throw new Error("boom")
}

// ---------- 初始状态：一份纯数据 ----------
// let：声明一个变量，以后还能给它换一份新对象。
// {} 对象里：tick、x、speed 三项，刚开始都是数字 0。
let world = {
    tick: 0, // 已经走了几帧
    x: 0,    // 位置
    speed: 0 // 速度
}

console.log("起点:", world)

// ---------- 演示 1：走 3 帧 ----------
// for (let i = 0; i < 3; i++)：i 从 0 开始，每次加 1，只要 i < 3 就继续。
// 所以 i 会依次是 0、1、2，一共执行 3 次。
console.log("\n走 3 帧:")
for (let i = 0; i < 3; i++) {
    step(world)        // 走一帧：engine + move
    console.log(world) // 打印此刻的 world
}

// ---------- 演示 2：拿掉 engine，只调用 move 两次 ----------
// 注意：这里没有调用 engine()，但 world.speed 还是上一轮留下的 5。
// 所以 move 还是按 5 移动 —— 状态留在 world 里，不会因为不调用 engine 就消失。
console.log("\n拿掉 engine，只调用 move 两次:")
move(world)
console.log(world)
move(world)
console.log(world)

// ---------- 演示 3：换 engine2 走一帧 ----------
// engine2 把速度改成 10；再 move，就按 10 走了。
console.log("\n换 engine2（speed=10），走一帧:")
engine2(world)
move(world)
console.log(world)

// ---------- 演示 4：JSON 快照、副本、恢复 ----------
console.log("\n快照:")

// JSON.stringify(world)：把 world 对象变成一段字符串。
// 字符串内容就是现在的数据，比如 {"tick":6,"x":35,"speed":10}。
// 存进变量 snapshot；这一步只是“抄了一份文字”，还没有改 world。
let snapshot = JSON.stringify(world)
console.log("JSON 字符串:", snapshot)

// JSON.parse(snapshot)：把字符串变回一个新的对象。
// 就像一个副本；copy 和 world 是两个不同的对象。
let copy = JSON.parse(snapshot)

// 改副本的 x：只改 copy，不会改到 world。
copy.x = 123
console.log("改 JSON 副本 copy.x = 123 后，world 还是:", world)

// 故意改原对象 world 的 x，看看世界被改坏。
world.x = 999
console.log("故意改 world.x = 999 后:", world)

// 用快照恢复：把 world 这个变量重新指向一份从 snapshot 解析出来的新对象。
// 原来那个被改坏的旧对象不再被 world 使用。
world = JSON.parse(snapshot)
console.log("用快照恢复后:", world)

// 再走一帧，看能不能接着走。
step(world)
console.log("恢复后再走一帧:", world)

// ---------- 演示 5：规则中途失败 ----------
console.log("\n规则中途失败:")

// 先存一份“出错前”的字符串快照，等会儿对比。
let beforeBad = JSON.stringify(world)

// try { ... }：尝试执行里面的代码；如果抛错，就跳到 catch。
// catch (e) { ... }：接住被抛出的错误，e 就是那个 Error 对象。
try {
    bad(world) // 它先把 x 改成 999，再 throw
} catch (e) {
    // e.message 是错误里写得说明文字，这里就是 "boom"。
    console.log("接住错误:", e.message)
}

// 关键观察：catch 之后 x 还是 999，因为 catch 只是接住错误，不会把数据改回去。
console.log("catch 之后的 world:", world)
console.log("抛错前的快照:", beforeBad)
