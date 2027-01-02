// LE CHARGEMENT D'UNE ENTRÉE D'HÔTE (`entreeDHote`) : Vite la bâtit en un seul paquet, que Node importe. Les modules du
// dépôt se transforment ensemble, une fois, au lieu d'un aller-retour du module runner par module (MyEdO/game#6576).
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'vite'

const RACINE = fileURLToPath(new URL('..', import.meta.url))

/** Dans un module du dépôt, `import.meta.url` vaut l'URL de son fichier source, pas celle du paquet. */
const urlDuFichierSource = {
  name: 'hote-url-source',
  enforce: 'pre',
  transform: (code, id) => (id.startsWith('\0') || !code.includes('import.meta.url')
    ? null
    : { code: code.replaceAll('import.meta.url', JSON.stringify(pathToFileURL(id.split('?')[0]).href)), map: null }),
}

/** Une dépendance hors du dépôt (`node_modules`, module de Node) reste externe, à l'URL que Node lui résout. */
const dependancesExternes = {
  name: 'hote-externes',
  enforce: 'pre',
  resolveId: (cible) => (/^[./\0]/.test(cible) || isAbsolute(cible) || cible.startsWith('virtual:')
    ? null
    : { id: import.meta.resolve(cible), external: true }),
}

/** Les exports de l'entrée d'hôte `{ entree, greffons }`, `import.meta.env.DEV` vrai hors de `NODE_ENV=production`. Son
 *  paquet vit dans un dossier temporaire, retiré sitôt importé, sous un segment `node_modules` que Vitest laisse à
 *  l'import natif de Node. */
export async function chargerLHote({ entree, greffons }) {
  process.env.NODE_ENV ||= 'development'
  const { output: [{ code }] } = await build({
    root: RACINE,
    configFile: false,
    envDir: false,
    publicDir: false,
    logLevel: 'silent',
    mode: 'development',
    plugins: [...greffons, urlDuFichierSource, dependancesExternes],
    build: { ssr: true, write: false, target: 'esnext', rolldownOptions: { input: entree, output: { codeSplitting: false } } },
  })
  const dossier = mkdtempSync(join(tmpdir(), 'wfrp-hote-'))
  try {
    mkdirSync(join(dossier, 'node_modules'))
    const paquet = join(dossier, 'node_modules', 'hote.mjs')
    writeFileSync(paquet, code)
    return await import(pathToFileURL(paquet).href)
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }
}
