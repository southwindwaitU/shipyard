// 失败安装实验：插件装上时先登记了 effect，再抛错。
// 宿主只撤销这次安装新增的登记；其他插件继续运行，world 不参与。

const cleanups = [] // 清理清单（和 core.mjs 一样是栈）

function effect(setup) {
  cleanups.push(setup())
}

function installPlugin(name, install) {
  const checkpoint = cleanups.length // 记下这次安装前清单多长

  try {
    install()
    console.log(name, "安装成功")
  } catch (error) {
    console.log(name, "安装失败：", error.message)
    // 只清理这次安装新增的清理函数，从后往前
    while (cleanups.length > checkpoint) {
      const cleanup = cleanups.pop()
      cleanup()
    }
    console.log(name, "本次登记的清理已撤回")
  }
}

// 好插件：装上后每 200ms 打印一次 tick
installPlugin("好插件", () => {
  effect(() => {
    const timer = setInterval(() => console.log("tick"), 200)
    return () => {
      clearInterval(timer)
      console.log("好插件已清理")
    }
  })
})

// 坏插件：先登记一个定时器清理，再抛错
installPlugin("坏插件", () => {
  effect(() => {
    const timer = setTimeout(() => console.log("不应该出现"), 500)
    return () => {
      clearTimeout(timer)
      console.log("坏插件登记的资源已清理")
    }
  })
  throw new Error("装上时出错")
})

// 700ms 后卸载剩下还装着的插件（这里只有好插件）
setTimeout(() => {
  console.log("卸载剩余插件")
  while (cleanups.length > 0) {
    cleanups.pop()()
  }
  console.log("完成")
}, 700)
