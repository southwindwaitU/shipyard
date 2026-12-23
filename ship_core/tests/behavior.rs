//! 黑盒行为验证（Rust 版），对应 `contract_lab/behavior/check.mjs`。
//!
//! 原则：只通过公开接口（Host / PluginDef / Ctx）和外部副作用观察，
//! 不断言 `state_of` 这类内部状态名。
//!
//! 测试内容：
//! 1. 行为场景：依赖等待、启动、加速、惯性、重新装回
//! 2. 安装顺序无关性：3 个插件的 6 种安装顺序
//! 3. 疲劳测试：同一插件装拆 50 次，不泄漏资源 / 规则 / 服务
//! 4. 故障注入：坏插件连续失败 30 次，不污染别的插件
//! 5. 原生插件清单：engine / move / monitor 走同一套系统

use std::cell::{Cell, RefCell};
use std::rc::Rc;
use std::sync::Arc;

use ship_core::plugins::{native_plugins, EngineService};
use ship_core::{Host, PluginDef, SimulationState};

type Events = Rc<RefCell<Vec<String>>>;

/// 往外部的事件记录里写一条。
fn push(events: &Events, message: &str) {
    events.borrow_mut().push(message.to_string());
}

/// 把外部事件记录拷一份出来，方便断言。
fn snapshot(events: &Events) -> Vec<String> {
    events.borrow().clone()
}

/// `["a", "b"]` → `vec!["a".to_string(), "b".to_string()]`
fn strs(items: &[&str]) -> Vec<String> {
    items.iter().map(|item| item.to_string()).collect()
}

/// 造一个期望的 SimulationState，方便写断言。
fn simulation(tick: i64, x: i64, velocity: i64) -> SimulationState {
    SimulationState { tick, x, velocity }
}

/// 新建一个宿主，并 define 三个用事件记录副作用的测试插件：
/// engine、move、monitor。
fn make_ship() -> (Host, Events) {
    let mut host = Host::new();
    let events: Events = Rc::new(RefCell::new(Vec::new()));

    // engine：提供 engine 服务；每帧把 thrust 加到 velocity。
    let ev = Rc::clone(&events);
    host.define(
        PluginDef::new("engine").on_apply(move |ctx, config| {
            let thrust = config;
            ctx.provide("engine", Arc::new(EngineService { thrust }));
            ctx.on_tick(move |simulation| {
                simulation.velocity += thrust;
            });

            let ev = Rc::clone(&ev);
            ctx.effect(move || {
                push(&ev, "engine 开始");
                let ev = Rc::clone(&ev);
                Box::new(move || push(&ev, "engine 清理"))
            });

            Ok(())
        }),
    );

    // move：不依赖 engine；每帧按船自己的 velocity 移动。
    let ev = Rc::clone(&events);
    host.define(PluginDef::new("move").on_apply(move |ctx, _config| {
        ctx.on_tick(|simulation| {
            simulation.x += simulation.velocity;
            simulation.tick += 1;
        });

        let ev = Rc::clone(&ev);
        ctx.effect(move || {
            push(&ev, "move 开始");
            let ev = Rc::clone(&ev);
            Box::new(move || push(&ev, "move 清理"))
        });

        Ok(())
    }));

    // monitor：inject engine；engine 出现才启动，engine 拆掉就清理。
    let ev = Rc::clone(&events);
    host.define(
        PluginDef::new("monitor")
            .inject(&["engine"])
            .on_apply(move |ctx, _config| {
                let thrust = ctx
                    .service::<EngineService>("engine")
                    .expect("monitor 应该能拿到 engine 服务")
                    .thrust;

                let ev = Rc::clone(&ev);
                ctx.effect(move || {
                    push(&ev, &format!("monitor 开始，thrust={thrust}"));
                    let ev = Rc::clone(&ev);
                    Box::new(move || push(&ev, "monitor 清理"))
                });

                Ok(())
            }),
    );

    (host, events)
}

#[test]
fn behavior_scenario() {
    let (mut host, events) = make_ship();

    // 先装 move 和 monitor（engine 还没出现）。
    host.install("move", 0).unwrap();
    host.install("monitor", 0).unwrap();

    // monitor 还没启动：外部事件里只有 move 的开始。
    assert_eq!(snapshot(&events), strs(&["move 开始"]));

    // 装 engine（thrust = 5）：monitor 现在应该启动了。
    host.install("engine", 5).unwrap();
    assert_eq!(
        snapshot(&events),
        strs(&["move 开始", "engine 开始", "monitor 开始，thrust=5"])
    );

    // 走两帧。
    host.step();
    assert_eq!(host.simulation(), &simulation(1, 5, 5));
    host.step();
    assert_eq!(host.simulation(), &simulation(2, 15, 10));

    // 拆 engine：simulation 在这一刻不变；依赖它的 monitor 先清理，engine 后清理。
    events.borrow_mut().clear();
    host.remove("engine");
    assert_eq!(host.simulation(), &simulation(2, 15, 10));
    assert!(host.get::<EngineService>("engine").is_none());
    assert_eq!(snapshot(&events), strs(&["monitor 清理", "engine 清理"]));

    // 没有 engine，再走一帧：靠惯性，x 15+10=25。
    host.step();
    assert_eq!(host.simulation(), &simulation(3, 25, 10));

    // 装新 engine（thrust = 10）：monitor 自动重新启动，读到新的 10。
    events.borrow_mut().clear();
    host.install("engine", 10).unwrap();
    assert!(snapshot(&events).contains(&"monitor 开始，thrust=10".to_string()));
    assert!(!snapshot(&events).contains(&"monitor 开始，thrust=5".to_string()));

    // 再走一帧：仍按 engine 先、move 后；velocity 10+10=20，x 25+20=45。
    host.step();
    assert_eq!(host.simulation(), &simulation(4, 45, 20));
}

#[test]
fn install_order_does_not_matter() {
    let orders = [
        ["engine", "move", "monitor"],
        ["engine", "monitor", "move"],
        ["move", "engine", "monitor"],
        ["move", "monitor", "engine"],
        ["monitor", "engine", "move"],
        ["monitor", "move", "engine"],
    ];

    for order in orders {
        let (mut host, _events) = make_ship();

        for name in order {
            let config = if name == "engine" { 5 } else { 0 };
            host.install(name, config).unwrap();
        }

        host.step();
        host.step();
        host.step();

        assert_eq!(
            host.simulation(),
            &simulation(3, 30, 15),
            "安装顺序 {order:?} 的结果应该一样"
        );
    }
}

#[test]
fn fatigue_install_remove() {
    let mut host = Host::new();

    // 外部资源计数：apply 里 +1，清理函数里 -1。
    let open = Rc::new(Cell::new(0usize));
    let o = Rc::clone(&open);

    host.define(
        PluginDef::new("ticker").on_apply(move |ctx, _config| {
            o.set(o.get() + 1);
            ctx.provide("ticker", Arc::new(42i64));
            ctx.on_tick(|simulation| {
                simulation.tick += 1;
            });

            let o = Rc::clone(&o);
            ctx.effect(move || Box::new(move || o.set(o.get() - 1)));

            Ok(())
        }),
    );

    for _ in 0..50 {
        host.install("ticker", 0).unwrap();
        host.remove("ticker");
    }

    assert_eq!(open.get(), 0, "装拆 50 次后，外部资源计数应回到 0");
    assert!(host.get::<i64>("ticker").is_none());

    host.step();
    assert_eq!(host.simulation(), &simulation(0, 0, 0), "不应残留 tick 规则");
}

#[test]
fn failed_install_does_not_leak_or_break_good_plugins() {
    let mut host = Host::new();

    let good_starts = Rc::new(Cell::new(0usize));
    let good_stops = Rc::new(Cell::new(0usize));
    let open_bad = Rc::new(Cell::new(0usize));
    let needs_bad_starts = Rc::new(Cell::new(0usize));

    // good：正常插件，每帧把 x 加 1。
    let gs = Rc::clone(&good_starts);
    let gt = Rc::clone(&good_stops);
    host.define(
        PluginDef::new("good").on_apply(move |ctx, _config| {
            ctx.on_tick(|simulation| {
                simulation.x += 1;
            });

            let gs = Rc::clone(&gs);
            let gt = Rc::clone(&gt);
            ctx.effect(move || {
                gs.set(gs.get() + 1);
                let gt = Rc::clone(&gt);
                Box::new(move || gt.set(gt.get() + 1))
            });

            Ok(())
        }),
    );

    // bad：提供服务、登记规则和两个 effect，然后返回 Err。
    let ob = Rc::clone(&open_bad);
    host.define(
        PluginDef::new("bad").on_apply(move |ctx, _config| {
            ctx.provide("badService", Arc::new(1i64));
            ctx.on_tick(|simulation| {
                simulation.tick += 100;
            });

            for _ in 0..2 {
                let ob = Rc::clone(&ob);
                ctx.effect(move || {
                    ob.set(ob.get() + 1);
                    let ob = Rc::clone(&ob);
                    Box::new(move || ob.set(ob.get() - 1))
                });
            }

            Err("bad install".to_string())
        }),
    );

    // needsBad：依赖 badService，看 bad 失败后它会不会错误启动。
    let nb = Rc::clone(&needs_bad_starts);
    host.define(
        PluginDef::new("needsBad")
            .inject(&["badService"])
            .on_apply(move |ctx, _config| {
                let nb = Rc::clone(&nb);
                ctx.effect(move || {
                    nb.set(nb.get() + 1);
                    let nb = Rc::clone(&nb);
                    Box::new(move || nb.set(nb.get() - 1))
                });
                Ok(())
            }),
    );

    host.install("good", 0).unwrap();
    host.install("needsBad", 0).unwrap();

    // 连续安装失败 30 次。
    for _ in 0..30 {
        host.install("bad", 0).unwrap();
    }

    assert_eq!(open_bad.get(), 0, "失败安装不能泄漏资源");
    assert!(host.get::<i64>("badService").is_none());
    assert_eq!(needs_bad_starts.get(), 0, "依赖坏服务的插件不应启动");
    assert_eq!(good_starts.get(), 1, "好插件应该只启动一次");

    // good 的规则正常：x 0 → 1；bad 的规则不能留下（tick 应该还是 0）。
    host.step();
    assert_eq!(host.simulation(), &simulation(0, 1, 0));

    // 拆掉 good：清理一次，规则停止。
    host.remove("good");
    assert_eq!(good_stops.get(), 1);
    host.step();
    assert_eq!(host.simulation(), &simulation(0, 1, 0));
}

#[test]
fn native_plugins_run_through_the_same_plugin_system() {
    let mut host = Host::new();

    // 原生插件声明清单：全部通过统一的 PluginDef 接入。
    for plugin in native_plugins() {
        host.define(plugin);
    }

    host.install("move", 0).unwrap();
    host.install("engine", 5).unwrap();

    host.step();
    host.step();
    assert_eq!(host.simulation(), &simulation(2, 15, 10));

    host.remove("engine");
    host.step();
    assert_eq!(host.simulation(), &simulation(3, 25, 10));

    host.install("engine", 10).unwrap();
    host.step();
    assert_eq!(host.simulation(), &simulation(4, 45, 20));
}
