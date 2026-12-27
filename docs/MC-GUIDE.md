# 在 Android 手机 proot 里跑真·Minecraft Java 版（本机实测方法）

> 环境：Android 手机里的 Ubuntu 24.04 proot（DSH Go 所在环境），aarch64，无 GPU/无显示器；本机 DSH 0.2.2-rc.1；0 credits。
> 结果：Mojang 官方 Minecraft **Java Edition 1.21.4 Demo** 成功进世界；通过 Xvfb + VNC 在浏览器里看/操作。

## 0. 结论先讲
1. 用 **Prism Launcher 官方 Linux ARM64 便携版**（Mojang 官方启动器没有 Linux ARM64）。
2. 用系统 **OpenJDK 21**；Minecraft 1.21.4 需要 Java 21（最新 26.x 要 Java 25，别选错）。
3. 显示：**Xvfb** 虚拟屏 + **x11vnc** + **noVNC**，浏览器看。
4. 图形：**GALLIUM_DRIVER=softpipe** + `LIBGL_ALWAYS_SOFTWARE=1`；**llvmpipe 会 SIGILL 崩溃在 libgallium**，必须换 softpipe。
5. Prism **拒绝 root 运行**：必须新建非 root 用户（如 `mc`），用 `su - mc` 跑。
6. 无账号只能 **Demo 模式**（Play Demo World）；完整版要登录拥有 Java 版的微软账号。

## 1. 装依赖
```bash
apt-get update
apt-get install -y openjdk-21-jre-headless xvfb x11vnc novnc websockify \
  libgl1-mesa-dri libglx-mesa0 libegl1 libopenal1 libgbm1 xdotool imagemagick
java -version   # 应为 21.x, aarch64
```

## 2. 建非 root 用户 + 目录
```bash
id mc || useradd -m -s /bin/bash mc
mkdir -p /home/mc/prismdata/instances/test
# Prism 程序放 /root/workspace/minecraft/prism（下文路径按你的实际改）
chmod -R a+rX /root/workspace/minecraft/prism
chmod a+rx /root /root/workspace /root/workspace/minecraft 2>/dev/null
```

## 3. 下 Prism Launcher ARM64 便携版（~50MB）
```bash
cd /root/workspace/minecraft
aria2c -x 8 -s 8 -k 1M -o prism.tar.gz \
  "https://github.com/PrismLauncher/PrismLauncher/releases/download/12.0.0/PrismLauncher-Linux-aarch64-Qt6-Portable-12.0.0.tar.gz"
tar xzf prism.tar.gz -C prism
```
（GitHub 直连慢；可重试/用镜像。不要再下载 AppImage，便携版就行。）

## 4. 实例配置（在 Xvfb 和 Prism 启动前写好）
`/home/mc/prismdata/instances/test/mmc-pack.json`：
```json
{"components":[{"important":true,"uid":"net.minecraft","version":"1.21.4"}],"formatVersion":1}
```
`/home/mc/prismdata/instances/test/instance.cfg`（关键项）：
```ini
[General]
ConfigVersion=1.3
InstanceType=OneSix
name=test
OverrideMemory=true
MinMem=512
MaxMem=1024
OverrideJava=true
OverrideJavaLocation=true
JavaPath=/usr/bin/java
AutomaticJava=false
```
> 重点：`OverrideJavaLocation=true` + `JavaPath=/usr/bin/java` + `AutomaticJava=false`，否则 Prism 会去 GitHub 下 49MB 的 Mojang Java，慢且没必要。`OverrideJava=true` 只是允许覆盖 Java 参数，别只写它。
> 内存：手机内存紧，1GB 堆 + softpipe 够跑 Demo；如果充裕可调到 1536。

## 5. 虚拟屏、VNC（各自常驻）
```bash
Xvfb :99 -screen 0 1280x720x24 -ac +extension GLX +render -noreset &
x11vnc -display :99 -forever -shared -nopw -rfbport 5900 -noxdamage &
websockify --web=/usr/share/novnc 6080 127.0.0.1:5900 &
```
浏览器打开：`http://<手机局域网IP>:6080/vnc.html?autoconnect=1&resize=scale`
（热点里本机 IP 是 10.39.94.68；如果打不开，先排查客户端连接/端口。）

验证 GL：
```bash
DISPLAY=:99 LIBGL_ALWAYS_SOFTWARE=1 GALLIUM_DRIVER=softpipe glxinfo -B
# 应显示 OpenGL renderer: softpipe，Max core profile 3.3
```

## 6. 启动 Prism（作为 mc 用户）
```bash
su - mc -c 'cd /home/mc && export DISPLAY=:99 LIBGL_ALWAYS_SOFTWARE=1 GALLIUM_DRIVER=softpipe MESA_GL_VERSION_OVERRIDE=3.3 QT_QPA_PLATFORM=xcb && /root/workspace/minecraft/prism/PrismLauncher -d /home/mc/prismdata -l test'
```
第一次会弹 **Quick Setup**（语言 → 外观 → 账号页），用 noVNC/xdotool 点：
- Next → Next → **Finish**（不要登录，先 Demo）
- 然后 “No Accounts” → **No**
- “Play demo?” → **Play Demo**
- “Choose your demo mode player name” → 默认 Player → **OK**
之后自动下载库 + 资源（~500MB，10–20 分钟，`resources.download.minecraft.net` 偶尔 HTTP/2 报错，会重试，别打断）。
下载完会进 Demo 主菜单：**Play Demo World → Continue Playing**（首次世界生成 1–2 分钟）。

**如果 Prism 显示 Java 下载 49MB 的 OpenJDK**：说明实例没吃到 `OverrideJavaLocation`/`JavaPath`；退出 Prism，把第 4 节配置核对一遍，再启动（它第一次可能改写 cfg，要重新写）。

## 7. 无账号/完整版
- 默认走 **Demo**：5 个游戏日、约 1h40m；可玩，足够验证。
- 完整版：Prism → Accounts → 用**拥有 Minecraft Java 版的微软账号**登录（自己点登录，不要把密码/令牌贴给别人/脚本）；或官方启动器（但官方只有 x86_64，这里不行）。
- 实测 `-o name` 离线参数在本机仍弹 Demo 确认，没走通；别依赖它。
- 无声音（没音频设备，OpenAL 可能报错但不影响画面）。

## 8. 已知坑
| 现象 | 原因/解法 |
|---|---|
| 启动 12 秒后崩溃，`hs_err` 里 `libgallium`、SIGILL、Render thread | llvmpipe JIT 指令问题 → 用 `GALLIUM_DRIVER=softpipe` + `LIBGL_ALWAYS_SOFTWARE=1` |
| Prism 提示“should not be run as root” | 用非 root 用户 `mc`；必须给程序目录 a+rX |
| 自动下载 OpenJDK 49MB、很慢 | Prism 没识别系统 Java → 第 4 节配置 |
| 资源下载大量 HTTP/2 error | 网络抖动；Prism 会重试；保持网络，可稍等；不要用 `-Xmx` 太大 |
| 世界生成很慢 | softpipe；属正常；CPU 单/双核吃满；等 |
| noVNC 打不开 6080 | 确认浏览器能访问手机局域网 IP；VNC 端口是否监听；连不上可改 `adb forward` / 用同 Wi-Fi |
| 怎么选版本 | 1.21.4（Java 21）最稳；26.x 需要 Java 25，本机没装 |
| 完整版要求 | 微软账号 + 正版授权；Demo 不需要登录 |

## 9. 文件/命令清单
- Prism 便携包：`/root/workspace/minecraft/prism.tar.gz`（50MB）
- 实例：`/home/mc/prismdata/instances/test/{instance.cfg,mmc-pack.json}`
- 启动命令：见第 6 节
- 证据截图：`mc_running.png`（1.21.4 Demo 世界）
- 本机运行中的进程：Xvfb :99、x11vnc :5900、websockify :6080、Prism、Java；**这些进程停掉游戏就没了**。
- 0 credits；全程未调用 3D 生成/商店。

---

## 10. 补充：Prism 12 的离线限制与 PineconeMC/ElyPrism 方案

Prism Launcher 12 的 **Accounts → Add Offline** 要求先绑定一个拥有 Java 版的微软账号（弹窗原文：`You must add a Microsoft account that owns Minecraft before you can add an offline account.`）。所以 Prism 12 无账号时只能进入 Demo 模式，Demo 没有“多人游戏”入口。

**可用替代**：PineconeMC（ElyPrismLauncher 的分支）11.1.2 的 Linux aarch64 便携版；它的 Accounts 里有 **Add Offline**，直接建离线账号（如 `Player`）即可进入完整模式（设置 → Accounts → Add Offline）。PCL2 在 Windows 上同理，但手机用不了 PCL2。

- 下载：`https://github.com/ElyPrismLauncher/Launcher/releases/tag/11.1.2` 的 `PineconeMC-Linux-aarch64-Qt6-Portable-11.1.2.tar.gz`
- 解压，与 Prism 共用数据目录 `-d /home/mc/prismdata`；实例 `gods`、资产/库都可复用
- 首次运行可能会提示更新；点 Skip/Remind 即可
- 启动命令（离线账号名 Player）：
  ```bash
  su - mc -c 'export DISPLAY=:99 LIBGL_ALWAYS_SOFTWARE=1 GALLIUM_DRIVER=softpipe MESA_GL_VERSION_OVERRIDE=3.3 QT_QPA_PLATFORM=xcb; \
    /root/workspace/minecraft/pinecone/ElyPrismLauncher -d /home/mc/prismdata -l gods -a Player -s 10.39.94.7:25565'
  ```
- `-s` 可直接自动加入服务器；PC 服务器为 Forge 1.20.1 时，客户端必须装同一整合包
- 离线账号只适用于 `online-mode=false` 的服务器；官方在线服务器会拒绝
- 2080Ti/手机 CPU 软渲染都很慢：Forge 258 模组首次进主菜单约 6 分钟，Java RSS 可到 4–11GB；手机内存不足时会 OOM

## 11. 插件 dsh-minecraft-phone 的工具

安装插件后（`dsh plugin --profile web add <repo>`）可用的工具：
- `mc_phone_check` — 检查 Java、ElyPrism、实例、Xvfb/noVNC、端口、内存、进程
- `mc_phone_import` — 导入 `.mrpack`（解压 overrides + 下载 mods + 写 Forge/Fabric 实例）
- `mc_phone_launch` — 起 Xvfb + x11vnc + noVNC；用 ElyPrism 离线账号启动实例，可选 `server` 自动进服
- `mc_phone_status` / `mc_phone_stop` — 状态/停止
- 工具通过 `scripts/mcctl` 与 `scripts/import_mrpack.py` 实现，路径可用 `MC_PHONE_*` 环境变量覆盖
