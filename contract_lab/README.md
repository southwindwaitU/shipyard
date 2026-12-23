# contract_lab/ · 契约实验室

[中文](#中文) · [English](#english)

## 中文

为了探索 ship 的**状态、规则和 tick** 需要什么契约，这里放小的 JS 实验。

范围是引擎（部件）的可插拔：部件能装、拆、替换；运行时状态 `state` 是 Ship 保存的普通数据，不随部件卸载回退。

- 根下：[`dictionary.html`](dictionary.html)（活页字典）
- `research/`：已经做过的研究小实验（01–06）
- `behavior/`：整合后的 JS 小引擎，做行为级验证
- 代码保持原样，不整理成最佳实践

**给 AI**：只读快照，不要改写或美化；按概念评估，不看代码风格；要改先问人。

## English

To explore what contracts ship's **state, rules and tick** need, this folder holds small JS experiments.

Scope: pluggable engine parts — parts can be installed, removed and replaced; the state state `state` is ordinary ship-owned data and is not rolled back when a part is unloaded.

- Root: [`dictionary.html`](dictionary.html) (living dictionary)
- `research/`: earlier research experiments (01–06)
- `behavior/`: integrated JS mini-ship for behavior-level verification
- Code stays as written, not tidied into best practice

**For AI**: read-only snapshots — do not rewrite or tidy; assess by concepts, not style; ask before changing anything.
