/** Le banc du superviseur. */
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'

export function bancSupervision(t, confirmerNettoyage) {
  const dossier = mkdtempSync(join(tmpdir(), '2626-confinement-'))
  const nettoyer = () => rmSync(dossier, { recursive: true, force: true })
  t.after(confirmerNettoyage ? async () => {
    if (await confirmerNettoyage()) nettoyer()
  } : nettoyer)
  const script = (nom, code) => { const chemin = join(dossier, nom + '.mjs'); writeFileSync(chemin, code); return chemin }
  return { dossier, script }
}

/** Joue le script `pilote` dans un Node à part ; son code de sortie nul fait le verdict, sa sortie le diagnostic (#2586). */
export async function jouerPilote(b, pilote) {
  const enfant = spawn(process.execPath, [pilote], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMP: b.dossier, TEMP: b.dossier, TMPDIR: b.dossier } })
  let sortie = ''
  enfant.stdout.on('data', (d) => { sortie += d }); enfant.stderr.on('data', (d) => { sortie += d })
  const status = await new Promise((ok, non) => { enfant.once('error', non); enfant.once('close', ok) })
  assert.equal(status, 0, sortie)
}
