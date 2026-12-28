// Les fiches du Compendium du jeu sous chaque édition : la même projection que son écran, sans hôte.
import { fileURLToPath } from 'node:url'
import { runnerImport } from 'vite'
import { tableTotale } from '../../../src/lib/tableTotale.ts'
import { entreeDHote } from '../../entree-d-hote.mjs'

const RACINE = fileURLToPath(new URL('../../..', import.meta.url))

/** Une rangée au choix, écrite comme son écran l'écrit ; les spécialisations d'une seule Compétence n'en répètent pas le nom. */
function choixEnClair({ category, advancement: { pick, of } }, libelle) {
  const noms = of.map((x) => /^(.+?) \((.+)\)$/.exec(libelle(category, x)))
  return new Set(noms.map((n) => n?.[1])).size === 1 && noms[0] ? `${noms[0][1]}, ${pick} parmi : ${[...new Set(noms.map((n) => n[2]))].join(', ')}` : libelle(category, { pick, of })
}
const ecrireLesChoix = (sections, libelle) => sections?.map((s) => ({ ...s, rows: s.rows.map((r) => (r.t === 'choice' ? { t: 'chip', label: choixEnClair(r, libelle) } : r)) }))

/** `{ '4e': { spells: CodexItem[], … }, '5e': … }`, une clé par catégorie du Compendium. */
export async function compendiumParEdition() {
  const entree = entreeDHote('guide-des-regles', [
    "export { composerLeJeu } from '/src/hote/catalogue.ts';",
    "export { categoriesOffertes, ouvrirLeCompendium } from '/src/noyau/codex/session.ts';",
    "export { CODEX_GROUPS } from '/src/noyau/codex/registry.ts';",
    "export { coeurSchema } from '/src/data/schemas/grammaire/valeurs/enums.ts';",
    "export { advancementLabel } from '/src/data/index.ts';",
  ])
  const { module: m } = await runnerImport(entree.id, {
    root: RACINE, configFile: false, logLevel: 'silent', plugins: entree.greffons, server: { fs: { strict: false } },
  })
  return tableTotale(m.coeurSchema.options, (coeur) => {
    const session = m.ouvrirLeCompendium(null, [], undefined, m.composerLeJeu({ regles: {}, coeur }), coeur)
    return Object.fromEntries(m.CODEX_GROUPS.flatMap((famille) => m.categoriesOffertes(session, famille)).map(({ categorie, entrees }) => [categorie.key, entrees.map((e) => ({
      ...e, sections: ecrireLesChoix(e.sections, m.advancementLabel), tabs: e.tabs?.map((o) => ({ ...o, sections: ecrireLesChoix(o.sections, m.advancementLabel) })),
    }))]))
  })
}
