# ship_lab/ · 契约实验室

这里不是 JS 版 ship，也不是 Rust 引擎。只用小的 JS 草稿做实验，回答 ship 的“根”和契约问题；草稿可以丢，结论留下。

- [dictionary.html](dictionary.html)：本阶段的活页字典（草案，随实验修改）
- `experiments/`：之后每个实验一个文件夹，一次只回答一个问题

目前只围绕：

- 根：状态、规则、tick
- 契约：部件、宿主、清单、快照、事务、回滚、版本、确定性
- Cordis 参照：Context、Service、Plugin、Fiber、Effect、dispose、inject

约定：

- 状态用能 JSON 序列化的纯数据；规则别把记忆藏在外部变量里
- 一次实验只回答一个问题，做完用一句话写结论
- 新字典只收这次真正用到的词
