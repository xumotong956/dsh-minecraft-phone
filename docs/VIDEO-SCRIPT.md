# 插件视频脚本（草稿）

**主题**：我把真·Minecraft 塞进安卓手机，还做了一个 DSH 插件
**时长**：4–5 分钟 · 竖屏/横屏均可（B 站横屏 16:9）
**素材**：手机截图（Forge 主菜单、258 mods、VNC 页面）、插件仓库、PC 端口扫描、命令行

| 时间 | 画面 | 口播 |
|---|---|---|
| 0:00–0:15 | 黑屏白字 → Forge 主菜单“258 个模组已加载” | 这是一台没有显卡、没有显示器的安卓手机。它刚刚跑起了真正的 Minecraft Java 版，还有 258 个模组的整合包。 |
| 0:15–0:40 | 手机 proot 终端、`uname -a`、`/dev/dri` 不存在 | 条件很苛刻：ARM64、只有 CPU、DSH 自己还占着 11G 内存；官方启动器根本没有 Linux ARM64。 |
| 0:40–1:10 | Xvfb、x11vnc、noVNC 启动；浏览器 VNC 页面 | 第一步，自己造一块屏幕：Xvfb 虚拟屏 + x11vnc + noVNC，浏览器里看游戏。 |
| 1:10–1:40 | 启动 Prism 崩溃、`libgallium` SIGILL；改 `GALLIUM_DRIVER=softpipe` | 第二步，软件 OpenGL：llvmpipe 会直接崩，换 softpipe 能跑，很慢但能进主菜单。 |
| 1:40–2:10 | Prism Add Offline 弹窗；ElyPrism/PineconeMC 界面 | 第三步，卡在账号：Prism 12 的离线账号要求先绑正版微软账号。换 PineconeMC（ElyPrism 分支）离线账号 `Player`，完整模式，有多人按钮。 |
| 2:10–2:40 | 导入 .mrpack、下载 230 个 mod、Forge 47.4.20 加载 | 第四步，整合包：230 个 mod、1.04GB、加上 overrides 1.3GB；Forge 1.20.1 首次启动 381 秒。 |
| 2:40–3:10 | 主菜单 258 mods、VNC；PC 服务器 25565 状态 ping | 第五步，找服务器：扫热点网段，10.39.94.7:25565 返回 Forge 数据，客户端离线账号准备进服。 |
| 3:10–3:40 | 插件仓库、`mc_phone_check`、`mc_phone_launch` | 把整套方法做成 DSH 插件：检查环境、导入整合包、起 Xvfb/offline 启动、状态/停止，一条命令。 |
| 3:40–4:10 | 失败/踩坑画面、内存占用、诚实总结 | 坑都说清楚：CPU 慢、内存 4–11GB、258 mods 启动 6 分钟；不是官方支持，离线账号别拿去连正版在线服。 |
| 4:10–4:30 | 仓库地址、安装命令、结尾 | 仓库：github.com/…/dsh-minecraft-phone；`dsh plugin add` 就能用。你在手机上跑过什么离谱的东西？ |

**Thumbnail**：手机屏幕里是“258 个模组已加载”主菜单 + 大字“手机跑真 MC”。
**B-roll 清单**：`/root/workspace/minecraft/gods_menu.png`、`mc_running.png`、VNC 界面、`mc-guide.md`、`plugin-list`（可选）、`/tmp/prism_gods.log` 的 381 秒那行。
