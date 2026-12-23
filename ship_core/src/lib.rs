//! ship_core —— ship 的第一个 Rust crate：无头的小宿主。
//!
//! 它把 `contract_lab/behavior` 里验证过的行为搬到 Rust：
//! - 船的状态：`ShipState { tick, x, velocity }`
//! - 插件说明书：`PluginDef { name, inject, apply }`
//! - 宿主：`Ship`，提供 `define / install / remove / step / state / get`
//! - 状态：`Pending`（等待）/ `Active`（运行中）/ `Failed`（失败）
//! - effect 清理栈、安装失败只撤回本次登记、依赖、tick 顺序
//!
//! 范围：引擎的可插拔。`ShipState` 是船自己的普通数据，卸载插件不会回滚它。
//!
//! 一个原生插件就是“用 Rust 写、编译进这个二进制、但照样走统一插件接口”的部件。

use std::any::Any;
use std::collections::HashMap;
use std::sync::Arc;

pub mod plugins;
pub mod cli;

/// 插件配置。现在先用一个整数（例如 engine 的 thrust），以后可以扩展。
pub type Config = i64;

/// 清理函数：插件卸载或安装失败时调用。
pub type Cleanup = Box<dyn FnOnce()>;

/// 服务：任意可共享的值。用 `Arc` 共享，用 `Any` 装不同类型的值。
pub type Service = Arc<dyn Any + Send + Sync>;

/// 船自己的状态。宿主保存；插件的 tick 规则可以改它。
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub struct ShipState {
    pub tick: i64,
    pub x: i64,
    pub velocity: i64,
}

/// 一次插件安装的生命周期状态。
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum State {
    /// 还在等它 inject 的服务
    Pending,
    /// 正在运行
    Active,
    /// apply 返回 Err 了
    Failed,
}

/// 插件说明书：原生插件和测试插件都用它来声明。
///
/// `inject` 是它需要的服务名；`apply` 是装上时执行的函数。
/// `apply` 拿到一个 `Ctx`（工具盒）和一份 `config`。
pub struct PluginDef {
    pub name: String,
    pub inject: Vec<String>,
    pub apply: Box<dyn Fn(&mut Ctx, Config) -> Result<(), String>>,
}

impl PluginDef {
    /// 新建一个空说明书（默认不依赖服务、apply 什么也不做）。
    pub fn new(name: &str) -> Self {
        Self {
            name: name.to_string(),
            inject: Vec::new(),
            apply: Box::new(|_, _| Ok(())),
        }
    }

    /// 声明它需要哪些服务（相当于 JS 版的 `inject: [...]`）。
    pub fn inject(mut self, names: &[&str]) -> Self {
        self.inject = names.iter().map(|name| name.to_string()).collect();
        self
    }

    /// 写上“装上时要做的事”。
    pub fn on_apply<F>(mut self, apply: F) -> Self
    where
        F: Fn(&mut Ctx, Config) -> Result<(), String> + 'static,
    {
        self.apply = Box::new(apply);
        self
    }
}

/// 宿主交给插件的“工具盒”。
pub struct Ctx {
    /// 本插件 inject 到的服务：服务名 → 值
    injected: HashMap<String, Service>,
    /// 本插件通过 ctx.provide 提供的服务：先放在这里，apply 成功后才进宿主的服务表
    provided: Vec<(String, Service)>,
    /// 本插件登记的清理函数（栈）
    cleanups: Vec<Cleanup>,
    /// 本插件登记的 tick 规则
    rules: Vec<Box<dyn FnMut(&mut ShipState)>>,
}

impl Ctx {
    /// 提供一个服务。
    pub fn provide<T>(&mut self, name: &str, value: Arc<T>)
    where
        T: Any + Send + Sync + 'static,
    {
        let service: Service = value;
        self.provided.push((name.to_string(), service));
    }

    /// 取一个注入到的服务（取不到或类型不对就返回 None）。
    pub fn service<T>(&self, name: &str) -> Option<Arc<T>>
    where
        T: Any + Send + Sync + 'static,
    {
        self.injected.get(name)?.clone().downcast::<T>().ok()
    }

    /// 登记一个 effect：setup 立刻执行，它返回的清理函数在卸载时调用。
    pub fn effect<F>(&mut self, setup: F)
    where
        F: FnOnce() -> Cleanup,
    {
        let cleanup = setup();
        self.cleanups.push(cleanup);
    }

    /// 登记一条 tick 规则：每次 `Ship::step()` 时调用它，参数是 `&mut ShipState`。
    pub fn on_tick<F>(&mut self, rule: F)
    where
        F: FnMut(&mut ShipState) + 'static,
    {
        self.rules.push(Box::new(rule));
    }
}

/// 一次安装的记录。
struct Instance {
    config: Config,
    state: State,
    cleanups: Vec<Cleanup>,
    provided: Vec<String>,
    rules: Vec<Box<dyn FnMut(&mut ShipState)>>,
    error: Option<String>,
}

/// 小宿主本体。
pub struct Ship {
    state: ShipState,
    /// 插件说明书，按 define 的顺序保存（step 也按这个顺序找规则）
    defs: Vec<PluginDef>,
    /// 当前装着的插件：插件名 → 安装记录
    installed: HashMap<String, Instance>,
    /// 当前能用的服务：服务名 → 值
    services: HashMap<String, Service>,
}

impl Ship {
    /// 新建一个宿主：世界清零，什么都没有。
    pub fn new() -> Self {
        Self {
            state: ShipState::default(),
            defs: Vec::new(),
            installed: HashMap::new(),
            services: HashMap::new(),
        }
    }

    /// 看船当前的状态。
    pub fn state(&self) -> &ShipState {
        &self.state
    }

    /// 登记一个插件说明书（还没装上）。
    pub fn define(&mut self, def: PluginDef) {
        if let Some(index) = self.defs.iter().position(|other| other.name == def.name) {
            self.defs[index] = def;
        } else {
            self.defs.push(def);
        }
    }

    fn definition(&self, name: &str) -> Option<&PluginDef> {
        self.defs.iter().find(|def| def.name == name)
    }

    fn deps_ready(&self, def: &PluginDef) -> bool {
        def.inject.iter().all(|need| self.services.contains_key(need))
    }

    /// 安装（或换装）一个插件。
    ///
    /// 返回 Err 只有一种情况：这个名字没有 define 过。
    /// 如果插件自己的 apply 失败，插件会被标成 Failed，但这里仍返回 Ok(())。
    pub fn install(&mut self, name: &str, config: Config) -> Result<(), String> {
        if self.definition(name).is_none() {
            return Err(format!("没有定义过插件：{name}"));
        }

        // 同名插件已经装着：先完整拆掉旧的，再装新的。
        if self.installed.contains_key(name) {
            self.remove(name);
        }

        self.installed.insert(
            name.to_string(),
            Instance {
                config,
                state: State::Pending,
                cleanups: Vec::new(),
                provided: Vec::new(),
                rules: Vec::new(),
                error: None,
            },
        );

        self.refresh();
        Ok(())
    }

    /// 把所有“现在能启动的” Pending 插件启动起来。
    /// 反复扫，因为一个插件启动后可能提供新服务，让别的插件也能启动。
    fn refresh(&mut self) {
        loop {
            let mut changed = false;

            // 先收集名字，避免一边遍历 installed 表一边改它。
            let names: Vec<String> = self.defs.iter().map(|def| def.name.clone()).collect();

            for name in names {
                let pending = matches!(
                    self.installed.get(&name),
                    Some(inst) if inst.state == State::Pending
                );
                if !pending {
                    continue;
                }

                let ready = self
                    .definition(&name)
                    .map(|def| self.deps_ready(def))
                    .unwrap_or(false);

                if ready && self.load(&name) {
                    changed = true;
                }
            }

            if !changed {
                break;
            }
        }
    }

    /// 真正启动一份安装记录。成功返回 true；apply 返回 Err 则撤回并返回 false。
    fn load(&mut self, name: &str) -> bool {
        let def_index = match self.defs.iter().position(|def| def.name == name) {
            Some(index) => index,
            None => return false,
        };

        let inject = self.defs[def_index].inject.clone();
        let config = self.installed.get(name).map(|inst| inst.config).unwrap_or(0);

        // 把注入的服务从宿主服务表里取出来，放进 ctx。
        let mut injected = HashMap::new();
        for dep in &inject {
            if let Some(service) = self.services.get(dep) {
                injected.insert(dep.clone(), service.clone());
            }
        }

        let mut ctx = Ctx {
            injected,
            provided: Vec::new(),
            cleanups: Vec::new(),
            rules: Vec::new(),
        };

        // 调用插件说明书的 apply。这里不改 self.installed / services，
        // 所以 apply 里的东西先都记在 ctx 里。
        let result = (self.defs[def_index].apply)(&mut ctx, config);

        match result {
            Ok(()) => {
                // apply 成功：它提供的服务、清理函数、tick 规则现在才写进宿主。
                let mut provided_names = Vec::new();
                for (service_name, service) in ctx.provided {
                    provided_names.push(service_name.clone());
                    self.services.insert(service_name, service);
                }

                let inst = self
                    .installed
                    .get_mut(name)
                    .expect("installed entry must exist");
                inst.state = State::Active;
                inst.cleanups = ctx.cleanups;
                inst.rules = ctx.rules;
                inst.provided = provided_names;
                true
            }
            Err(error) => {
                // apply 失败：只跑这次已经登记的清理函数（倒序），
                // 它的规则、服务、提供的服务都不会进入宿主。
                let mut cleanups = ctx.cleanups;
                while let Some(cleanup) = cleanups.pop() {
                    cleanup();
                }

                let inst = self
                    .installed
                    .get_mut(name)
                    .expect("installed entry must exist");
                inst.state = State::Failed;
                inst.error = Some(error);
                false
            }
        }
    }

    /// 清理一份安装记录名下的 effect / 规则 / 服务。
    fn cleanup_instance(&mut self, inst: &mut Instance) {
        // effect 是栈：后登记的清理函数先执行。
        while let Some(cleanup) = inst.cleanups.pop() {
            cleanup();
        }

        inst.rules.clear();

        for service_name in &inst.provided {
            self.services.remove(service_name);
        }
        inst.provided.clear();
    }

    /// 找出正在运行、并且 inject 了 `provided` 里某个服务的插件，把它们停掉。
    fn deactivate_dependents(&mut self, provided: &[String]) {
        let mut names = Vec::new();

        for def in &self.defs {
            if let Some(inst) = self.installed.get(&def.name) {
                let active = inst.state == State::Active;
                let depends = def
                    .inject
                    .iter()
                    .any(|need| provided.contains(need));
                if active && depends {
                    names.push(def.name.clone());
                }
            }
        }

        for name in names {
            let still_active = matches!(
                self.installed.get(&name),
                Some(inst) if inst.state == State::Active
            );
            if still_active {
                self.deactivate(&name);
            }
        }
    }

    /// 把一个依赖者停掉：先停它自己的依赖者，再清理它，最后放回 Pending。
    fn deactivate(&mut self, name: &str) {
        let mut inst = match self.installed.remove(name) {
            Some(inst) => inst,
            None => return,
        };

        let provided = inst.provided.clone();
        self.deactivate_dependents(&provided);

        inst.state = State::Pending;
        self.cleanup_instance(&mut inst);
        self.installed.insert(name.to_string(), inst);
    }

    /// 拆掉一个插件：先停依赖它的插件，再清它自己，最后注销它的服务。
    pub fn remove(&mut self, name: &str) {
        let mut inst = match self.installed.remove(name) {
            Some(inst) => inst,
            None => return,
        };

        self.deactivate_dependents(&inst.provided);
        self.cleanup_instance(&mut inst);
        self.refresh();
    }

    /// 走一帧：按 define 的顺序，依次执行所有 Active 插件登记的 tick 规则。
    pub fn step(&mut self) {
        let names: Vec<String> = self.defs.iter().map(|def| def.name.clone()).collect();

        // 把两个字段分开借：installed 用来拿规则，state 用来传给规则。
        let Ship {
            installed, state, ..
        } = self;

        for name in names {
            if let Some(inst) = installed.get_mut(&name) {
                if inst.state == State::Active {
                    for rule in &mut inst.rules {
                        rule(state);
                    }
                }
            }
        }
    }

    /// 取一个服务；没有或类型不对都返回 None。
    pub fn get<T>(&self, name: &str) -> Option<Arc<T>>
    where
        T: Any + Send + Sync + 'static,
    {
        self.services.get(name)?.clone().downcast::<T>().ok()
    }

    /// 调试用：看一个插件现在的状态（行为验证不依赖它）。
    pub fn state_of(&self, name: &str) -> Option<State> {
        self.installed.get(name).map(|inst| inst.state)
    }

    /// 已声明的插件名字（按 define 顺序）。
    pub fn plugin_names(&self) -> Vec<&str> {
        self.defs.iter().map(|def| def.name.as_str()).collect()
    }

    /// 调试用：看一个插件 apply 失败时的错误信息。
    pub fn error_of(&self, name: &str) -> Option<&str> {
        self.installed
            .get(name)
            .and_then(|inst| inst.error.as_deref())
    }
}

impl Default for Ship {
    fn default() -> Self {
        Self::new()
    }
}
