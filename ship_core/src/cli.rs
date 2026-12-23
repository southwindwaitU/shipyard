//! 无头 CLI 的命令循环：从 stdin 逐行读命令，往 writer 每行写一条 JSON。
//!
//! 支持的命令：
//! - `install <插件名> [config]`：默认 config = 0
//! - `remove <插件名>`
//! - `step [次数]`：默认 1
//! - `state`
//! - `plugins`
//! - `help`
//! - `exit` / `quit`
//!
//! 所有命令都用 JSON 回复，脚本或 AI 直接按行读就行。

use std::io::{self, BufRead, Write};

use crate::Ship;

/// 从 `reader` 逐行读命令，执行后把一行 JSON 写到 `writer`。
///
/// 空行和 `#` 开头的行会被跳过。
pub fn run_cli<R: BufRead, W: Write>(
    ship: &mut Ship,
    reader: R,
    mut writer: W,
) -> io::Result<()> {
    for line in reader.lines() {
        let line = line?;
        // Windows 管道有时会在开头带 UTF-8 BOM；顺手去掉它。
        let trimmed = line.trim_start_matches('\u{feff}').trim();

        if trimmed.is_empty() || trimmed.starts_with('#') {
            continue;
        }

        let parts: Vec<&str> = trimmed.split_whitespace().collect();
        let command = parts[0].to_ascii_lowercase();
        let args = &parts[1..];

        let reply: Result<String, String> = match command.as_str() {
            "state" => Ok(ok_state(ship)),
            "step" => cmd_step(ship, args),
            "install" => cmd_install(ship, args),
            "remove" => cmd_remove(ship, args),
            "plugins" => Ok(ok_plugins(ship)),
            "help" => Ok(ok_help()),
            "exit" | "quit" => {
                writeln!(writer, "{{\"ok\":true,\"bye\":true}}")?;
                writer.flush()?;
                break;
            }
            _ => Err(format!("未知命令：{command}")),
        };

        let text = match reply {
            Ok(text) => text,
            Err(message) => error_json(&message),
        };

        writeln!(writer, "{text}")?;
        writer.flush()?;
    }

    Ok(())
}

fn cmd_install(ship: &mut Ship, args: &[&str]) -> Result<String, String> {
    if args.is_empty() || args.len() > 2 {
        return Err("install 格式：install <插件名> [config]".to_string());
    }

    let name = args[0];
    let config: i64 = if args.len() == 2 {
        args[1]
            .parse()
            .map_err(|_| format!("config 必须是整数：{}", args[1]))?
    } else {
        0
    };

    ship.install(name, config)?;

    // 安装命令本身返回 Ok，但插件的 apply 可能失败（会被标成 Failed）。
    // 这里把失败信息也回给外部。
    if let Some(error) = ship.error_of(name) {
        return Err(format!("{name} 安装失败：{error}"));
    }

    Ok(ok_state(ship))
}

fn cmd_remove(ship: &mut Ship, args: &[&str]) -> Result<String, String> {
    if args.len() != 1 {
        return Err("remove 格式：remove <插件名>".to_string());
    }

    ship.remove(args[0]);
    Ok(ok_state(ship))
}

fn cmd_step(ship: &mut Ship, args: &[&str]) -> Result<String, String> {
    if args.len() > 1 {
        return Err("step 格式：step [次数]".to_string());
    }

    let count: usize = if args.is_empty() {
        1
    } else {
        args[0]
            .parse()
            .map_err(|_| format!("step 次数必须是非负整数：{}", args[0]))?
    };

    for _ in 0..count {
        ship.step();
    }

    Ok(ok_state(ship))
}

fn ok_state(ship: &Ship) -> String {
    let state = ship.state();
    format!(
        "{{\"ok\":true,\"state\":{{\"tick\":{},\"x\":{},\"velocity\":{}}}}}",
        state.tick, state.x, state.velocity
    )
}

fn ok_plugins(ship: &Ship) -> String {
    let names = ship
        .plugin_names()
        .iter()
        .map(|name| json_string(name))
        .collect::<Vec<_>>()
        .join(",");

    format!("{{\"ok\":true,\"plugins\":[{names}]}}")
}

fn ok_help() -> String {
    let commands = [
        "install <name> [config]",
        "remove <name>",
        "step [count]",
        "state",
        "plugins",
        "help",
        "exit",
    ];
    let items = commands
        .iter()
        .map(|item| json_string(item))
        .collect::<Vec<_>>()
        .join(",");
    format!("{{\"ok\":true,\"commands\":[{items}]}}")
}

fn error_json(message: &str) -> String {
    format!("{{\"ok\":false,\"error\":{}}}", json_string(message))
}

/// 把一段文字变成 JSON 字符串（带引号，处理反斜杠、引号和常见转义）。
fn json_string(text: &str) -> String {
    let mut out = String::from("\"");

    for ch in text.chars() {
        match ch {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            _ => out.push(ch),
        }
    }

    out.push('"');
    out
}
