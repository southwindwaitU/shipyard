//! 无头 CLI 行为测试：用字符串喂命令，检查每行 JSON 回复。
//!
//! 只通过公开的 `run_cli` + `Ship` / `PluginDef`，不需要启动子进程。

use std::io::Cursor;

use ship_core::cli::run_cli;
use ship_core::plugins::native_plugins;
use ship_core::{PluginDef, Ship};

/// 建一个和二进制一样的 Ship：声明原生插件清单。
fn build_ship() -> Ship {
    let mut ship = Ship::new();
    for plugin in native_plugins() {
        ship.define(plugin);
    }
    ship
}

/// 喂一段命令，返回（执行后的 Ship，每行输出）。
fn run_session(input: &str) -> (Ship, Vec<String>) {
    let mut ship = build_ship();
    let mut out: Vec<u8> = Vec::new();

    run_cli(&mut ship, Cursor::new(input.as_bytes()), &mut out)
        .expect("run_cli 不应出现 IO 错误");

    let text = String::from_utf8(out).expect("输出应为 UTF-8");
    let lines = text.lines().map(|line| line.to_string()).collect();

    (ship, lines)
}

fn state_json(tick: i64, x: i64, velocity: i64) -> String {
    format!(
        "{{\"ok\":true,\"state\":{{\"tick\":{tick},\"x\":{x},\"velocity\":{velocity}}}}}"
    )
}

#[test]
fn cli_runs_a_scripted_session() {
    let input = "\
install move
install monitor
install engine 5
step
step
remove engine
step
install engine 10
step
state
plugins
exit
";

    let (ship, lines) = run_session(input);

    assert_eq!(
        lines,
        vec![
            state_json(0, 0, 0),
            state_json(0, 0, 0),
            state_json(0, 0, 0),
            state_json(1, 5, 5),
            state_json(2, 15, 10),
            state_json(2, 15, 10),
            state_json(3, 25, 10),
            state_json(3, 25, 10),
            state_json(4, 45, 20),
            state_json(4, 45, 20),
            r#"{"ok":true,"plugins":["engine","move","monitor"]}"#.to_string(),
            r#"{"ok":true,"bye":true}"#.to_string(),
        ]
    );

    assert_eq!(ship.state().tick, 4);
    assert_eq!(ship.state().x, 45);
    assert_eq!(ship.state().velocity, 20);
}

#[test]
fn cli_reports_errors_and_keeps_going() {
    let input = "\
install nope
step abc
whatever
install engine abc
state
exit
";

    let (_, lines) = run_session(input);

    assert!(lines[0].contains("\"ok\":false"), "未知插件要报错：{}", lines[0]);
    assert!(lines[1].contains("\"ok\":false"), "step 次数不对要报错：{}", lines[1]);
    assert!(lines[2].contains("\"ok\":false"), "未知命令要报错：{}", lines[2]);
    assert!(lines[3].contains("\"ok\":false"), "config 不是整数要报错：{}", lines[3]);
    assert_eq!(lines[4], state_json(0, 0, 0), "出错后 state 仍可用");
    assert_eq!(lines[5], r#"{"ok":true,"bye":true}"#);
}

#[test]
fn cli_lists_plugins_and_help() {
    let (_, lines) = run_session("plugins\nhelp\nexit\n");

    assert_eq!(
        lines[0],
        r#"{"ok":true,"plugins":["engine","move","monitor"]}"#
    );
    assert!(lines[1].contains("\"ok\":true"));
    assert!(lines[1].contains("install <name> [config]"));
    assert!(lines[1].contains("step [count]"));
    assert!(lines[1].contains("plugins"));
}

#[test]
fn cli_reports_plugin_apply_failure() {
    let mut ship = Ship::new();
    ship.define(
        PluginDef::new("bad").on_apply(|_ctx, _config| Err("boom".to_string())),
    );

    let mut out: Vec<u8> = Vec::new();
    run_cli(
        &mut ship,
        Cursor::new(b"install bad\nexit\n".as_slice()),
        &mut out,
    )
    .expect("run_cli 不应出现 IO 错误");

    let text = String::from_utf8(out).expect("输出应为 UTF-8");
    let lines: Vec<&str> = text.lines().collect();

    assert!(lines[0].contains("\"ok\":false"));
    assert!(lines[0].contains("bad 安装失败"));
    assert!(lines[0].contains("boom"));
    assert_eq!(lines[1], r#"{"ok":true,"bye":true}"#);
}
