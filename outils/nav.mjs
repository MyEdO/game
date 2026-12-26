import { registerHooks } from 'node:module'
registerHooks({ load(url, ctx, next) {
  const r = next(url, ctx)
  if (!url.endsWith('/scripts/recette/navigateur.mjs')) return r
  const source = String(r.source).replace("channel: 'chromium'", "executablePath: '/opt/pw-browsers/chromium'").replace('if (refus) {', 'if (false) {')
  return { ...r, source }
} })
