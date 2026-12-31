const { URL_R: url, JETON: jeton, GITHUB_RUN_ID: run, GITHUB_RUN_ATTEMPT: essai } = process.env
const charge = JSON.parse(Buffer.from(jeton.split('.')[1], 'base64url'))
const [, a, b] = /Actions\.Results:([^: ]+):([^: ]+)/.exec(charge.scp)
console.log('exp', new Date(charge.exp * 1000).toISOString(), 'now', new Date().toISOString(), charge.ac ? 'ac' : '')
const appel = async (methode, corps) => {
  const t = performance.now()
  const r = await fetch(new URL(`twirp/github.actions.results.api.v1.${methode}`, url), { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${jeton}` }, body: JSON.stringify(corps) })
  const x = await r.text()
  return [r.status, x.replace(/"signed_upload_url":"[^"]*"/, '"signed_upload_url":"…"').slice(0, 160), Math.round(performance.now() - t)]
}
const pris = { c: [], a: [] }
// départ commun
await new Promise((r) => setTimeout(r, Math.max(0, Number(process.env.DEPART) - Date.now())))
for (let n = 0; n < 60; n++) {
  const c = await appel('CacheService/CreateCacheEntry', { key: `essai-${run}-${essai}-${n}`, version: 'a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5a5' })
  const d = await appel('ArtifactService/CreateArtifact', { workflow_run_backend_id: a, workflow_job_run_backend_id: b, name: `essai-${n}`, version: 4 })
  if (c[0] === 200 && /"ok":true/.test(c[1])) pris.c.push(n)
  if (d[0] === 200 && /"ok":true/.test(d[1])) pris.a.push(n)
  if (n < 6 || c[0] >= 500 || d[0] >= 500 || c[0] === 429 || d[0] === 429) console.log(n, 'CACHE', ...c, '| ARTEFACT', ...d)
}
console.log('PRIS cache', pris.c.join(' ')); console.log('PRIS artefact', pris.a.join(' '))
