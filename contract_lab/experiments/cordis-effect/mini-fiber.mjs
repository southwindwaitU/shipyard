// 一个最小化的 Cordis 式 Fiber（生命周期句柄）。
// 只保留核心动作：effect 登记设置/清理，dispose 执行清理。
// 参考：DSH 的 vendor/cordis/src/fiber.ts 里的 effect() 和 _unload()。

export function createFiber(name = "fiber") {
  const disposers = []
  let disposed = false

  return {
    name,

    // setup 立刻执行一次；它返回的函数（disposer）会被记下来，
    // 等到 dispose() 时再调用。
    effect(setup) {
      if (disposed) {
        throw new Error(`${name} 已经卸载，不能再登记 effect`)
      }
      const disposer = setup()
      if (typeof disposer === "function") {
        disposers.push(disposer)
      }
      return disposer
    },

    async dispose() {
      if (disposed) return
      disposed = true
      // 后登记的清理函数先执行：倒着走。
      for (let i = disposers.length - 1; i >= 0; i--) {
        await disposers[i]()
      }
      disposers.length = 0
    },
  }
}
