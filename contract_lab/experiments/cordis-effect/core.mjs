// ============================================================================
// Cordis 核心动作的最小读本（core.mjs）
//
// 这个文件只做两件事：
//   1. effect(setup)：马上执行 setup（装上时做的事），并把 setup 返回的“清理函数”记住。
//   2. dispose()：把记住的清理函数从最后一个开始，挨个调用（卸下时收尾）。
//
// 运行：node core.mjs
// 大约 0.7 秒后它会自己卸载，并停掉那个每 0.2 秒打印 tick 的定时器。
// ============================================================================

// ---------- 一、清理清单 ----------
// [] 是空数组，可以当成一摞盘子：后面 push 放盘子，pop 从最上面拿走。
// 这里专门放“清理函数”，每一个都是以后要调用的函数。
const cleanups = []

// ---------- 二、effect：登记“装上做什么 + 卸下怎么清” ----------
// 参数 setup：外面传进来的一个函数。
// 调用方式：effect(() => { ...; return () => { ... } })
function effect(setup) {
  // setup() 有括号 = 现在立刻执行 setup 这个函数。
  // 它 return 出来的东西是一个函数（清理办法），存进变量 cleanup。
  const cleanup = setup()

  // push：把这个清理函数放到数组的最后面（栈顶）。
  cleanups.push(cleanup)
}

// ---------- 三、dispose：把清理函数倒着调用一遍 ----------
function dispose() {
  // 只要数组里还有东西（length > 0），就一直循环。
  while (cleanups.length > 0) {
    // pop()：把数组最后一个拿出来，同时把它从数组里删掉。
    // 所以先登记的函数会在数组底部，最后才会被拿出来调用（后进先出）。
    const cleanup = cleanups.pop()

    // 调用这个清理函数。cleanup 本身是一个函数，所以后面要加括号 ()。
    cleanup()
  }
}

// ---------- 四、演示：装一个定时器，然后卸载 ----------

// 调用 effect，传入一个“设置函数”。
// 这个设置函数会被 effect 立刻调用。
effect(() => {
  // 下面这些是“装上时”立刻做的事。

  console.log("插件装上")

  // setInterval(要重复执行的函数, 毫秒数)：
  // 每隔 200 毫秒调用一次前面的函数。
  // 返回值是一个编号，存进 timer，以后取消时要用。
  const timer = setInterval(() => console.log("tick"), 200)

  // return 一个函数，这是“清理办法”：
  // 现在不执行，等 dispose() 时由 cleanups.pop() 拿出来调用。
  return () => {
    clearInterval(timer) // 用编号把刚才的定时器停掉
    console.log("清理：定时器已停")
  }
})

// setTimeout(要执行的函数, 毫秒数)：等 700 毫秒后执行一次。
// 这里用它模拟“700 毫秒后有人来卸载”。
setTimeout(() => {
  console.log("开始卸载")
  dispose() // 调用上面写的 dispose：把清理函数倒着执行
  console.log("卸载完成")
}, 700)
