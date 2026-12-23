# ship_core/ · ship 的第一个 Rust crate（骨架）

日期：2026-12-23

## 这是什么

Rust 里一个“包 / 库”的单位叫 **crate**（字面意思“板条箱”）。这个目录就是一个 crate，名字叫 `ship_core`。

- 构建 / 测试工具：**Cargo**（`cargo check`、`cargo test`）
- 配置文件：`Cargo.toml`
- 库源码入口：`src/lib.rs`
- 多个 crate 放在一起叫 **workspace**（现在只有一个 crate，用不到）

目前只有骨架，**Rust 代码后面再补**。

## 目标

把 [contract_lab/behavior/](../contract_lab/behavior/README.md) 里验证过的 JS 小宿主行为搬到 Rust：

- 船的状态：`World { tick, x, velocity }`
- 插件：`define` / `install` / `remove` / `step`
- 依赖 `inject`，状态 `PENDING` / `ACTIVE` / `FAILED`
- effect 清理、安装失败只撤回本次登记
- tick 顺序、依赖者先停、服务回来自动重载
- 世界状态由宿主保存，卸载插件不回滚

行为规格见 [contract_lab/behavior/README.md](../contract_lab/behavior/README.md)，
已有的 JS 断言见 [contract_lab/behavior/check.mjs](../contract_lab/behavior/check.mjs)。

## 本机情况

建这个骨架时，本机还没有安装 `cargo` / `rustc`（命令找不到）。
后面要先安装 Rust 工具链（rustup），再运行 `cargo test`。

## 后面要补的

- `src/lib.rs` 里的 `World`、`Host` 等实现
- `tests/` 下的行为测试（对应 JS 的 `check.mjs`）
- 等行为稳定后再进入 WASM 安全热插拔
