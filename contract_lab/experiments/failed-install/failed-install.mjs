// ============================================================================
// 失败安装实验（failed-install.mjs）
//
// 问的是：如果插件装上时先登记了 effect（比如定时器），然后抛错，
//        会留下“装了一半”的东西吗？
//
// 这次的做法：
//   清单一律放在 cleanups 数组里（和 core.mjs 一样，是栈，后进先出）。
//   装每个插件前，先记下“清单现在有多长”（checkpoint）。
//   如果这次安装抛错，只把清单从末尾弹回 checkpoint —— 只撤回这次新加的。
//
// 注意：这个实验里没有 world。安装/卸载只是引擎登记表的事。
//
// 运行：node failed-install.mjs
// ============================================================================

// 待清理清单：数组，里面放的都是“清理函数”。
// 用 push 往末尾加，用 pop 从末尾取，所以像一摞盘子（栈）。
const cleanups = []


// ---------- effect：登记一个“装上做设置、卸下做清理”的东西 ----------
// 参数 setup：一个函数；它 return 的必须是清理函数。
function effect(setup) {
  // setup() 加括号 = 现在立刻执行 setup。
  // 它返回的清理函数被 push 到 cleanups 的末尾。
  cleanups.push(setup())
}


// ---------- 安装一个插件 ----------
// 参数 name   ：插件名字，只用来打印
// 参数 install：一个函数，里面写“这个插件装上时要做什么”
function installPlugin(name, install) {
  // cleanups.length 是数组现在有几项。
  // 记下来当 checkpoint（检查点）：装完之后如果出错，就退回到这个长度。
  const checkpoint = cleanups.length

  // try { ... }：试着执行里面的代码。
  // 如果里面 throw（抛错），就立刻跳到下面的 catch，try 里剩下的不执行。
  try {
    install() // 现在执行这个插件的安装函数

    // 没出错才会执行到这里。
    console.log(name, "安装成功")
  } catch (error) {
    // error 是接住的错误对象；error.message 是里面的说明文字。
    console.log(name, "安装失败：", error.message)

    // 只清理这次安装新增的清理函数：
    // 只要清单长度大于 checkpoint，就说明还有“这次新加的”没清。
    while (cleanups.length > checkpoint) {
      // pop()：取出数组最后一个清理函数，并从数组中删除它。
      const cleanup = cleanups.pop()

      // 调用这个清理函数。
      cleanup()
    }

    console.log(name, "本次登记的清理已撤回")
  }
}


// ---------- 装上“好插件” ----------
// installPlugin 的第二个参数是一个箭头函数（装上时执行）。
installPlugin("好插件", () => {
  // 它调用 effect，登记一个定时器：
  effect(() => {
    // setInterval(函数, 毫秒)：每隔 200 毫秒执行一次这个函数。
    // 返回值是一个编号，存进 timer；以后用 clearInterval(timer) 停掉它。
    const timer = setInterval(() => console.log("tick"), 200)

    // 返回清理函数：等卸载时调用，停掉上面的定时器。
    return () => {
      clearInterval(timer)
      console.log("好插件已清理")
    }
  })
})


// ---------- 装上“坏插件” ----------
// 它先登记一个 effect，然后立刻抛错。
installPlugin("坏插件", () => {
  effect(() => {
    // setTimeout(函数, 毫秒)：等 500 毫秒后执行一次这个函数。
    // 这是“坏插件登记的资源”；正常情况下 500ms 后会打印“不应该出现”。
    const timer = setTimeout(() => console.log("不应该出现"), 500)

    // 清理函数：卸载或失败撤回时调用，取消这个定时器。
    return () => {
      clearTimeout(timer)
      console.log("坏插件登记的资源已清理")
    }
  })

  // 这里抛错：安装失败。
  // 在 try 里的 catch 会接住它，并从 checkpoint 开始撤回本次登记的清理函数。
  throw new Error("装上时出错")
})


// ---------- 700 毫秒后：卸载还装着的插件（这里只剩好插件） ----------
setTimeout(() => {
  console.log("卸载剩余插件")

  // 只要还有清理函数，就 pop 出来调用。倒着清（后进先出）。
  while (cleanups.length > 0) {
    const cleanup = cleanups.pop()
    cleanup()
  }

  console.log("完成")
}, 700)
