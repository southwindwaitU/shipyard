// Cordis 核心动作的最小读本：
// 1) effect(setup)：立刻执行 setup，并把 setup 返回的清理函数记下来
// 2) dispose()：从后往前调用记下的清理函数

const cleanups = [] // 待办清理清单

function effect(setup) {
  const cleanup = setup() // 马上做设置，拿回清理函数
  cleanups.push(cleanup)  // 记到清单末尾
}

function dispose() {
  while (cleanups.length > 0) {
    const cleanup = cleanups.pop() // pop：取出最后一个并把它从数组删掉
    cleanup()                      // 调用这个清理函数
  }
}

// ---- 一次清理演示 ----

effect(() => {
  console.log("插件装上")
  const timer = setInterval(() => console.log("tick"), 200)
  return () => {
    clearInterval(timer)
    console.log("清理：定时器已停")
  }
})

// 700 毫秒后卸载，触发上面的清理
setTimeout(() => {
  console.log("开始卸载")
  dispose()
  console.log("卸载完成")
}, 700)
