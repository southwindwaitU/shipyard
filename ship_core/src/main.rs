//! ship_core 的无头 CLI 入口。
//!
//! 默认从 stdin 逐行读命令，每行输出一行 JSON（见 `src/cli.rs`）。
//! `ship_core demo` 跑一段固定演示；`ship_core --help` 显示用法。

use std::io;

use ship_core::cli::run_cli;
use ship_core::plugins::native_plugins;
use ship_core::Ship;

fn build_ship() -> Ship {
    let mut ship = Ship::new();

    // 原生插件声明清单：engine、move、monitor 都走统一的 PluginDef。
    for plugin in native_plugins() {
        ship.define(plugin);
    }

    ship
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();

    if args.iter().any(|arg| arg == "--help" || arg == "-h") {
        print_usage();
        return;
    }

    if args.first().map(|arg| arg == "demo" || arg == "--demo").unwrap_or(false) {
        run_demo(&mut build_ship());
        return;
    }

    // 默认：从 stdin 逐行读命令，每行回一行 JSON。
    let mut ship = build_ship();
    let stdin = io::stdin();
    let stdout = io::stdout();

    let reader = stdin.lock();
    let writer = stdout.lock();

    // 提示写到 stderr，不污染 stdout 的 JSON 输出。
    eprintln!("ship_core CLI：输入 help 查看命令，exit 退出");

    if let Err(error) = run_cli(&mut ship, reader, writer) {
        eprintln!("I/O error: {error}");
        std::process::exit(1);
    }
}

fn print_usage() {
    println!("ship_core —— 无头 Ship 引擎");
    println!();
    println!("用法：");
    println!("  ship_core            从 stdin 逐行读命令，每行输出一行 JSON");
    println!("  ship_core demo       跑一段固定演示");
    println!("  ship_core --help     显示这份帮助");
    println!();
    println!("stdin 命令：");
    println!("  install <插件名> [config]   装一个插件（config 默认 0）");
    println!("  remove <插件名>             拆一个插件");
    println!("  step [次数]                 走 N 帧（默认 1）");
    println!("  state                       打印 ShipState");
    println!("  plugins                     列出已声明的插件");
    println!("  help                        列出命令");
    println!("  exit / quit                 退出");
    println!();
    println!("原生插件：engine（config=thrust）、move、monitor");
}

/// 一段写好的固定演示。
fn run_demo(ship: &mut Ship) {
    println!("== ship_core headless demo ==");

    ship.install("move", 0).expect("move 已声明");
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
