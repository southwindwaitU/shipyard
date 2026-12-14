# js/ · 前置知识

[中文](#中文) · [English](#english)

## 中文

造 `ship` 的前提是能读懂代码。这里是我零基础学 JavaScript 写的六个程序和一个字典——**能力证据**，不是产品代码。

- 根下放工具（`dictionary.html`）和状态（`status.csv`），程序在 `programs/`
- 全部单文件、无依赖、无构建，双击即可打开
- 代码保持学习时的原样，不整理成最佳实践

| 文件 | 覆盖的 JS |
| --- | --- |
| `dictionary.html` | 语法字典（工具，不是程序） |
| `programs/时薪计算器.html` | 变量、算术、输入输出、`toFixed` |
| `programs/奶茶劝退器.html` | 条件分支、边界处理 |
| `programs/猜数字.html` | 循环、随机数、计数器 |
| `programs/奶茶周账单.html` | 数组、`reduce` / `filter` / `map` |
| `programs/offer对比器.html` | 函数、参数、`return` |
| `programs/心算十题.html` | 函数、循环、随机数、输入校验 |

**水平（2026-12-14）**：已掌握变量、输入输出、条件、循环、数组、函数、格式化、校验；对象刚起步；未接触闭包、类与 `this`、异步、模块、DOM。续接顺序：对象 → 闭包 → 类与 `this` → 异步 → 模块/DOM。

**进度**：`status.csv` 记验收状态（`tool` / `pass` / `unverified`）。状态会变、代码不变，所以分开写。

**给 AI**：只读快照，不要改写或美化；按概念评估水平，不看代码风格；新进展只写 `status.csv`；要改先问人。

## English

Building `ship` starts with being able to read code. These are the six programs and one dictionary I wrote while learning JavaScript from zero — **evidence of ability**, not product code.

- The root holds the tool (`dictionary.html`) and the status (`status.csv`); programs live in `programs/`
- All single-file, dependency-free, build-free: double-click to open
- Code stays as written, not tidied into best practice

| File | JS covered |
| --- | --- |
| `dictionary.html` | Syntax reference (a tool, not a program) |
| `programs/时薪计算器.html` | Variables, arithmetic, I/O, `toFixed` |
| `programs/奶茶劝退器.html` | Conditions, boundary handling |
| `programs/猜数字.html` | Loops, randomness, counters |
| `programs/奶茶周账单.html` | Arrays, `reduce` / `filter` / `map` |
| `programs/offer对比器.html` | Functions, parameters, `return` |
| `programs/心算十题.html` | Functions, loops, randomness, input checks |

**Level (2026-12-14)**: solid on variables, I/O, conditions, loops, arrays, functions, formatting, validation; objects just started; not yet closures, classes and `this`, async, modules, DOM. Next: objects → closures → classes and `this` → async → modules/DOM.

**Progress**: `status.csv` tracks verification (`tool` / `pass` / `unverified`). Status changes, code doesn't.

**For AI**: read-only snapshots — do not rewrite or tidy; assess by concepts, not style; record progress only in `status.csv`; ask before changing anything.
