// INTÉGRITÉ du registre de chapitres de l'Atlas (`scripts/raw/chapitres.json`, #1825 lot E) : un
// numéro de chapitre est une PROMESSE sur le disque, et un `book` une PROMESSE sur le registre des
// livres — deux choses qu'un schéma ne peut pas tenir (zod ne voit ni `Source/` ni l'autre fichier).
// La garde vit donc ICI, lit les chapitres par la porte du Source (`violationsDesLivres`) et les résout par
// `fichierDuChapitre`, et tourne sous `npm run test:raw` — la lane des gardes Atlas à accès disque.
// Le CONTRAT : tout `book` est l'id d'un livre COUVERT par l'Atlas (porteur d'un `dir`) ; tout `ch`
// résout un fichier ; tout `catalogue` est produit par `build-catalogs.mjs` ; aucun motif ne porte
// de réf citable ; aucun doublon ; et l'ORDRE du fichier est celui du rendu.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { estLivreExtrait, refRe, REGISTRE_CHAPITRES, REGISTRE_LIVRES } from './_lib.mjs'
import { idsDeCatalogue } from './build-catalogs.mjs'
import { violationsDesLivres } from '../source/porteDuSource.mjs'
import { fichierDuChapitre } from '../../src/data/schemas/source/decoupe/chapitre.ts'
import { tablesOf } from '../../src/data/schemas/source/decoupe/tables-de-section.ts'
import { lireEnTetes } from './lib/schema-de-progression.mjs'

const { horsRegle, enCatalogue, entites } = REGISTRE_CHAPITRES
const TOUTES = [
  ...horsRegle.map((e) => ({ ...e, ou: 'horsRegle' })),
  ...enCatalogue.map((e) => ({ ...e, ou: `enCatalogue (${e.catalogue})` })),
  ...entites.map((e) => ({ ...e, ou: 'entites' })),
]
/** Les listes dont chaque entrée porte un MOTIF. */
const MOTIVEES = [['horsRegle', horsRegle], ['entites', entites]]
/** Les livres COUVERTS par l'Atlas : ceux dont le `dir` porte des chapitres sur disque. */
const LIVRES_COUVERTS = new Map(REGISTRE_LIVRES.filter(estLivreExtrait).map((b) => [b.id, b]))
/** Le chapitre n°`ch` parmi ceux d'un livre que la porte passe à l'invariant (`fichierDuChapitre`), ou `undefined`. */
const chapitreN = (chapitres, ch) => {
  const fichier = fichierDuChapitre(chapitres.map((c) => c.fichier), ch)
  return chapitres.find((c) => c.fichier === fichier)
}

test('#1825 : tout `book` est l’id d’un livre du registre COUVERT par l’Atlas (porteur d’un `dir`)', () => {
  const inconnus = TOUTES.filter((e) => !LIVRES_COUVERTS.has(e.book)).map((e) => `${e.book} ${e.ch} (${e.ou})`)
  assert.deepEqual(
    inconnus,
    [],
    'un `book` est l’`id` STABLE d’un livre de `src/data/books.json`, jamais son sigle, et un livre ' +
      `sans \`dir\` n’a pas de chapitre sur disque à désigner :\n${inconnus.join('\n')}`,
  )
})

test('#1825 : tout `ch` résout un fichier-chapitre sous le `dir` de son livre', () => {
  const morts = violationsDesLivres(
    (chapitres, cites) => cites.filter((e) => !chapitreN(chapitres, e.ch)).map((e) => `${e.ch} (${e.ou}) — aucun fichier-chapitre n°${e.ch}`),
    { cites: TOUTES.filter((e) => LIVRES_COUVERTS.has(e.book)) },
  )
  assert.deepEqual(morts, [], 'des chapitres déclarés ne résolvent AUCUN fichier')
})

// JEU DE CLÉS FERMÉ. Sans lui, une faute de frappe est SILENCIEUSE : `de` au lieu de `from` sur la
// seule entrée à plage la ferait transcrire le chapitre ENTIER dans son catalogue, et aucune autre
// garde ne bouge (le déplié `{ book, catalogue, ...spec }` de `_lib.mjs#cataloguesDe` passe la clé
// inconnue telle quelle à `chapterFile`, qui la voit comme « aucune plage »). Un schéma zod ne peut
// pas tenir ce fichier (il est hors `src/data`) : le contrat vit ici, et il est EXACT — toute clé
// hors de la liste rougit, et `to`/`title` n'ont de sens qu'avec le `from` qui ouvre la plage.
const CLES = {
  horsRegle: { obligatoires: ['book', 'ch', 'motif'], facultatives: [] },
  enCatalogue: { obligatoires: ['book', 'ch', 'catalogue'], facultatives: ['from', 'to', 'title'] },
  entites: { obligatoires: ['book', 'ch', 'motif'], facultatives: ['from', 'to'] },
}
/** Une borne de plage d'`entites` : une SECTION, `{ slug, occ }` — jamais un titre seul. */
const estBorneDeSection = (b) =>
  b != null && typeof b === 'object' && Object.keys(b).sort().join() === 'occ,slug'
  && typeof b.slug === 'string' && b.slug.trim() !== '' && Number.isInteger(b.occ) && b.occ >= 1

test('#1825 : chaque entrée porte EXACTEMENT son jeu de clés — une clé inconnue est une faute muette', () => {
  const fautes = []
  for (const [nom, liste] of [['horsRegle', horsRegle], ['enCatalogue', enCatalogue], ['entites', entites]]) {
    const { obligatoires, facultatives } = CLES[nom]
    const admises = new Set([...obligatoires, ...facultatives])
    for (const e of liste) {
      const cles = Object.keys(e)
      const ou = `${nom} ${e.book} ${e.ch}`
      for (const k of cles) if (!admises.has(k)) fautes.push(`${ou} — clé INCONNUE \`${k}\``)
      for (const k of obligatoires) if (!(k in e)) fautes.push(`${ou} — clé MANQUANTE \`${k}\``)
      if (!Number.isInteger(e.ch) || e.ch <= 0) fautes.push(`${ou} — \`ch\` doit être un entier positif, pas ${JSON.stringify(e.ch)}`)
      const bornes = nom === 'entites' ? ['from', 'to'] : []
      for (const k of cles) if (k !== 'ch' && !bornes.includes(k) && (typeof e[k] !== 'string' || !e[k].trim())) fautes.push(`${ou} — \`${k}\` doit être une chaîne non vide`)
      for (const k of bornes) if (k in e && !estBorneDeSection(e[k])) fautes.push(`${ou} — \`${k}\` doit être une section \`{ slug, occ }\`, pas ${JSON.stringify(e[k])}`)
      if (nom === 'enCatalogue' && (e.to || e.title) && !e.from) fautes.push(`${ou} — \`to\`/\`title\` sans \`from\` : la plage n'a pas d'ouverture, le chapitre ENTIER serait transcrit`)
    }
  }
  assert.deepEqual(fautes, [], `jeu de clés violé :\n${fautes.join('\n')}`)
})

test('#1825 : tout motif est une phrase, jamais un vide qui rendrait l’exclusion muette', () => {
  const muets = MOTIVEES.flatMap(([nom, l]) => l.filter((e) => typeof e.motif !== 'string' || !e.motif.trim()).map((e) => `${nom} ${e.book} ${e.ch}`))
  assert.deepEqual(muets, [], 'le motif est de la DONNÉE : un chapitre hors-règle ou d’entités dit POURQUOI')
})

test('#1887 : toute borne d’`entites` désigne une section de son chapitre, `from` avant `to`', () => {
  const fautes = violationsDesLivres((chapitres, cites) => cites.flatMap((e) => {
    const chapitre = chapitreN(chapitres, e.ch)?.parse
    if (!chapitre) return []
    const rang = (b) => chapitre.sections.findIndex((s) => s.slug === b.slug && s.occ === b.occ)
    const [de, a] = [e.from, e.to].map((b) => (b ? rang(b) : null))
    const mortes = [['from', de], ['to', a]].filter(([, r]) => r === -1).map(([k]) => `${e.ch} — \`${k}\` ${JSON.stringify(e[k])} ne désigne aucune section`)
    return de != null && a != null && de >= 0 && a >= 0 && de > a ? [...mortes, `${e.ch} — \`from\` après \`to\``] : mortes
  }), { cites: entites.filter((e) => LIVRES_COUVERTS.has(e.book)) })
  assert.deepEqual(fautes, [], 'bornes d’entités mortes')
})

// Un motif est NOTRE prose éditoriale sur la classification, pas de la prose de livre : il se
// reformule librement. Une réf citable `<ABRÉV> NN l.X` posée LÀ serait une citation que RIEN ne
// vérifie : aucun scanner de réfs ne lit ce fichier — `reconcile.mjs` et `check-code-refs.mjs`
// scannent les citants de `src/**` (`scripts/raw/lib/fichiersCitants.mjs`), `check-refs.mjs` les `.md`
// de `docs/raw/`. Elle pourrirait donc en silence au premier réancrage. Un motif renvoie au CHAPITRE
// (« ch.8 »), jamais à la ligne.
test('#1825 : aucun motif ne porte de réf citable — ce serait une citation que rien ne vérifie', () => {
  const citants = MOTIVEES.flatMap(([, l]) => l).flatMap((e) => [...String(e.motif).matchAll(refRe())].map((m) => `${e.book} ${e.ch} — « ${m[0]} »`))
  assert.deepEqual(
    citants,
    [],
    'un motif est de la prose ÉDITORIALE : renvoyer au chapitre (« ch.8 »), jamais une réf ' +
      `\`ABRÉV NN l.X\` — aucun scanner ne lit ce fichier, la réf y pourrirait sans bruit :\n${citants.join('\n')}`,
  )
})

test('#1825 : tout `catalogue` est l’un de ceux que `build-catalogs.mjs` produit', () => {
  const connus = new Set(idsDeCatalogue())
  const orphelins = enCatalogue.filter((e) => !connus.has(e.catalogue)).map((e) => `${e.book} ${e.ch} → ${e.catalogue}`)
  assert.deepEqual(orphelins, [], `un catalogue inconnu n’écrit nulle part : ${orphelins.join(', ')}`)
})

test('#1825 : chaque catalogue produit reçoit au moins un chapitre — aucun fichier vide', () => {
  const vides = idsDeCatalogue().filter((id) => !enCatalogue.some((e) => e.catalogue === id))
  assert.deepEqual(vides, [], 'un catalogue que plus aucun livre n’alimente s’écrirait VIDE, écrasant le committé')
})

test('#1825 : aucun doublon — (book, ch) en `horsRegle` et en `entites`, (book, ch, catalogue) en `enCatalogue`', () => {
  const doublons = (liste, cle) => {
    const vus = new Set(), dupes = []
    for (const e of liste) { const k = cle(e); if (vus.has(k)) dupes.push(k); else vus.add(k) }
    return dupes
  }
  assert.deepEqual(doublons(horsRegle, (e) => `${e.book} ${e.ch}`), [], 'un chapitre n’a qu’UN motif d’exclusion')
  assert.deepEqual(doublons(enCatalogue, (e) => `${e.book} ${e.ch} ${e.catalogue}`), [], 'un chapitre n’entre qu’UNE fois dans un catalogue donné')
  assert.deepEqual(doublons(entites, (e) => `${e.book} ${e.ch}`), [], 'un chapitre n’a qu’UNE plage d’entités')
  const exclus = new Set(horsRegle.map((e) => `${e.book} ${e.ch}`))
  assert.deepEqual(entites.filter((e) => exclus.has(`${e.book} ${e.ch}`)).map((e) => `${e.book} ${e.ch}`), [], 'un chapitre hors-règle ne catalogue pas d’entités relevables')
})

// L'ORDRE du fichier EST celui du rendu (`_lib.mjs#cataloguesDe` ne trie pas) : les blocs d'un
// catalogue sortent dans l'ordre du registre des livres, puis du numéro de chapitre. Le tenir ICI
// plutôt qu'à la lecture garde le fichier lisible et la sortie stable par la MÊME règle.
test('#1825 : les trois listes suivent l’ordre du registre des livres, puis le numéro de chapitre', () => {
  const rang = new Map(REGISTRE_LIVRES.map((b, i) => [b.id, i]))
  for (const [nom, liste] of [['horsRegle', horsRegle], ['enCatalogue', enCatalogue], ['entites', entites]]) {
    const cles = liste.map((e) => [rang.get(e.book) ?? Infinity, e.ch])
    const trie = [...cles].sort((a, b) => a[0] - b[0] || a[1] - b[1])
    assert.deepEqual(cles, trie, `${nom} : l’ordre du fichier doit être « ordre du registre, puis chapitre »`)
  }
})

/** Un chapitre parsé nourrit le bestiaire : une table y porte la rangée d'en-têtes d'un PROFIL (`M`, puis les dix
 *  Caractéristiques, `lireEnTetes`), ou une section y titre des Traits. */
const nourritLeBestiaire = (chapitre) => chapitre.sections.some((s) => /\btraits?\b/iu.test(s.title)
  || tablesOf(s).some(({ table }) => [table.headers, ...table.rows].some((r) => r[0]?.trim() === 'M' && lireEnTetes(r.slice(1)) !== null)))
/** Les SUITES d'entrées `creatures` d'un livre aux numéros consécutifs : un chapitre imprimé, découpé en plusieurs
 *  fichiers, en est une, et son profil peut n'être que dans l'un d'eux. */
const suitesDe = (entrees) => entrees.reduce((suites, e) => {
  if (suites.at(-1)?.at(-1).ch === e.ch - 1) suites.at(-1).push(e)
  else suites.push([e])
  return suites
}, [])
/** Les suites `creatures` d'un livre où aucun chapitre ne nourrit le bestiaire. */
const suitesSansProfil = (chapitres, cites) => suitesDe(cites)
  .filter((suite) => !suite.some((e) => { const c = chapitreN(chapitres, e.ch)?.parse; return c && nourritLeBestiaire(c) }))
  .map((suite) => `${suite.map((e) => e.ch).join('-')} — aucun profil ni Trait de créature`)

test('#5384 : toute suite d’entrées `creatures` porte un profil ou des Traits de créature', () => {
  const creatures = enCatalogue.filter((e) => e.catalogue === 'creatures')
  assert.deepEqual(violationsDesLivres(suitesSansProfil, { cites: creatures }), [], 'un chapitre sans créature n’alimente pas `catalogue-creatures.md`')
  const commerce = { book: 'mort-sur-le-reik-compagnon', ch: 40, catalogue: 'creatures' }
  assert.equal(violationsDesLivres(suitesSansProfil, { cites: [commerce] }).length, 1, 'les Règles du commerce n’ont aucun profil : la garde les refuse')
})
