/**
 * dsh-minecraft-phone · Host tools.
 * Tools shell out to ../scripts/mcctl, which wraps an ARM64 ElyPrism/Prism launcher,
 * Xvfb + x11vnc + noVNC and offline Minecraft/Forge instances on an Android proot phone.
 */
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const execFileP = promisify(execFile)
const HERE = path.dirname(fileURLToPath(import.meta.url))
const MCCTL = path.resolve(HERE, '..', 'scripts', 'mcctl')
const PY = process.env.MC_PHONE_PYTHON || 'python3'
const OUTPUT_TEXT = (text) => ({ type: 'text', text })

function out(render) {
    return {
        schema: {
            type: 'object', additionalProperties: true,
            required: ['status'],
            properties: {
                status: { type: 'string', enum: ['ok', 'error'] },
                summary: { type: 'string' },
                data: { type: 'object', additionalProperties: true },
                error: { type: 'object', additionalProperties: true },
            },
        },
        render: (args, value) => OUTPUT_TEXT(value.summary || (value.status === 'ok' ? 'ok' : JSON.stringify(value.error || value))),
    }
}

async function mcctl(args, timeout = 900000) {
    try {
        const { stdout, stderr } = await execFileP(PY, [MCCTL, ...args], { timeout, maxBuffer: 8 * 1024 * 1024 })
        const lines = `${stdout || ''}`.trim().split('\n')
        const last = lines[lines.length - 1] || '{}'
        return JSON.parse(last)
    } catch (error) {
        return { ok: false, error: { message: String(error), stderr: String(error?.stderr || '').slice(-1200) } }
    }
}

function toolResult(r, fallbackSummary) {
    if (r && r.ok) return { status: 'ok', summary: fallbackSummary || 'ok', data: r }
    return { status: 'error', summary: fallbackSummary || 'failed', error: r?.error || { message: 'unknown error' }, data: r || {} }
}

export function createPlugin(ctx) {
    ctx.tools.register({
        name: 'mc_phone_check',
        description: 'Check this Android proot phone for Minecraft readiness: arch, launcher (ElyPrism/Prism), Java, instances, Xvfb/VNC, ports, memory/disk and running processes.',
        parameters: { type: 'object', additionalProperties: false, properties: {} },
        output: out(),
        async execute() {
            const r = await mcctl(['check'], 60000)
            const s = r.ok
                ? `launcher=${r.launcher || 'missing'} · java=${r.java || 'missing'} · instances=${(r.instances || []).map(i => i.id).join(',') || 'none'} · vnc=${r.novnc ? 'up' : 'down'}`
                : 'check failed'
            return toolResult(r, s)
        },
        isConcurrencySafe: () => true,
        presentCall: () => ({ card: 'generic', title: '检查手机 Minecraft 环境', kind: 'other' }),
    })

    ctx.tools.register({
        name: 'mc_phone_launch',
        description: 'Launch a Minecraft Java / Forge instance on this phone in the background: starts Xvfb + x11vnc + noVNC, uses the installed ARM64 launcher (ElyPrism/Pinecone must have an offline account), uses software OpenGL (softpipe). Returns a VNC URL and log path. Forge first launch can take 5–10+ minutes on CPU.',
        parameters: {
            type: 'object', additionalProperties: false,
            properties: {
                instance: { type: 'string', description: 'Instance id under the launcher data dir (default gods).' },
                player: { type: 'string', description: 'Offline account profile name (default Player).' },
                server: { type: 'string', description: 'Optional server address host:port to auto-join (e.g. 10.39.94.7:25565).' },
            },
        },
        output: out(),
        async execute(args) {
            const a = ['launch', '--instance', args.instance || 'gods', '--player', args.player || 'Player']
            if (args.server) a.push('--server', args.server)
            const r = await mcctl(a, 120000)
            return toolResult(r, r.ok ? `已启动 ${args.instance || 'gods'}；VNC: ${(r.vnc_urls || []).slice(0, 2).join(' | ')}` : '启动失败')
        },
        isConcurrencySafe: () => false,
        presentCall: () => ({ card: 'generic', title: '启动手机 Minecraft', kind: 'other' }),
    })

    ctx.tools.register({
        name: 'mc_phone_status',
        description: 'Show running Minecraft/launcher/Xvfb/VNC processes, recent launch log lines and the noVNC URLs for the phone-hosted game.',
        parameters: { type: 'object', additionalProperties: false, properties: {} },
        output: out(),
        async execute() {
            const r = await mcctl(['status'], 60000)
            return toolResult(r, r.ok ? `进程 ${ (r.processes || []).length } 个；VNC: ${(r.vnc_urls || []).slice(0, 1).join('')}` : '状态查询失败')
        },
        isConcurrencySafe: () => true,
        presentCall: () => ({ card: 'generic', title: '查看手机 Minecraft 状态', kind: 'other' }),
    })

    ctx.tools.register({
        name: 'mc_phone_stop',
        description: 'Stop the phone hosted Minecraft/launcher and the Xvfb/x11vnc/websockify display processes. Does not touch DSH itself.',
        parameters: { type: 'object', additionalProperties: false, properties: {} },
        output: out(),
        async execute() {
            const r = await mcctl(['stop'], 60000)
            return toolResult(r, r.ok ? `已停止 ${ (r.killed || []).length } 个进程` : '停止失败')
        },
        isConcurrencySafe: () => false,
        presentCall: () => ({ card: 'generic', title: '停止手机 Minecraft', kind: 'other' }),
    })

    ctx.tools.register({
        name: 'mc_phone_import',
        description: 'Import a Modrinth .mrpack into a new Forge/Fabric/NeoForge instance: extracts overrides and downloads all mods/resourcepacks listed in modrinth.index.json. Large packs take a long time (1GB+); cannot be cancelled from the tool.',
        parameters: {
            type: 'object', additionalProperties: false,
            required: ['pack', 'instance'],
            properties: {
                pack: { type: 'string', description: 'Absolute path to the .mrpack file.' },
                instance: { type: 'string', description: 'New instance id under the launcher data dir.' },
            },
        },
        output: out(),
        async execute(args) {
            const r = await mcctl(['import', args.pack, args.instance], 3600000)
            return toolResult(r, r.ok ? `已导入 ${args.instance}（${r.files || '?'} 个文件，${r.seconds || '?'}s）` : '导入失败')
        },
        isConcurrencySafe: () => false,
        presentCall: () => ({ card: 'generic', title: '导入整合包', kind: 'other' }),
    })

    return () => { /* tools are unregistered with the plugin row */ }
}
