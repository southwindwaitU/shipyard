//! 原生插件：用 Rust 写、编译进 `ship_core`，但照样通过统一的 `PluginDef` 声明接入。
//!
//! 宿主里没有 `if name == "engine"` 这样的特殊逻辑；它只知道 `PluginDef`。
//!
//! 这里的 `native_plugins()` 就是“原生插件清单”：
//! `main.rs` 启动时把清单里的每个插件交给 `host.define(...)`。

use std::sync::Arc;

use crate::{Cleanup, PluginDef};

/// engine 服务：engine 插件自己的状态，放在它提供的服务里。
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct EngineService {
    pub thrust: i64,
}

/// engine 插件：提供 `engine` 服务；每帧把 `thrust` 加到船的 `velocity` 上。
pub fn engine_plugin() -> PluginDef {
    PluginDef::new("engine").on_apply(|ctx, config| {
        let thrust = config;

        // engine 自己的状态放在它提供的服务里。
        ctx.provide("engine", Arc::new(EngineService { thrust }));

        // 每帧加速：把 thrust 加到船自己的速度上。
        ctx.on_tick(move |simulation| {
            simulation.velocity += thrust;
        });

        // 登记一个清理 effect（这里只是打印）。
        ctx.effect(|| -> Cleanup {
            println!("  [engine] 装上");
            Box::new(|| println!("  [engine] 清理"))
        });

        Ok(())
    })
}

/// move 插件：不依赖 engine；每帧按船自己的 `velocity` 移动。
pub fn move_plugin() -> PluginDef {
    PluginDef::new("move").on_apply(|ctx, _config| {
        ctx.on_tick(|simulation| {
            simulation.x += simulation.velocity;
            simulation.tick += 1;
        });

        ctx.effect(|| -> Cleanup {
            println!("  [move] 装上");
            Box::new(|| println!("  [move] 清理"))
        });

        Ok(())
    })
}

/// monitor 插件：`inject: ["engine"]`，用来演示依赖。
/// 它只是打印：engine 服务在时就启动，engine 拆掉时就清理。
pub fn monitor_plugin() -> PluginDef {
    PluginDef::new("monitor").inject(&["engine"]).on_apply(|ctx, _config| {
        let thrust = ctx
            .service::<EngineService>("engine")
            .map(|engine| engine.thrust)
            .unwrap_or(-1);

        ctx.effect(move || -> Cleanup {
            println!("  [monitor] 启动，读到 engine.thrust = {thrust}");
            Box::new(|| println!("  [monitor] 清理"))
        });

        Ok(())
    })
}

/// 原生插件声明清单。
/// 加一个 Rust 原生部件，就在这个 Vec 里加一行；它和别的插件走同一套生命周期。
pub fn native_plugins() -> Vec<PluginDef> {
    vec![engine_plugin(), move_plugin(), monitor_plugin()]
}
