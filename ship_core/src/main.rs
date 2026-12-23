//! ship_core 的无头入口（对应 DSH 的 `bin`）。
//!
//! 直接运行：`cargo run`
//! 没有窗口、没有画面，只是声明一组原生插件，然后跑一段演示。
//!
//! 这个文件很薄：它只负责“装哪些插件、跑什么”，不写规则。

use ship_core::plugins::native_plugins;
use ship_core::Ship;

fn main() {
    let mut ship = Ship::new();

    // 原生插件声明清单：engine、move、monitor 都走统一的 PluginDef。
    // Ship 不知道它们的名字，只认 PluginDef 接口。
    for plugin in native_plugins() {
        ship.define(plugin);
    }

    println!("== ship_core headless demo ==");

    // move 不依赖 engine：先装上它（此时速度是 0）。
    ship.install("move", 0).expect("move 已声明");
    // monitor 依赖 engine：engine 还没出现，它会等待。
    ship.install("monitor", 0).expect("monitor 已声明");

    println!("-- 装 engine（thrust = 5）--");
    ship.install("engine", 5).expect("engine 已声明");

    println!("-- 走 2 帧 --");
    ship.step();
    println!("state = {:?}", ship.state());
    ship.step();
    println!("state = {:?}", ship.state());

    println!("-- 拆掉 engine --");
    ship.remove("engine");
    println!("state（拆的这一刻不变） = {:?}", ship.state());

    println!("-- 没有 engine，靠惯性走 1 帧 --");
    ship.step();
    println!("state = {:?}", ship.state());

    println!("-- 装新 engine（thrust = 10）--");
    ship.install("engine", 10).expect("engine 已声明");
    ship.step();
    println!("state = {:?}", ship.state());
}
