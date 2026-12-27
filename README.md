# dsh-minecraft-phone

[![GitHub](https://img.shields.io/badge/GitHub-xumotong956%2Fdsh--minecraft--phone-24292f?logo=github)](https://github.com/xumotong956/dsh-minecraft-phone)

> Run **real Minecraft: Java Edition** (and Forge modpacks) inside an Android phone's proot Linux, orchestrated by [DeepSeek Harness](https://github.com/deepseek-ai) as a plugin.

This is the method extracted from a real experiment: ARM64 Android phone, no GPU, no display, Prism 12 refuses an offline account — and still a **Forge 1.20.1 / 47.4.20 modpack with 258 mods** reached its title screen, and a Minecraft server on the LAN (`10.39.94.7:25565`) was discovered with a Forge status ping.


![Forge 1.20.1 title screen with 258 mods on an Android phone](assets/forge-menu.png)

*Forge 1.20.1-47.4.20 + 258 mods reached its title screen on an Android proot phone, rendered through Xvfb + softpipe and viewed over noVNC.*

## What it gives you

A DSH host plugin (`dsh-minecraft-phone`) with tools:

| Tool | What it does |
|---|---|
| `mc_phone_check` | arch, launcher, Java, instances, Xvfb/noVNC ports, memory, disk, processes |
| `mc_phone_import` | import a Modrinth `.mrpack` (overrides + all mods) as a Forge/Fabric/NeoForge instance |
| `mc_phone_launch` | start Xvfb + x11vnc + noVNC; launch an instance through **ElyPrism/PineconeMC** with an offline account; optional `server` auto-join |
| `mc_phone_status` | processes, log tail, VNC URLs |
| `mc_phone_stop` | stop Minecraft + display processes |

Plus `scripts/mcctl` (standalone CLI, JSON output) and `scripts/import_mrpack.py`, so the method is usable without DSH too.

## Requirements

- Android phone with a **proot Ubuntu (aarch64)** and root inside proot (as DSH Go provides)
- ~4 GB free RAM (8 GB+ recommended for big Forge packs), ~5 GB free disk for a 1.3 GB modpack + assets
- `Node.js` (DSH already has it), Python 3, Java 17/21, `Xvfb`, `x11vnc`, `websockify`, `novnc`, Mesa (llvmpipe/softpipe), `aria2` optional
- An **ARM64 launcher that supports offline accounts**: [PineconeMC / ElyPrism 11.1.2](https://github.com/ElyPrismLauncher/Launcher/releases/tag/11.1.2) (recommended) or an older Prism that allows offline. **Prism 12 does not** — its Add Offline requires a Microsoft account owning Java first.
- You must add the offline account once in the launcher UI (Ely: Accounts → Add Offline, e.g. `Player`). Use it only where you are allowed to (offline / private servers); online Mojang servers reject offline accounts.

## Install

```bash
# from a checkout (recommended while the repo is fresh)
dsh plugin --profile web add /path/to/dsh-minecraft-phone
# or once published:
dsh plugin --profile web add dsh-minecraft-phone
```

`cordis.patch.yml` inserts the `mc-phone` host row; restart DSH if the tools do not appear (in our test they appeared immediately thanks to bundle hot-loading).

## Setup in one screen

```bash
# 1. deps
apt-get install -y openjdk-17-jre-headless xvfb x11vnc novnc websockify \
  libgl1-mesa-dri libglx-mesa0 libegl1 libopenal1 libgbm1 xdotool imagemagick
# 2. non-root user for the launcher (Prism/Ely refuse root)
useradd -m -s /bin/bash mc
# 3. download PineconeMC aarch64 portable, extract to /root/workspace/minecraft/pinecone
# 4. optional: setup an instance and an offline account via the launcher UI
```

Full step-by-step, pitfalls and the Prism-12 story: [docs/MC-GUIDE.md](docs/MC-GUIDE.md).

Then, from DSH:

```text
mc_phone_check
mc_phone_import(pack="/root/workspace/lan_bridge/files/诡厄使徒_诸神黄昏1.1.5.mrpack", instance="gods")
mc_phone_launch(instance="gods", player="Player", server="10.39.94.7:25565")
mc_phone_status
```

## Environment variables

`scripts/mcctl` reads: `MC_PHONE_HOME` (default `/home/mc`), `MC_PHONE_DATA` (`$HOME/prismdata`), `MC_PHONE_USER` (`mc`), `MC_PHONE_LAUNCHER` (auto-detects ElyPrismLauncher/PrismLauncher), `MC_PHONE_DISPLAY` (`:99`), `MC_PHONE_VNC_PORT` (`5900`), `MC_PHONE_NOVNC_PORT` (`6080`), `MC_PHONE_LOG` (`/tmp/mc-phone-launch.log`).

## Honest limitations

- **No GPU**: `llvmpipe` crashed with SIGILL in `libgallium`; `GALLIUM_DRIVER=softpipe` works but is slow. Forge 258 mods took 381 s to start and ~4–11 GB RSS. Small phones may OOM.
- **Not a headless server**: this runs the real client, so it needs Xvfb + VNC (browser viewing) and stays running only while those processes live.
- **Demo vs offline**: Prism 12's Demo has no multiplayer; ElyPrism offline account enables full mode. Do not use offline accounts on servers that forbid them; Mojang online-mode servers require a real account.
- **Screens/CPU**: on a phone, starting a 258-mod pack takes minutes; use a small vanilla/Fabric instance if you just want to test.
- **Modpack compatibility**: the client must match the server's mod set; a Forge 1.20.1 pack is not the same as a 1.21.x instance.

## Video

[![cover](assets/cover.jpg)](assets/dsh_minecraft_phone.mp4)

2:49 · 1080p · 中文字幕 · [Bilibili 投稿信息](docs/BILIBILI.md)

## Repository layout

```
index.js                  Cordis host entry
lib/plugin.js             tools registered with ctx.tools
scripts/mcctl             check/launch/status/stop/import CLI
scripts/import_mrpack.py  Modrinth .mrpack importer
docs/MC-GUIDE.md          detailed setup + pitfalls
docs/VIDEO-SCRIPT.md      video script for the plugin
docs/BILIBILI.md          Bilibili title/description/tags
assets/                   screenshots, video, cover, SRT
cordis.patch.yml          bundle patch
icon.svg                  plugin icon
```

## License

MIT. Not affiliated with Mojang/Microsoft. Minecraft is a trademark of Mojang AB; you are responsible for complying with its EULA and local law.

