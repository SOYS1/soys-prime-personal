---
title: "节点小抄：BBR + sing-box + 内核排序"
description: "BBR 是什么、怎么开，一键装 sing-box 节点命令，以及 sing-box / Xray / mihomo / Clash 内核区别与排序。"
status: published
created: 2027-01-01
tags: [sing-box, bbr, server, proxy]
maturity: seed
type: guide
lang: zh
---

> 提醒：本文只记录通用软件安装与配置方法，整理于 2027-01-01。请遵守当地法律法规、服务商条款与网络安全要求；不要搭建未授权代理。

## 一句话版（给别人讲时先说这句）

服务端用 **sing-box**，客户端用 **mihomo**，再给服务器开 **BBR** 让它发数据更满、少丢包。

## 内核排序

1. **sing-box** —— 服务端首选。协议全、性能好、配置灵活；缺点是配置文件写起来麻烦。
2. **Xray** —— VLESS+Reality 就是它家先做的，生态大、用的人多；更新节奏慢一点。
3. **mihomo** —— 客户端内核，规则分流强（哪个网站走节点、哪个直连）；服务端一般不用它。
4. **Clash 原版** —— 已停更，别用了，现在说的 Clash 基本都是 mihomo。

示例组合：sing-box + VLESS+Reality，8443 端口。

## BBR 是什么

BBR 是 Linux 的**拥塞控制算法**，管服务器发数据包的节奏：网络堵的时候少丢包、把带宽跑得更满。它不是节点协议，是给整台机器的网络加速。

### 开 BBR（复制粘贴）

```bash
echo "net.core.default_qdisc=fq" >> /etc/sysctl.conf
echo "net.ipv4.tcp_congestion_control=bbr" >> /etc/sysctl.conf
sysctl -p
```

逐词讲：

- `echo "..."` —— 把引号里的话打印出来；
- `>>` —— 追加写到后面那个文件末尾（单个 `>` 是覆盖，两个是追加，别打错）；
- `/etc/sysctl.conf` —— 系统参数的配置文件，开机也会读它，所以写进去重启不丢；
- `net.core.default_qdisc=fq` —— 队列规则设成 fq，BBR 的搭档；
- `net.ipv4.tcp_congestion_control=bbr` —— 拥塞控制算法选 bbr；
- `sysctl -p` —— 让刚才写的配置立刻生效，不用重启。

注意：这段每跑一次就往文件里多写两行，跑一次就够了，别反复跑。

### 查 BBR 开没开

```bash
sysctl net.ipv4.tcp_congestion_control
```

输出里是 `bbr` 就是开着。

## 一键装 sing-box 节点（新机器用）

⚠️ **先看这条**：这段会覆盖 `/etc/sing-box/config.json` 并生成新密钥。**不要在已经在跑的机器上试**，一跑原来的节点链接就失效了。这是给新机器、或者帮别人装的时候用的。

```bash
apt update && apt install -y curl openssl
bash <(curl -fsSL https://sing-box.app/deb-install.sh)
UUID=$(sing-box generate uuid)
KEYS=$(sing-box generate reality-keypair)
PRIV=$(echo "$KEYS" | awk '/PrivateKey/{print $2}')
PUB=$(echo "$KEYS" | awk '/PublicKey/{print $2}')
SID=$(openssl rand -hex 8)
cat > /etc/sing-box/config.json <<EOF
{"log":{"level":"info"},"inbounds":[{"type":"vless","tag":"vless-in","listen":"::","listen_port":8443,"users":[{"uuid":"$UUID","flow":"xtls-rprx-vision"}],"tls":{"enabled":true,"server_name":"www.microsoft.com","reality":{"enabled":true,"handshake":{"server":"www.microsoft.com","server_port":443},"private_key":"$PRIV","short_id":["$SID"]}}}],"outbounds":[{"type":"direct","tag":"direct"}]}
EOF
systemctl enable --now sing-box
IP=$(curl -s ifconfig.me)
echo "vless://$UUID@$IP:8443?encryption=none&flow=xtls-rprx-vision&security=reality&sni=www.microsoft.com&fp=chrome&pbk=$PUB&sid=$SID&type=tcp#my-node"
```

逐段讲：

- `apt update && apt install -y curl openssl` —— 更新软件清单，再装两个小工具；`&&` 是"前一条成功了才跑下一条"，`-y` 是自动答 yes；
- `bash <(curl -fsSL https://sing-box.app/deb-install.sh)` —— 下载 sing-box 官方安装脚本并直接运行；
- `UUID=$(sing-box generate uuid)` —— 生成一个随机 UUID（节点的账号密码合一），存进变量 UUID；`$(...)` 是"把括号里命令的输出存下来"；
- `KEYS=$(sing-box generate reality-keypair)` —— 生成 Reality 的一对密钥；
- `PRIV=...` / `PUB=...` —— 用 awk 从那对密钥里分别挑出私钥、公钥那一行第二列；
- `SID=$(openssl rand -hex 8)` —— 随机生成 short_id；
- `cat > /etc/sing-box/config.json <<EOF ... EOF` —— 把中间那一大段 JSON 写进配置文件，里面的 `$UUID` 等会被替换成刚才生成的值；
- `systemctl enable --now sing-box` —— 让 sing-box 开机自启（enable）并且现在就启动（--now）；
- 最后两行：查本机公网 IP，拼出 `vless://` 节点链接打印出来，复制进客户端就能用。

### 两个容易踩的坑

1. **NAT 小鸡的端口**：脚本用的是 8443 端口。如果是 NAT 机（多人共用一个公网 IP），商家必须把 8443 这个端口映射给你，节点才连得上；没映射的话，要把脚本里两处 `8443`（配置里的 listen_port 和最后链接里的 :8443）都改成商家分给你的端口。
2. **打印的 IP**：`curl -s ifconfig.me` 查到的是出口 IP。NAT 机上这个 IP 是大家共用的，配合上面映射好的端口才能用；如果连不上，先查端口映射，再查 IP 对不对。

## 常用检查命令

```bash
systemctl status sing-box        # 看 sing-box 在不在跑
journalctl -u sing-box -n 50     # 看最近 50 行日志，报错先看这里
sysctl net.ipv4.tcp_congestion_control   # 查 BBR
```
