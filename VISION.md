# ship

[中文](#中文) · [English](#english)

## 中文

> 我要造一艘时空可组合的忒修斯之船。

**ship** 是一个在**空间**和**时间**两个维度上都能组合的自研游戏引擎。目标很简单：船上任何一块板都能换，而船始终能开。轻量、开源。

### 空间可组合

插拔过程中，引擎永远不处于坏的状态：

- 插上一个零件——不坏
- 拔掉一个零件——不坏
- 连着插好几个——不坏
- 插到一半失败——退回插之前，还是好的

### 时间可组合

任何一版船，能被指认、被原样重造，还能当图纸造新船：

- **指认**：这一版由哪些板、什么版本、什么参数组成，说得清
- **重造**：凭这份说清楚的东西，能再装出一模一样、能开的船
- **派生**：拿旧船复制一份，改一块板，新船下水，旧船原样不动

[English](#english)

## English

> I want a Ship of Theseus that composes in time and in space.

**ship** is a homegrown game engine that composes along two axes: **space** and **time**. The goal is simple: any plank can be replaced, and the ship keeps sailing. Lightweight, open source.

### Spatial composability

Plugging and unplugging never leaves the engine in a broken state:

- Plug one part in — fine
- Pull one part out — fine
- Plug in many at once — fine
- A swap fails halfway — it rolls back to before the swap, still fine

### Temporal composability

Any past version of the ship can be named, rebuilt exactly, and used as a blueprint for a new one:

- **Name it**: which planks, which versions, which parameters — stated precisely
- **Rebuild it**: from that description, an identical, runnable ship
- **Branch from it**: copy an old ship, change a plank, launch the new one — the old one untouched
