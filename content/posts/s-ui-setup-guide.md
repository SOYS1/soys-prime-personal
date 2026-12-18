---
title: "S-UI 搭建与使用"
description: "从安装 S-UI 面板、创建入站节点，到客户端导入使用的初版实践记录。"
status: published
created: 2026-12-18
tags: [s-ui, sing-box, server]
maturity: seed
type: guide
lang: zh
---

S-UI 是基于 **sing-box** 的 Web 管理面板。它不是 3x-ui / Xray 面板，配置逻辑不能直接照搬。本文记录一条最小可跑通的搭建路径：安装面板 → 登录 → 创建入站节点 → 客户端导入。

> 提醒：本文只记录通用软件安装与配置方法，整理于 2026-12-18。请遵守当地法律法规、服务商条款与网络安全要求；不要搭建未授权代理或把面板暴露在公网后长期不维护。

## 1. 准备条件

- 一台 Debian / Ubuntu VPS；
- 有 root 权限或可 `sudo`；
- 一个用于 SSH 登录的终端；
- 云服务器安全组放行面板端口和节点端口；
- 建议准备域名，便于后续 HTTPS / TLS。

## 2. 一键安装

官方项目：<https://github.com/alireza0/s-ui>

在服务器上执行：

```bash
bash <(curl -Ls https://raw.githubusercontent.com/alireza0/s-ui/main/install.sh)
```

这是 `curl | bash` 形式，依赖 `bash`；Debian / Ubuntu 默认可用。执行前建议先预览脚本：

```bash
curl -Ls https://raw.githubusercontent.com/alireza0/s-ui/main/install.sh | less
```

如果 `main` 分支拉取失败，可尝试：

```bash
bash <(curl -Ls https://raw.githubusercontent.com/alireza0/s-ui/master/install.sh)
```

安装完成后，注意看脚本输出，里面会给出：

- 面板访问地址；
- 默认账号；
- 默认密码；
- 管理命令。

常见面板地址形如：

```text
http://服务器IP:2095/app/
```

常见默认账号密码是 `admin / admin`，但**必须以安装脚本输出为准**。首次登录后第一件事就是改密码。

## 3. 防火墙与安全组

至少放行面板端口：

```bash
ufw allow 2095/tcp
```

如果节点使用 TCP 端口：

```bash
ufw allow 节点端口/tcp
```

如果节点使用 Hysteria2 / TUIC 等 UDP 协议：

```bash
ufw allow 节点端口/udp
```

云厂商控制台里的安全组也要同步放行对应端口。很多“装好了但打不开”的问题，都是只改了系统防火墙，忘了云平台安全组。

## 4. 登录面板

1. 浏览器打开安装输出里的面板地址；
2. 输入默认账号密码；
3. 立刻修改密码；
4. 检查面板版本和服务状态；
5. 如果准备长期使用，建议绑定域名并开启 HTTPS。

管理命令通常是：

```bash
s-ui
```

用它查看状态、重置密码或执行面板维护操作。具体菜单以当前版本为准。

## 5. 创建节点

在 S-UI 里，普通“给用户连接的节点”通常是 **Inbound / 入站**，不是 Outbound / 出站。

### 5.1 创建 Inbound

进入：

```text
Inbounds / 入站 → Add Inbound / 添加入站
```

常见需要填写：

| 项目 | 说明 |
|---|---|
| 协议 | VLESS、VMess、Trojan、Shadowsocks、Hysteria2、TUIC 等 |
| 监听地址 | 通常 `0.0.0.0` |
| 端口 | 选一个未被占用的端口 |
| 用户 UUID / 密码 | 面板可自动生成 |
| 传输方式 | TCP、WebSocket、gRPC、QUIC 等，取决于协议 |
| TLS / Reality | 需要域名或证书参数时启用 |
| 备注 | 给自己看的节点名，建议写清协议和用途 |

### 5.2 保存并启用

保存后检查：

- Inbound 状态是否为启用；
- 端口是否监听：`ss -lntp | grep '<端口>'   # 例如 grep 2095`；
- 防火墙/安全组是否放行；
- 用户是否创建成功；
- 是否能生成分享链接或二维码。

### 5.3 获取节点链接

在入站列表里，一般可以通过二维码 / 分享按钮获取：

- 单个节点分享链接；
- 二维码；
- 订阅链接（如果启用了订阅功能）。

复制该链接，下一步导入客户端。

## 6. 客户端使用节点

常见客户端：

- v2rayN / v2rayNG；
- NekoBox；
- Clash Meta / Mihomo；
- sing-box 客户端。

两种方式：

### 方式 A：导入分享链接

1. 复制 S-UI 生成的节点分享链接；
2. 在客户端里选择“从剪贴板导入”；
3. 节点出现在列表后，改名、测试延迟；
4. 选择该节点并开启代理。

### 方式 B：导入订阅

1. 复制 S-UI 的订阅 URL；
2. 在客户端中添加订阅；
3. 更新订阅；
4. 从订阅组中选择节点。

如果节点连不上，按顺序检查：

1. 面板里 Inbound 是否启用；
2. 端口是否被防火墙放行；
3. 协议、UUID、端口、传输方式是否与客户端一致；
4. 是否启用了 TLS / Reality 但客户端没填对应参数；
5. 服务器时间是否正确；
6. 客户端是否支持该协议。

## 7. 长期使用建议

- 面板不要长期裸奔；修改默认密码、绑定域名、开启 HTTPS；
- 只开放必要端口；
- 定期更新 sing-box / S-UI；
- 给节点和入站写清楚备注；
- 不要把面板地址、账号密码、订阅链接发到公开笔记；
- 如果这是一台长期服务器，建议单独记录安装日期、版本、端口、协议和恢复方式。

## 8. 最小复盘清单

```text
[ ] VPS 可 SSH 登录
[ ] S-UI 安装完成
[ ] 面板地址可访问
[ ] 默认密码已修改
[ ] 防火墙 / 安全组已放行
[ ] Inbound 创建并启用
[ ] 分享链接可导入客户端
[ ] 节点延迟测试通过
[ ] 已记录版本、端口、协议
```

这篇先做到“能跑起来、能复盘”。后续如果真的长期使用，再单独补 HTTPS、Reality、订阅、多用户和备份。
