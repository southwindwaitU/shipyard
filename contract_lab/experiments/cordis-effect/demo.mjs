// 照 Cordis 教程第 2 章的 heartbeat 例子，用我们自己的最小 Fiber 跑一遍。
import { createFiber } from "./mini-fiber.mjs"

const heartbeat = createFiber("heartbeat")

// effect 1：装上时启动定时器，卸下时停掉它。
heartbeat.effect(() => {
  console.log("heartbeat plugin loading")
  const timer = setInterval(() => console.log("tick"), 200)
  return () => {
    clearInterval(timer)
    console.log("heartbeat cleaned up")
  }
})

// effect 2：700 毫秒后触发卸载；返回的清理用于在提前卸载时取消这个定时。
heartbeat.effect(() => {
  const timer = setTimeout(async () => {
    await heartbeat.dispose()
    console.log("disposed")
  }, 700)
  return () => clearTimeout(timer)
})
