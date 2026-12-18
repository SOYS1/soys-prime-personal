---
title: "Orca --help 指令速查"
description: "讲解 Orca CLI 的命令分组、常见用法、执行效果和适合场景。"
status: published
created: 2026-12-18
tags: [orca, cli, help]
maturity: growing
type: guide
lang: zh
---

`orca --help` 是了解 Orca CLI 最快的方式。它不只是一个参数列表，而是 Orca 能力的目录：从启动、项目、Worktree、Agent、终端，到浏览器自动化和 Computer Use，都能在这里找到入口。

> 本文基于当前机器上的 `orca --help` 输出整理，整理于 2026-12-18。不同版本命令可能略有差异，以你本机 `orca --help`、`orca agent-context --json` 和 `orca <command> --help` 为准。

## 1. 基本用法

```bash
orca --help
orca <command> --help
orca status --json
```

常用约定：

- `--json`：机器可读输出，适合脚本处理。
- `--environment local`：明确使用本机 Orca。
- 大多数命令需要一个正在运行的 Orca runtime；没有启动时先执行 `orca open`。
- `--worktree <selector>`：把操作限定到某个项目或工作区。

## 2. 命令分组总览

| 分组 | 代表命令 | 解决什么问题 |
|---|---|---|
| Startup | `open` / `serve` / `status` | 启动或检查 Orca runtime |
| Diagnostics | `diagnostics memory` | 收集诊断信息 |
| Agent Discovery | `agent-context` | 给 Agent 输出机器可读命令 schema |
| References | `reference list/add/remove/find` | 关联 review / issue 到工作区 |
| Agent Sessions | `search` | 搜索 Agent 会话全文 |
| Accounts | `account add/list/select/rm` | 管理 Agent 账号 |
| Skills | `skills list/get/install/update` | 查看与安装技能 |
| Artifacts | `artifacts` | 管理共享产物 |
| Hosts / Environments | `host list` / `environment add` | 管理远程机器与配对环境 |
| Plugins | `plugin create/validate/install/enable` | 管理插件生态 |
| Automations | `automations list/create/run` | 管理定时任务 |
| Bots | `bot reply` / `slack` / `gmail` / `calendar` | 以 Bot 身份读写外部服务 |
| Projects / Repos / Worktrees | `project list` / `repo add` / `worktree create` | 管理项目、仓库、工作树 |
| Agents / Chats | `agent launch/list/read/send` / `chat rename` | 启动、读取、驱动 Agent |
| Files / Terminals | `file open/diff` / `terminal create/send/read` | 文件和终端操作 |
| Orchestration | `orchestration worker-start/send/check` | 多 Agent 协作与消息传递 |
| Computer Use | `computer list-apps/click/type-text` | 操作桌面应用 |
| Browser Automation | `tab create` / `snapshot` / `click` / `fill` | 控制浏览器 |
| Linear / Jira | `linear` / `jira` | 读写任务系统 |
| Mobile Emulator | `emulator list/attach/tap` | 操作 iOS/Android 模拟器 |

## 3. 常用命令详解

### 3.1 启动与状态

```bash
orca open
orca status --json
```

- `orca open`：启动 Orca 并等待 runtime 可达。
- `orca status --json`：查看 app/runtime/graph 是否 ready。
- 效果：确认 CLI 能否继续操作 Orca。

### 3.2 项目与工作树

```bash
orca repo list
orca worktree current
orca worktree create --name agent-task --agent codex --prompt "hi"
orca worktree ps --limit 10
```

- `repo list`：列出 Orca 注册的仓库。
- `worktree current`：查看当前目录对应的工作树。
- `worktree create`：创建新工作树，并可同时启动 Agent。
- `worktree ps`：查看工作树上的 Agent / 任务概览。

适合场景：把不同任务隔离到独立工作树，避免多个 Agent 改同一份代码互相冲突。

### 3.3 Agent 启动与通信

```bash
orca agent installed
orca agent launch --agent codex --model gpt-6-astra --effort high
orca agent list --json
orca agent send <session-id> "继续"
orca agent wait <request-id>
```

- `agent installed`：查看本机可用的 Agent CLI 和 `--agent` id。
- `agent launch`：在现有工作树里启动 Agent。
- `agent list`：列出 Agent / chat / terminal。
- `agent send`：向 Agent 发送消息。
- `agent wait`：等待该 Agent 本轮结束。

效果：把 Agent 当作可编排的工作单元，而不是只在 UI 里手动聊天。

### 3.4 终端控制

```bash
orca terminal list --json
orca terminal create --worktree active --command "pnpm dev"
orca terminal send --terminal <handle> --text "npm test" --enter
orca terminal read --terminal <handle> --limit 200
orca terminal wait --terminal <handle> --for exit --timeout-ms 60000
```

- `terminal create`：在指定工作树里创建终端。
- `terminal send`：向正在运行的终端输入文本。
- `terminal read`：读取终端输出。
- `terminal wait`：等待进程退出或 TUI 空闲。

适合场景：启动 dev server、跑测试、观察长时间任务。

### 3.5 Orchestration 多 Agent 协作

```bash
orca orchestration run-create
orca orchestration worker-start --environment local --spec-file task.md --worktree current --agent antigravity
orca orchestration send --to dispatch:<id> --subject "补充要求" --body "请继续"
orca orchestration worker-read --dispatch <id> --source auto
orca orchestration check --json
```

- `run-create`：创建轻量协作 Run。
- `worker-start`：启动受监督 worker。
- `send`：给 worker 发新任务或追问。
- `worker-read`：读取 worker 输出。
- `check`：检查收件箱和 worker 消息。

效果：把一个复杂任务拆给多个 Agent 并行做，并由当前 Agent 汇总结果。

### 3.6 浏览器自动化

```bash
orca tab create --url https://example.com
orca snapshot
orca click --element e3
orca fill --element e5 --value "hello"
orca keypress --key Enter
orca screenshot --format png
orca eval --expression "document.title"
```

标准流程：

1. `tab create` 或 `goto` 打开页面；
2. `snapshot` 获取无障碍树和元素引用 `e1/e2/e3`；
3. 用 `click` / `fill` / `keypress` 交互；
4. 再次 `snapshot`，因为导航后引用会变化。

适合场景：网页调试、UI 验证、自动化填写表单、读取页面状态。

### 3.7 Skills 与插件

```bash
orca skills list
orca skills get orchestration
orca plugin list
orca plugin validate ./my-plugin
orca plugin install <catalog-or-folder> --approve
```

- `skills get`：打印版本匹配的技能指南，例如 orchestration、orca-cli。
- `plugin validate`：校验插件目录或 manifest。
- `plugin install`：安装插件；涉及代码执行通常需要 `--approve`。

注意：`--approve` 意味着你明确允许插件代码执行，安装来源要可信。

### 3.8 自动化任务

```bash
orca automations list
orca automations create
orca automations runs
orca automations cancel-run <id>
```

适合场景：定时任务、周期性检查、后台自动执行。具体参数用 `orca automations create --help` 查看。

## 4. 命令使用策略

- **先 help，再执行**：`orca <command> --help` 是最准确的文档。
- **能用 `--json` 就别解析人类文本**：脚本处理优先 JSON。
- **长任务用 `worker` 或 `terminal wait`**：避免反复轮询。
- **浏览器交互每次操作后重新 snapshot**：元素引用会变化。
- **远程操作要明确 `--environment`**：避免误连到配对环境。

## 5. 常见坑

1. 没有启动 Orca runtime：大多数命令失败时先检查 `orca status`。
2. 远程与本机混淆：加 `--environment local` 或 `--environment <name>`。
3. Windows PowerShell 执行策略：npm / pnpm 脚本可能被拦截，可用 `npm.cmd`，或设置 `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`。
4. `--element` 引用过期：页面变化后必须重新 `snapshot`。
5. 给插件 `--approve` 前没看来源：插件会在本机执行代码，只装可信来源。

## 6. 一页速查

```bash
orca status --json                 # 查看运行状态
orca repo list                     # 查看仓库
orca worktree current              # 当前工作树
orca agent installed               # 可用 Agent
orca agent launch --agent codex    # 启动 Agent
orca terminal create --command "pnpm dev"
orca orchestration worker-start --spec-file task.md --agent antigravity
orca tab create --url https://example.com
orca snapshot                      # 浏览器无障碍树
orca click --element e3
orca fill --element e5 --value "hello"
orca screenshot --format png
```
