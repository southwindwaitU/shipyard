# js/ · 前置知识

[中文](#中文) · [English](#english)

## 中文

### 这是什么

`ship` 要造一台时空可组合的引擎，而造引擎的第一步是**能读懂别人的代码**。这里是我零基础学 JavaScript 期间自己写的全部程序——它们是**能力证据**，不是产品代码。

### 为什么放在 shipyard

- **目标和路径放在一起**：引擎是目标，学习是路径。证据和愿景在同一个仓库，别人和 AI 一眼能看到「这个人现在能做什么」。
- **不放进 `src/`**：这里没有构建、没有依赖、没有工程结构，只有单文件 HTML，双击浏览器就能跑。放进 `src/` 会让人误以为它们是产品的一部分。
- **保持原样**：代码保留学习时的样子，不整理成最佳实践。记录的是过程，不是范本。

### 文件

根下放工具和状态，程序都在 `programs/`：

| 文件 | 干什么 | 覆盖的 JS |
| --- | --- | --- |
| `dictionary.html` | 单文件语法字典，可搜索 | 工具，不是程序 |
| `programs/时薪计算器.html` | 月薪换算时薪、奶茶杯数 | 变量、算术、输入输出、`toFixed` |
| `programs/奶茶劝退器.html` | 按「这杯要工作多久」给建议 | 条件分支、边界处理 |
| `programs/猜数字.html` | 1–100 猜数字，计数给评价 | 循环、随机数、计数器 |
| `programs/奶茶周账单.html` | 一周奶茶花费统计 | 数组、`reduce` / `filter` / `map` |
| `programs/offer对比器.html` | 多份 offer 比时薪 | 函数、参数、`return` |
| `programs/心算十题.html` | 10 道随机加减法，算正确率 | 函数、循环、随机数、输入校验 |

全部是单文件、无依赖、无构建；双击用浏览器打开即可。

### 状态

`status.csv` 记录每个文件的验收结论。**状态会变，代码不会变**，所以分开：README 只描述「是什么」，进度写进 CSV，避免每推进一关就改一遍 README。

字段：`file` 文件名、`status`（`tool` / `pass` / `unverified`）、`verified_at` 验收日期、`note` 备注。

### 水平评估（截至 2026-12-14）

- **已掌握**：变量、输入输出、条件、循环、数组、函数、数值格式化、输入校验。
- **刚起步**：对象（角色卡刚开题，未验收）。
- **未接触**：闭包、类与 `this`、异步、模块、DOM 事件、构建工具。
- **续接顺序**：对象 → 闭包 → 类与 `this` → 异步 → 模块与 DOM。

### 给 AI 的规则

1. **只读快照**：不要改写、重构、美化这些 HTML。它们是历史记录，不是待改进的代码。
2. **按概念评估水平**：看覆盖了哪些概念，不要看代码风格。
3. **续接走 CSV**：新程序完成并验收后，在 `status.csv` 里加行或改状态，不要动 README 的表格。
4. **要改先问人**：确实需要修改任何文件时，先问。
5. **不要拿它当范例**：这些代码代表学习阶段，不代表正确做法。

### 来源

2026-12-09 至 2026-12-14，零基础 JavaScript 学习过程；`dictionary.html` 为同期配套字典。

[English](#english)

## English

### What this is

`ship` is meant to be a time–space composable engine, and the first step to building one is **being able to read other people's code**. This folder holds every program I wrote while learning JavaScript from zero — they are **evidence of ability**, not product code.

### Why it lives in shipyard

- **Goal and path together**: the engine is the goal, learning is the path. Keeping the evidence next to the vision lets people and AI see at a glance what I can do today.
- **Not under `src/`**: no build, no dependencies, no project structure — just single-file HTML that runs in a browser. Putting them in `src/` would imply they are part of the product.
- **Left as written**: the code keeps its original shape rather than being tidied into best practice. It records a process, not a style reference.

### Files

The root holds the tool and the status; programs live in `programs/`:

| File | What it does | JS covered |
| --- | --- | --- |
| `dictionary.html` | Single-file searchable syntax reference | A tool, not a program |
| `programs/时薪计算器.html` | Monthly salary → hourly rate and milk-tea count | Variables, arithmetic, I/O, `toFixed` |
| `programs/奶茶劝退器.html` | Advises based on "how long this cup costs you" | Conditions, boundary handling |
| `programs/猜数字.html` | Guess 1–100, count attempts, grade the result | Loops, randomness, counters |
| `programs/奶茶周账单.html` | Weekly milk-tea spending summary | Arrays, `reduce` / `filter` / `map` |
| `programs/offer对比器.html` | Compares hourly rates across offers | Functions, parameters, `return` |
| `programs/心算十题.html` | Ten random arithmetic questions with a score | Functions, loops, randomness, input checks |

Everything is single-file, dependency-free, build-free: double-click to open in a browser.

### Status

`status.csv` tracks verification results. **Status changes; code does not**, so they are kept apart: the README describes *what a file is*, while progress lives in the CSV — no need to rewrite the README every level.

Fields: `file`, `status` (`tool` / `pass` / `unverified`), `verified_at`, `note`.

### Level as of 2026-12-14

- **Solid**: variables, input/output, conditions, loops, arrays, functions, number formatting, input validation.
- **Just started**: objects (character card drafted, not verified).
- **Not yet**: closures, classes and `this`, async, modules, DOM events, build tooling.
- **Next**: objects → closures → classes and `this` → async → modules and DOM.

### Rules for AI

1. **Read-only snapshots**: do not rewrite, refactor, or tidy these HTML files.
2. **Assess by concepts**: judge by the concepts covered, not by code style.
3. **Track in the CSV**: after a new program is written and verified, add or update a row in `status.csv`; do not touch the table in this README.
4. **Ask before changing** anything.
5. **Not a reference**: this code represents a learning stage, not correct practice.

### Origin

December 9–14, 2026, JavaScript from zero; `dictionary.html` is the companion reference built at the same time.
