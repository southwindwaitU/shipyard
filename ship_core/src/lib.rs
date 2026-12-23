//! ship_core —— ship 的第一个 Rust crate（目前只有骨架）。
//!
//! 目标：用 Rust 实现 `contract_lab/behavior/host.mjs` 里的行为：
//! - 一个船的世界状态：World { tick, x, velocity }
//! - 一个最小宿主：define / install / remove / step
//! - 插件：inject 依赖、服务、effect 清理、安装失败撤回
//! - 范围只到“引擎可插拔”；世界状态不回滚
//!
//! Rust 代码后面再补。

// TODO: 定义 World 结构体
// TODO: 定义 Host（插件定义、安装记录、服务表）
// TODO: 实现 define / install / remove / step
// TODO: 实现依赖的 PENDING / ACTIVE / FAILED
// TODO: 实现 effect 清理栈和安装失败撤回
