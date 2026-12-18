# DSH 源码参照

这里放从 DeepSeek Harness（DSH）安装包里**原样**抽出的少量 TypeScript 源码，只作阅读参照——不是 ship 的产品代码，不要改写。

- 来源：本机 DSH `0.3.0-rc.4` 安装包里的 `@deepseek-ai/*` 包（`src/` 是 TypeScript 原稿）
- 上游：<https://github.com/deepseek-ai/deepseek-harness>（MIT）
- 许可：每个包目录里都保留了自己的 `LICENSE`

## 已收录

| 文件 | 上游路径 | 看什么 |
|---|---|---|
| [`dsh-error/index.ts`](dsh-error/index.ts) | `packages/util/error/src/index.ts`（[GitHub](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/util/error/src/index.ts)） | `class HarnessError extends Error`：给错误一个稳定的 `code`，支持 `cause`；`unknown` + `instanceof` 收窄；`readonly` 字段 |

上游代码可能已经更新；这里固定的是本机安装包那一版，逐字未改。
