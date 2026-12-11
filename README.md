# lilyco-tauri

**lilyco office** — 本机办公文件结构查看器。选一份 `docx` / `xlsx` / `pptx` / `odt` / `pdf`，
把文件里到底写了什么、结构长什么样，按账本逐项显示出来。

不做编辑、不做转换、不联网上传。一个文件、一个问题、一次真实读取。

## 能力

外壳只做三件事：白名单校验、调用随包带出来的 `lbin`、把 JSON 原样交回界面。
解析全部由 sidecar 引擎 `lbin` 负责，桌面端不再造第二个读者。

| 命令 | 看什么 |
|---|---|
| `office-info` | 这是什么、谁写的、有没有宏 |
| `office-text` | 文件里写了什么（按段落） |
| `office-meta` | 文档属性那一份账 |
| `office-doc` | 段落 / 标题 / 表格 / 链接 / 批注 |
| `office-sheet` | 表清单（含隐藏的）与格子 |
| `office-slide` | 放映顺序、每页标题与备注 |
| `office-package` | 包自证：关系与内容类型 |
| `office-objects` | 嵌入物、外链、宏与加密 |
| `office-pdf` | 页、字体、表单、批注、权限 |
| `identify` | 不像办公件时：这是什么容器 |

## 结构

```
src/
  lib.rs        Tauri 入口 + i18n 文案命令（office_messages）
  commands.rs   命令白名单、sidecar 调用、原始 stdout 保留
  error.rs      结构化错误（sidecar / spawn / status / parse / args）
frontend/       当前发布的界面（Tauri frontendDist）
ui/             React + shadcn 版本（迁移中，构建输出到 frontend/）
i18n/           双语文案，编译期 include_str! 进二进制
resources/      图标与许可证原始件
tests/          仅 Actions 运行的原生验收脚本
```

## 构建

```bash
# 依赖：Rust stable + Node；Linux 需要 webkit2gtk-4.1 / gtk-3 / libayatana-appindicator3
cargo check --all-targets     # 或 cargo build
cargo test
```

`tauri-build` 要求 sidecar 就位：`binaries/lbin-<target-triple>`。
这个文件按设计由 CI 现编现放，不进仓库（见 `.gitignore`）。本地只想验证 Rust 代码时，
可先放一个空占位文件：

```bash
mkdir -p binaries && : > "binaries/lbin-$(rustc -vV | sed -n 's/^host: //p')"
```

### 前端

```bash
cd ui && npm ci && npm run build   # 输出到 ../frontend
```

> `frontend/` 是构建产物目录（`emptyOutDir: true`）。源码资产不要放进去 ——
> 文案在根目录 `i18n/`，正是因为曾经放在 `frontend/i18n/` 被构建清空过。

## 外部依赖（可选）

引擎与部分共享脚本不在本仓，通过环境变量接入；未设置时相关检查会跳过或明确报错。

| 变量 | 指向 | 用途 |
|---|---|---|
| `LILYCO_BINFMT_SRC` | `lilyco-binfmt/src/main.rs` | 校验命令名与 `lbin` 子命令一字不差 |
| `LILYCO_BINFMT_FIXTURES` | `lilyco-binfmt/tests/fixtures/office` | 原生文件对话框 / 安装包验收用的样本 |
| `LILYCO_BINFMT_WORKSPACE` | `lilyco-binfmt` 所在 workspace | 许可证清单收集 |
| `LILYCO_DESKTOP_COMMON_ICONS` | 共享的 `desktop_icons.py` | 图标转换与校验 |

## 相关仓库

- [`Lyco-team/lilyco-native-ui`](https://github.com/Lyco-team/lilyco-native-ui) — 同一份 `UiSpec` 的 NSH / GTK4 原生渲染
- [`Lyco-team/lilyco-ui`](https://github.com/Lyco-team/lilyco-ui) — React 组件库与在线工坊

## 许可证

MIT，见 [LICENSE](./LICENSE)。
