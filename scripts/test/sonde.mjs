import { createHash } from 'node:crypto'
const service = process.env.WFRP_FILE_SERVICE, jeton = process.env.WFRP_FILE_JETON
const court = (s) => createHash('sha1').update(s).digest('hex').slice(0, 12)
const long = (s) => createHash('sha256').update(s).digest('hex')
const essai = async (nom, corps) => {
  const r = await fetch(new URL('twirp/github.actions.results.api.v1.CacheService/CreateCacheEntry', service), {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${jeton}` }, body: JSON.stringify(corps), signal: AbortSignal.timeout(20_000),
  })
  const t = (await r.text()).replace(/"signed_upload_url":"[^"]*"/, '"signed_upload_url":"…"')
  console.log(nom, r.status, t.slice(0, 600))
}
const cle = `sonde-${process.env.GITHUB_RUN_ID}`
await essai('court', { key: `${cle}-a`, version: court('a') })
await essai('court encore', { key: `${cle}-a`, version: court('a') })
await essai('sha256', { key: `${cle}-b`, version: long('b') })
await essai('sha256 encore', { key: `${cle}-b`, version: long('b') })
await essai('sha256 et metadata', { metadata: undefined, key: `${cle}-c`, version: long('c') })
