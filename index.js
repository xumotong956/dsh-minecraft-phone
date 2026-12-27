/**
 * dsh-minecraft-phone · Host half entry.
 * Thin loader with a cache-busting query so toggling the row reloads the implementation.
 */
export const name = 'dsh-minecraft-phone'
export const inject = ['tools']

export function apply(ctx, config = {}) {
    const stamp = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
    const url = new URL(`./lib/plugin.js?v=${stamp}`, import.meta.url).href
    import(url)
        .then(({ createPlugin }) => {
            const dispose = createPlugin(ctx, config)
            if (typeof ctx.effect === 'function') ctx.effect(() => () => dispose?.())
            else if (typeof ctx.on === 'function') ctx.on('dispose', () => dispose?.())
        })
        .catch((error) => {
            try { ctx.logger?.info?.('[mc-phone] load failed', error) } catch { /* ignore */ }
        })
}
export default { name, inject, apply }
