import { Session } from 'node:inspector/promises'
import { appendFileSync } from 'node:fs'
import { afterAll } from 'vitest'

if (process.env.WFRP_PROFIL) {
  const g = globalThis
  const demarrer = async () => {
    const s = (g.__zzProfil ??= { s: null, t: 0 })
    if (!s.s) { s.s = new Session(); s.s.connect(); await s.s.post('Profiler.enable'); await s.s.post('Profiler.setSamplingInterval', { interval: 5000 }) }
    if (!s.t) { await s.s.post('Profiler.start'); s.t = Date.now() }
  }
  await demarrer()
  afterAll(async () => {
    const p = g.__zzProfil
    if (Date.now() - p.t < 20000) return
    const { profile } = await p.s.post('Profiler.stop')
    p.t = 0
    const N = new Map(profile.nodes.map((n) => [n.id, n])), par = new Map()
    for (const n of profile.nodes) for (const c of n.children ?? []) par.set(c, n.id)
    const self = new Map()
    profile.samples.forEach((x, i) => self.set(x, (self.get(x) ?? 0) + profile.timeDeltas[i]))
    const nom = (n) => `${n.callFrame.functionName || '(anon)'} ${n.callFrame.url.split('/').slice(-2).join('/')}:${n.callFrame.lineNumber + 1}`
    const S = {}, T = {}, A = {}
    for (const [id, d] of self) {
      const k0 = nom(N.get(id)); S[k0] = (S[k0] ?? 0) + d
      const vus = new Set(), arcs = new Set()
      let enfant = null
      for (let j = id; j !== undefined; j = par.get(j)) {
        const k = nom(N.get(j))
        if (!vus.has(k)) { vus.add(k); T[k] = (T[k] ?? 0) + d }
        if (enfant) { const a = `${k} > ${enfant}`; if (!arcs.has(a)) { arcs.add(a); A[a] = (A[a] ?? 0) + d } }
        enfant = k
      }
    }
    const garder = (o, min) => Object.fromEntries(Object.entries(o).filter(([, v]) => v > min))
    appendFileSync(`/tmp/zz-profil-${process.pid}.jsonl`, JSON.stringify({ S: garder(S, 9000), T: garder(T, 40000), A: garder(A, 60000) }) + '\n')
    await demarrer()
  }, 120000)
}
