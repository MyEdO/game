// STOCKS NOMINATIFS SUR UNE PLAGE de commits — la porte a posteriori du PUSH.
//
// La plage d'un PUSH est ce qu'il APPORTE au tronc : l'appelant passe la ref poussée (`vers`), et un
// commit déjà sur le tronc n'y est pas rejugé (`bornesDeLaPlage`, `stocks-nominatifs.test.mjs`). Une FENÊTRE mesurée
// ne passe pas de `vers`. Le tronc est lu tel que le dépôt qui juge le connaît : un
// `origin/main` local périmé retranche moins au cumul (le pre-push), la CI refetche le sien.
//
// DEUX NIVEAUX, tous deux nécessaires (discriminés par sonde le 2026-09-03) :
//   · PAR COMMIT, parce que `CLIQUET: <fichier> +N — <motif>` vit dans UN message : jugée en cumulé,
//     une plage de deux commits cliquetés `+2` et `+2` demanderait un cliquet `+4` qu'aucun message
//     ne porte — faux rouge ;
//   · FILTRE CUMULÉ, parce qu'un stock ajouté puis RETIRÉ dans la même plage ne grandit rien :
//     jugée par commit seule, la plage refuserait un travail dont le solde est nul — faux rouge.
// Donc : les croissances non couvertes se lèvent PAR COMMIT, et l'on n'en retient que les fichiers
// dont la croissance CUMULÉE sur toute la plage reste positive.
// Jugée COMME UN TOUT contre sa base, la plage est réfutée (#2503, 2026-10-08) : sur `chantier/2400`,
// Σ annonces / net signé / cumul valent 14/12/10 (`ecrivainsAtteints`) et 5656/5520/5520 (`balayages`).
// Des annonces exactes rendent 12 ≠ 10 : les fusions du tronc entrent au cumul, jamais aux messages ;
// et `Σ ≥ cumul` rouvre le tampon (`+100` annoncé pour `+1`, 99 entrées silencieuses).
//
// L'ÈRE (#2503) : chaque commit se juge par la porte de son ère (`jugeesParLeurEre`, `porteDEre.mjs`),
// `merge-base` de ce commit avec le tronc que la plage EXCLUT (`troncDesEres` : `debut` d'un push vers le
// tronc, `TRONC.suivi` sinon), jamais par celle de l'arbre qui juge ni par la sienne propre : la CI du tronc
// (`before..after`) rend le verdict de la file (`HEAD ^base`). Seule une FENÊTRE voit un commit déjà sur
// `TRONC.suivi` être sa propre ère. Le code d'une ère est servi sous les URL du dépôt par des hooks de
// chargement (`porteDEre.mjs`) : les racines dérivées de `import.meta.url` restent celles du dépôt. Le CONTRAT
// d'entrée de `refusDeLaPlage` et `reclassementsDeLaPlage` (`diff`, `images`, `fusion`, `cotes`,
// `message`, `cumul`) est donc APPEND-ONLY : une ère ancienne le reçoit tel que
// l'arbre qui juge le lit (`lectureDeLaPlage`). Les `cotes()` se construisent ici (`cotesLisibles`).
//
// Le filtre CUMULÉ est un bilan d'ÉTATS, clé par clé (`bilanDesStocks`, renommages de chaque paire de
// bouts, #1806 D5″) : `debut..fin`, moins ce que le tronc a changé entre l'état qu'en connaît `debut`
// et celui qu'en connaît `fin` (l'état du tronc de chacun : sa base commune avec le tronc qui contient toutes les autres,
// `rangDuTronc`). Sans état unique de `fin` ou de `debut` (fusion croisée), le cumul part de l'arbre vide et ne filtre
// rien ; sans ancêtre commun, il ne retranche rien du tronc. #2472
// Les migrations de sites de tests prouvées par `bilanDesStocks` (#1735)
// ont déjà quitté les deux côtés de ce bilan ; le cumul conserve la mesure par clé.
//
// Chaque commit de la plage se lit par CE QU'IL FAIT, en ENTRÉES (#2223) : un commit ordinaire contre
// sa base (`ceQueFaitLeCommit`) ; une FUSION contre la fusion automatique de ses parents, rejouée
// entrée par entrée sur les images de `^1`, `^2` et de leur base commune (`lecturesDuCommit`,
// `bilanDeFusion`), jamais contre un TEXTE fusionné, qui porte les marqueurs d'un conflit. Son parent TRONC
// (`rangDuTronc` contre `troncDesEres` : le parent du tronc qui contient tout le tronc que l'autre contient) borne ce
// que la fusion fait naître (`apportDeFusion`, #3023).
//
// `RECLASSEMENT: <module> +N — <motif>` (`reclassementCss.mjs`) se juge PAR COMMIT seulement (#1806 D3″) :
// la ligne vit dans UN message et nomme le franchissement de CE commit. Une fusion se lit à TROIS
// VOIES : contre leur base commune, moins ce que la fusion automatique de ses parents exempte déjà
// (`franchisDuCommit`).
//
// La lib CALCULE ; le VERDICT appartient à l'appelant (le pre-push refuse, la mesure a posteriori
// échoue). Elle reste PURE dans son cœur (`refusDeLaPlage`, `reclassementsDeLaPlage`) : les lectures
// git passent par les questions du dépôt de `cwd` (`depotDe`, `gitPorte.mjs`).
import {
  GitIndisponible,
  TRONC,
  arbreVide,
  baseCommune,
  basesCommunes,
  ceQueFaitLeCommit,
  ceQueFontLesCommits,
  communeDesParents,
  ceQuiChange,
  depotDe,
  grapheDe,
  journalDe,
  lireEnLot,
  rangDuTronc,
  refusDeGit,
} from './gitPorte.mjs'
import { porteDeTousLesProjets } from './porteDesProjets.mjs'
import {
  bilanDeFusion,
  bilanDesClesReelles,
  bilanDesStocks,
  croissanceDesCles,
  estPorteurDeStock,
  gesteSurLesCommitsFautifs,
  nonCouvertesDuBilan,
  refusSousLaPorte,
} from './stocksNominatifs.mjs'
import { deplaceLaFrontiere, ecartsDeReclassement, franchisDuCommit, lignesDeReclassement } from './reclassementCss.mjs'
import { coteCss, sourceGit } from './cssImages.mjs'
import { memosDAnalyse } from './memosDAnalyse.mjs'
import { cheminDuModule, groupesParEre } from './porteDEre.mjs'
import { paquetsDArgv } from './porteSpawn.mjs'

// Chargé après la porte de version des hooks qui l'importent : scripts/node-requis.mjs (#1801).
const { texteDeStock } = await import('./stockDeSites.mjs')

/** Le sha nul que git écrit sur stdin du pre-push pour une branche NEUVE. */
export const SHA_NUL = '0'.repeat(40)

/**
 * Bilan signé `de` MOINS `moins`, porteur par porteur et clé par clé, PUR.
 * @param {{ fichier: string, parCle: Map<string, number> }[]} de
 * @param {{ fichier: string, parCle: Map<string, number> }[]} [moins]
 * @returns {{ fichier: string, parCle: Map<string, number> }[]}
 */
export function bilanSoustrait(de, moins = []) {
  /** @type {Map<string, Map<string, number>>} */
  const parFichier = new Map()
  const porter = (bilan, signe) => {
    for (const { fichier, parCle } of bilan) {
      const cles = parFichier.get(fichier) ?? new Map()
      for (const [cle, n] of parCle) cles.set(cle, (cles.get(cle) ?? 0) + signe * n)
      parFichier.set(fichier, cles)
    }
  }
  porter(de, 1)
  porter(moins, -1)
  return [...parFichier].map(([fichier, parCle]) => ({ fichier, parCle }))
}

/**
 * Bilan d'un commit, PUR : `bilanDesStocks(diff, images)` contre sa base, ou `bilanDeFusion(fusion)`
 * pour une fusion (#2223).
 * @param {{ diff?: string, images?: Parameters<typeof bilanDesStocks>[1], fusion?: Parameters<typeof bilanDeFusion>[0] | null }} c
 * @returns {ReturnType<typeof bilanDesStocks>}
 */
export const bilanDuCommit = ({ diff, images, fusion = null }) => (fusion ? bilanDeFusion(fusion) : bilanDesStocks(diff, images))

/** Les porteurs dont le `cumul` de la plage croît. */
const porteursEnCroissance = (cumul) => new Set(cumul.filter((b) => croissanceDesCles(b.parCle) > 0).map((b) => b.fichier))

/** Le commit peut-il porter un refus de `refusDeLaPlage` ? Un commit ordinaire n'en porte que sur un porteur `enCroissance`
 *  que son diff nomme ; une fusion en porte aussi sur ses soldes. */
const refusable = ({ fusion, diff }, enCroissance) =>
  Boolean(fusion) || [...diff.matchAll(/^(?:---|\+\+\+) (?:[ab]\/)?(.+?)\s*$/gm)].some(([, chemin]) => enCroissance.has(chemin.replace(/\\/g, '/')))

/**
 * Refus d'une plage, PUR. `commits` = `[{ sha, message, diff, images, fusion }]` (`bilanDuCommit`) dans
 * l'ordre de l'histoire, les seuls commits JUGÉS ;
 * `cumul` = le bilan cumulé SIGNÉ de la plage (`bilanDesStocks`, `bilanSoustrait`).
 * Chaque `images` porte un `lirePostImage` : `bilanDesStocks` refuse nommément sinon.
 * @param {{ commits?: object[], cumul: { fichier: string, parCle: Map<string, number> }[], projectionDuTronc?: { fichier: string, parCle: Map<string, number> }[] }} p
 * @returns {{ sha: string, fusion: boolean, fichier: string, net: number, declare: number | null, exemples: string[], sousLaPorte: boolean }[]}
 * @throws {TypeError} sans `cumul` : un filtre absent rendrait zéro refus, un verdict qui ment.
 * @throws {Error} propagé de `bilanDesStocks` : sans lecteur d'image post, le compte ment.
 */
export function refusDeLaPlage({ commits = [], cumul, projectionDuTronc = cumul } = {}) {
  if (!Array.isArray(cumul)) throw new TypeError('refusDeLaPlage : `cumul` (le bilan cumulé signé de la plage) est exigé')
  const enCroissance = porteursEnCroissance(cumul)
  const clesDuTronc = new Map(projectionDuTronc.map(({ fichier, parCle }) => [fichier, parCle]))
  const refus = []
  for (const { sha, message, ...lu } of commits) {
    const bilan = bilanDuCommit(lu)
    const soldes = new Map(bilan.filter((b) => b.clesDuSolde).map((b) => [b.fichier, b]))
    for (const c of nonCouvertesDuBilan(bilan, message)) {
      const solde = soldes.get(c.fichier)
      const cles = solde && clesDuTronc.get(lu.nomDansLaProjection?.(c.fichier) ?? c.fichier)
      const soldeVivant = [...(solde?.clesDuSolde ?? [])].some((cle) => (cles?.get(cle) ?? 0) > 0)
      if (soldeVivant || (!solde?.soldeSeul && enCroissance.has(c.fichier))) {
        refus.push({ sha, fusion: Boolean(lu.fusion), fichier: c.fichier, net: c.net, declare: c.declare, exemples: c.exemples, sousLaPorte: c.sousLaPorte })
      }
    }
  }
  return refus
}

/**
 * Reclassements CSS non déclarés d'une plage, PUR : chaque commit contre sa base (#1806 D3″), une fusion
 * à trois voies (`franchisDuCommit`, #2223). `cotes()` rend `{ base, commit, parents? }` (`coteCss`),
 * ou `null` si le commit ne touche pas la frontière ; une image illisible est un refus NOMMÉ par son
 * commit, jamais une levée.
 * @param {{ commits?: { sha: string, message: string, fusion?: object | null, cotes: () => ({ base: object, commit: object, parents?: object[] } | null) }[] }} p
 * @returns {({ sha: string, fusion: boolean, ecarts: ReturnType<typeof ecartsDeReclassement> } | { sha: string, fusion: boolean, illisible: string })[]}
 */
export function reclassementsDeLaPlage({ commits = [] } = {}) {
  const refus = []
  for (const { sha, message, cotes, fusion = null } of commits) {
    let lus
    try {
      lus = cotes()
    } catch (e) {
      refus.push({ sha, fusion: Boolean(fusion), illisible: e instanceof GitIndisponible ? refusDeGit(e) : e.message })
      continue
    }
    const lignes = lignesDeReclassement(message)
    if (!lus && !lignes.length) continue
    const ecarts = ecartsDeReclassement(lus ? franchisDuCommit(lus) : [], lignes)
    if (ecarts.length) refus.push({ sha, fusion: Boolean(fusion), ecarts })
  }
  return refus
}

/** Refus lisible : quel commit, quel fichier, de combien, trois exemples, et les deux gestes — `refusSousLaPorte`
 *  pour un porteur de la porte des comptes. */
export function raisonDeRefusDePlage(refus) {
  const ligne = (r) => {
    const declare = r.declare === null ? '' : ` (le message annonce \`+${r.declare}\`)`;
    const ere = r.ere ? ` jugé par la porte de son ère ${r.ere.slice(0, 9)},` : ''
    return `${r.sha.slice(0, 9)}${r.fusion ? ' (fusion)' : ''}${ere} ${r.fichier} +${r.net} entrée(s)${declare} — ex. ${r.exemples.join(' · ')}`
  }
  const admissibles = refus.filter((r) => !r.sousLaPorte)
  const gardes = refus.filter((r) => r.sousLaPorte)
  return [
    ...(admissibles.length ? [
      `⛔ STOCK NOMINATIF qui GRANDIT dans la plage poussée : ${admissibles.map(ligne).join(' || ')}. Geste : porter ` +
      `\`CLIQUET: <fichier> +N — <motif>\` au message du commit fautif — ${gesteSurLesCommitsFautifs(admissibles)} —, ` +
      "ou retirer l'entrée (un stock nominatif est une DETTE vers zéro, jamais un registre). `+N` " +
      "compte les ENTRÉES du stock — ses éléments —, jamais ce qu'elles dénombrent.",
    ] : []),
    ...(gardes.length ? [refusSousLaPorte(gardes.map(ligne))] : []),
  ].join('\n')
}

/**
 * `cotes` dont une `GitIndisponible` d'ici sort en `Error` au texte de `refusDeGit` : le juge d'une ère
 * (`jugeesParLeurEre`) la lit, quelle que soit la classe `GitIndisponible` qu'il connaît (#2503).
 * @template T @param {() => T} cotes @returns {() => T}
 */
const cotesLisibles = (cotes) => () => {
  try {
    return cotes()
  } catch (e) {
    if (e instanceof GitIndisponible) throw new Error(refusDeGit(e), { cause: e })
    throw e
  }
}

/** Le pathspec du seul `chemin` (`git help glossary`, « pathspec »). */
const auPied = (chemin) => `:(literal)${chemin}`

/** `fait` (`ceQuiChange`) restreint aux `chemins` : rien hors d'eux, rien du tout sans eux. */
const restreinte = (fait, chemins) => {
  const specs = chemins.map(auPied)
  return {
    ...fait,
    chemins: (filtre = '') => (specs.length ? fait.chemins(filtre, specs) : []),
    diff: () => (specs.length ? fait.diff(specs) : ''),
    renommages: () => (specs.length ? fait.renommages(specs) : new Map()),
  }
}

/** #3050 */
const inverserLesRenommages = (renommages) => new Map([...renommages].map(([origine, cible]) => [cible, origine]))

/** @typedef {{
 * parents: string[], commune: string, juges: string[], tronc: number | null,
 * renommages: () => Map<string, string>,
 * nomsDuPorteur: (fichier: string) => { commune: string, parents: string[] }
 * }} FusionLue */

/**
 * Les lectures d'un commit : `fait` = ce qu'il fait contre sa base (`ceQueFaitLeCommit`) ; pour une
 * FUSION, `fait` = ce qu'elle fait contre la base commune de ses deux parents (l'arbre vide sans ancêtre
 * commun), `parents` et `commune` = les arbres de la fusion à trois voies, le tout restreint aux chemins
 * que la fusion touche ELLE-MÊME — ceux où elle s'écarte de la fusion automatique
 * (`ceQueFaitLeCommit(…).chemins()`, des NOMS : aucun texte à marqueurs n'est lu). `fusion.juges` y
 * ajoute les chemins qu'un parent supprime et que la fusion garde : l'arbre automatique d'un conflit
 * modify/delete garde le côté modifié, et la résolution qui le reprend ne s'en écarte pas. `fusion.tronc` = le rang
 * du parent qui est `mesure` ou l'un de ses ancêtres (`rangDuTronc`) ; `fusion.renommages()` = les fichiers que ses parents
 * renomment depuis la base commune.
 * @param {import('./gitPorte.mjs').Depot} depot @param {import('./gitPorte.mjs').CommitDuGraphe} commit @param {string} mesure
 * @returns {{ fait: ReturnType<typeof ceQuiChange>, fusion: FusionLue | null }}
 * @throws {GitIndisponible} propagée de `ceQueFaitLeCommit` (fusion à plus de deux parents, git
 *   sans `merge-tree --write-tree --stdin`).
 */
function lecturesDuCommit(depot, commit, mesure) {
  const fait = ceQueFaitLeCommit(depot, commit)
  const { sha, parents } = commit
  return parents.length < 2 ? { fait, fusion: null } : lecturesDeFusion(depot, { apres: sha, parents, fait, mesure })
}

/**
 * Les lectures d'une FUSION de `parents` dont l'image est `apres` — un commit (`lecturesDuCommit`), ou
 * l'INDEX / l'arbre SUIVI de la fusion EN COURS que le hook de commit juge (`ceQueFaitLaFusionEnCours`) :
 * `fait` = ce qu'elle fait contre leur base commune, restreint aux chemins où `apres` s'écarte de la
 * fusion automatique (`fait` reçu) ; `fusion` = `{ parents, commune, juges, tronc }` (`lecturesDuCommit`), `tronc` lu
 * contre `mesure`.
 * @param {import('./gitPorte.mjs').Depot} depot
 * @param {{ apres: string, parents: string[], fait: ReturnType<typeof ceQuiChange>, mesure: string, lireDepuis?: (depuis: string) => ReturnType<typeof ceQuiChange> }} p
 */
export function lecturesDeFusion(depot, { apres, parents, fait, mesure, lireDepuis = (depuis) => ceQuiChange(depot, depuis, apres) }) {
  const commune = communeDesParents(depot, parents)
  const changement = lireDepuis(commune)
  const supprimesDeLaFusion = new Set(changement.chemins('D'))
  const desParents = parents.map((p) => ceQuiChange(depot, commune, p))
  const gardes = desParents.flatMap((c) => c.chemins('D')).filter((c) => !supprimesDeLaFusion.has(c))
  const tronc = rangDuTronc(depot, parents, mesure)
  const touchesDuTronc = new Set(tronc === null ? [] : desParents[tronc].chemins())
  const communs = tronc === null ? [] : desParents[1 - tronc].chemins()
    .filter((fichier) => touchesDuTronc.has(fichier) && estPorteurDeStock(fichier))
  const touches = fait.chemins()
  let renommagesDesParents, renommagesFinaux, originesFinales
  const chezLesParents = () => (renommagesDesParents ??= desParents.map((c) => c.renommages()))
  const dansLaFusion = () => (renommagesFinaux ??= changement.renommages())
  const nomsDuPorteur = (fichier) => {
    const origine = (originesFinales ??= inverserLesRenommages(dansLaFusion())).get(fichier) ?? fichier
    return { commune: origine, parents: chezLesParents().map((renommes) => renommes.get(origine) ?? origine) }
  }
  const juges = [...new Set([...touches, ...gardes, ...communs]
    .map((fichier) => estPorteurDeStock(fichier) ? dansLaFusion().get(fichier) ?? fichier : fichier))]
  return {
    fait: restreinte(changement, touches),
    fusion: {
      parents, commune, juges, tronc, nomsDuPorteur,
      renommages: () => new Map(chezLesParents().flatMap((renommes) => [...renommes])),
    },
  }
}

/**
 * L'entrée de `bilanDeFusion` d'une fusion lue (`lecturesDeFusion`) : ses porteurs jugés, les textes
 * de ses parents et de leur base commune (`lireEnLot`), celui de la fusion par `lireLaFusion`, et son `tronc`.
 * @param {import('./gitPorte.mjs').Depot} depot
 * @param {FusionLue} fusion
 * @param {(chemin: string) => string | null} lireLaFusion
 * @returns {Parameters<typeof bilanDeFusion>[0]}
 */
export function entreeDeFusion(depot, { parents, commune, juges, tronc, renommages, nomsDuPorteur }, lireLaFusion) {
  const texteA = (arbre) => (f) => lireEnLot(depot, arbre, [f]).get(f) ?? null
  const lireLesParents = parents.map((p, i) => (f) => texteA(p)(nomsDuPorteur(f).parents[i]))
  const lireCommune = (f) => texteA(commune)(nomsDuPorteur(f).commune)
  const journal = tronc === null ? undefined : journalDesStocks(depot, parents[tronc], parents[1 - tronc], texteA)
  return {
    fichiers: juges, lire: { fusion: lireLaFusion, parents: lireLesParents, commune: lireCommune }, tronc, renommages,
    journal: journal && ((f) => journal(nomsDuPorteur(f).parents[1 - tronc])),
  }
}

/** #3050 */
function journalDesStocks(depot, tronc, chantier, texteA) {
  let transactions
  const lireTransactions = () => {
    const revisions = [`${tronc}..${chantier}`]
    const graphe = grapheDe(depot, revisions)
    if (!graphe) throw new GitIndisponible(`journal des stocks ${revisions[0]} : graphe illisible`)
    const journal = journalDe(depot, revisions)
    if (!journal) throw new GitIndisponible(`journal des stocks ${revisions[0]} : messages illisibles`)
    const messages = new Map(journal.map((c) => [c.sha, c.message]))
    const sansMessage = graphe.find(({ sha }) => !messages.has(sha))
    if (sansMessage) throw new GitIndisponible(`journal des stocks ${revisions[0]} : message du commit ${sansMessage.sha} absent`)
    if (messages.size !== graphe.length) throw new GitIndisponible(`journal des stocks ${revisions[0]} : graphe et messages discordants`)
    const touches = ceQueFontLesCommits(depot, graphe).chemins()
    const rangs = new Map(graphe.map(({ sha }, i) => [sha, i]))
    return graphe.map((c) => {
      const lu = c.parents.length > 1 ? lecturesDuCommit(depot, c, tronc) : null
      const fichiers = new Set(lu?.fusion?.juges ?? touches.get(c.sha) ?? [])
      const parents = c.parents.map((sha) => rangs.get(sha) ?? -1)
      if (!parents.length) parents.push(-1)
      const lirePostImage = texteA(c.sha)
      let lecture, origines, bilan
      const lireLeCommit = () => (lecture ??= lu?.fait ?? ceQueFaitLeCommit(depot, c))
      const nomDansParent = (fichier, rang) => {
        if (lu?.fusion) return lu.fusion.nomsDuPorteur(fichier).parents[rang]
        if (!fichiers.has(fichier)) return fichier
        return (origines ??= inverserLesRenommages(lireLeCommit().renommages())).get(fichier) ?? fichier
      }
      const lire = (fichier) => {
        const transaction = {
          parents, retenues: [], perdues: [], autorisees: 0,
          lireApres: fichiers.has(fichier) || lu ? () => lirePostImage(fichier) : undefined,
        }
        if (!fichiers.has(fichier)) return transaction
        if (!bilan) {
          const fait = lireLeCommit()
          bilan = lu?.fusion
            ? bilanDeFusion(entreeDeFusion(depot, lu.fusion, lirePostImage))
            : bilanDesStocks(fait.diff(), { lirePostImage, lirePreImage: fait.lirePreImage, renommages: fait.renommages() })
        }
        const b = bilan.find((b) => b.fichier === fichier)
        if (!b) return transaction
        return {
          ...transaction, retenues: b.retenues, perdues: b.perdues,
          autorisees: nonCouvertesDuBilan([b], messages.get(c.sha)).length ? 0 : Math.max(0, croissanceDesCles(b.parCle)),
        }
      }
      return { parents, nomDansParent, lire }
    })
  }
  return (fichier) => {
    transactions ??= lireTransactions()
    if (!transactions.length) return []
    const noms = new Map()
    const aRemonter = [[transactions.length - 1, fichier]]
    for (const [i, chemin] of aRemonter) {
      if (noms.has(i)) continue
      noms.set(i, chemin)
      const { parents, nomDansParent } = transactions[i]
      parents.forEach((p, rang) => {
        if (p !== -1) aRemonter.push([p, nomDansParent(chemin, rang)])
      })
    }
    return transactions.map(({ lire }, i) => lire(noms.get(i) ?? fichier))
  }
}

/**
 * LECTURE de la plage réelle `<fin>`, privée de `<debut>`, dans `cwd` : ses commits lus et son cumul.
 * `vers` = la ref POUSSÉE. Le tronc d'avant est `debut` quand `vers` est `TRONC.branche` ; sinon, et
 * dès que `debut` est nul (branche NEUVE sur stdin du hook, tête hors CI), c'est `TRONC.suivi`, que la
 * plage exclut aussi. Une FENÊTRE (`vers` absent, `debut` donné) n'exclut que `debut`. Un tronc
 * illisible est NOMMÉ dans `notes` ; sans borne comparable, toute l’ascendance de `fin` est sélectionnée.
 * `null` = l'OBJET demandé n'existe pas (le contrat des lecteurs d'image) ; une INDISPONIBILITÉ de
 * git est rendue à part (`indisponible`), et l'appelant la NOMME : une plage illisible ne se juge
 * pas, elle se dit.
 * @param {{ cwd?: string, debut: string, fin: string, vers?: string | null, origineConfirmee?: string[], dossierDesMemos?: string }} p
 * `commits` nul : la plage ne se lit pas ; vide, elle n'a aucun commit à filtrer et son `cumul` est vide. `pannes` reçoit les
 * indisponibilités de git, lecture comprise.
 * `troncDesEres` = le tronc que la plage exclut, contre lequel se mesure l'ère de ses commits : `debut` d'un
 * push vers le tronc, `TRONC.suivi` sinon (#2503). `sauverLesMemos` écrit les mémos d'analyse (`memosDAnalyse`), une fois les `cotes()` jugées.
 * @returns {{ depot: import('./gitPorte.mjs').Depot, commits: object[] | null, cumul: { fichier: string, parCle: Map<string, number> }[], projectionDuTronc?: { fichier: string, parCle: Map<string, number> }[], notes: string[], plage: string, pannes: string[], troncDesEres?: string, sauverLesMemos?: () => void }}
 */
export function lectureDeLaPlage({ cwd = process.cwd(), debut, fin, vers = null, origineConfirmee, dossierDesMemos } = {}) {
  const pannes = []
  const depot = depotDe(cwd, { enPanne: (_raison, vu) => pannes.push(refusDeGit(vu)), porte: porteDeTousLesProjets, blobs: estPorteurDeStock })
  const notes = []
  const avecLeTronc = (sha) => baseCommune(depot, sha, TRONC.suivi)
  if (debut === SHA_NUL) debut = null
  let tronc = null
  if (debut && vers === TRONC.branche) {
    notes.push(`push vers le tronc (\`${vers}\`) : \`debut\` est le tronc d'avant, rien d'autre n'est exclu`)
  } else if (!debut || vers !== null) {
    tronc = avecLeTronc(fin) && TRONC.suivi
    if (!tronc) notes.push(`tronc \`${TRONC.suivi}\` illisible depuis ${fin.slice(0, 9)} : ses commits ne sont PAS exclus de la plage`)
  }
  const troncDesEres = debut && vers === TRONC.branche ? debut : TRONC.suivi
  const revisions = [debut ? `${debut}..${fin}` : fin, ...(tronc ? [`^${tronc}`] : []), ...(origineConfirmee ?? []).map((sha) => `^${sha}`)]
  const plage = revisions.join(' ')
  const graphe = grapheDe(depot, revisions)
  if (graphe === null) {
    notes.push(`plage \`${plage}\` illisible : rien n'est jugé`)
    return { depot, commits: null, cumul: [], notes, plage, pannes }
  }
  const messages = new Map((journalDe(depot, revisions) ?? []).map((c) => [c.sha, c.message]))
  const texteA = (arbre) => (f) => lireEnLot(depot, arbre, [f]).get(f) ?? null
  const { specificateurs, sauver: sauverLesMemos } = memosDAnalyse(depot, { racine: cwd, dossierDesMemos })
  const source = (arbre) => sourceGit({ cwd, arbre, depot })
  /** Le côté CSS de chaque arbre, lu une fois : le commit d'un rang est la base du suivant (#5041). */
  const cotesLus = new Map()
  const cote = (arbre) => cotesLus.get(arbre) ?? cotesLus.set(arbre, coteCss(source(arbre), { racine: cwd, specificateurs })).get(arbre)
  let commits
  try {
    commits = graphe.map((lu) => {
      const { sha } = lu
      const { fait, fusion } = lecturesDuCommit(depot, lu, troncDesEres)
      let renommagesVersLaFin
      const nomDansLaProjection = (fichier) => sha === fin ? fichier
        : (renommagesVersLaFin ??= ceQuiChange(depot, sha, fin).renommages()).get(fichier) ?? fichier
      return {
        sha,
        message: messages.get(sha) ?? '',
        ...(fusion
          ? { fusion: entreeDeFusion(depot, fusion, texteA(sha)), nomDansLaProjection }
          : { diff: fait.diff(), images: { lirePostImage: texteA(sha), lirePreImage: fait.lirePreImage, renommages: fait.renommages() } }),
        cotes: cotesLisibles(() => (deplaceLaFrontiere({ chemins: fait.chemins(), nesOuMorts: () => fait.chemins('AD'), base: source(fait.base), commit: source(sha), racine: cwd, specificateurs })
          ? { base: cote(fait.base), commit: cote(sha), ...(fusion ? { parents: fusion.parents.map(cote) } : {}) }
          : null)),
      }
    })
  } catch (e) {
    if (!(e instanceof GitIndisponible)) throw e
    notes.push(`plage \`${plage}\` illisible : rien n'est jugé`)
    return { depot, commits: null, cumul: [], notes, plage, pannes: [refusDeGit(e)] }
  }
  if (!commits.length) return { depot, commits, cumul: [], notes, plage, pannes, troncDesEres, sauverLesMemos }
  const bilanEntre = (a, b) => {
    const change = ceQuiChange(depot, a, b)
    const diff = paquetsDArgv(change.chemins().filter(estPorteurDeStock).map(auPied)).map((specs) => change.diff(specs)).join('')
    return bilanDesStocks(diff, { lirePostImage: texteA(b), lirePreImage: change.lirePreImage, renommages: change.renommages() })
  }
  /** L'état du tronc que `sha` connaît (`rangDuTronc`) : `{ etat }`, `etat` nul sans état unique (fusion croisée), `sansBase`
   *  sans ancêtre commun, `panne` quand git ne répond pas. */
  const etatDuTronc = (sha) => {
    try {
      const etats = basesCommunes(depot, [sha, tronc])
      const rang = etats.length ? rangDuTronc(depot, etats, tronc) : null
      return { etat: rang === null ? null : etats[rang], sansBase: !etats.length }
    } catch (e) {
      if (!(e instanceof GitIndisponible)) throw e
      pannes.push(refusDeGit(e))
      return { etat: null, panne: true }
    }
  }
  /** `debut..fin` moins ce que le tronc a changé entre l'état qu'en connaît chaque bout. */
  let etatDeFin
  const troncDeFin = () => (etatDeFin ??= etatDuTronc(fin))
  const cumulDeLaPlage = () => {
    if (!tronc) return bilanEntre(debut ?? arbreVide(depot), fin)
    const bouts = [[fin, troncDeFin()]]
    if (debut && bouts[0][1].etat) bouts.push([debut, etatDuTronc(debut)])
    if (bouts.some(([, e]) => e.panne)) return bilanEntre(arbreVide(depot), fin)
    const sansBase = bouts.find(([, e]) => e.sansBase)
    if (sansBase) {
      notes.push(`\`${sansBase[0].slice(0, 9)}\` sans ancêtre commun avec \`${tronc}\` : le cumul ne retranche rien du tronc`)
      return bilanEntre(debut ?? arbreVide(depot), fin)
    }
    const croisee = bouts.find(([, e]) => !e.etat)
    if (croisee) {
      notes.push(`\`${croisee[0].slice(0, 9)}\` sans état unique de \`${tronc}\` (fusion croisée) : le cumul part de l'arbre vide, il ne filtre aucun refus`)
      return bilanEntre(arbreVide(depot), fin)
    }
    const [[, { etat: troncDeLaFin }], [, { etat: troncDuBout }] = bouts[0]] = bouts
    return bilanSoustrait(bilanEntre(debut ?? troncDeLaFin, fin), bilanEntre(troncDuBout, troncDeLaFin))
  }
  const cumul = cumulDeLaPlage()
  const projection = () => {
    if (!commits.some((c) => c.fusion && c.fusion.tronc !== null)) return cumul
    const base = tronc ? troncDeFin().etat : debut && vers === TRONC.branche ? debut : null
    if (!base) return cumul
    const change = ceQuiChange(depot, base, fin)
    const renommes = change.renommages()
    const origines = inverserLesRenommages(renommes)
    const fichiers = [...new Set(change.chemins().map((fichier) => renommes.get(fichier) ?? fichier))]
    return bilanDesClesReelles(fichiers, (f) => change.lirePreImage(origines.get(f) ?? f), texteA(fin))
  }
  const projectionDuTronc = projection()
  return { depot, commits, cumul, projectionDuTronc, notes, plage, pannes, troncDesEres, sauverLesMemos }
}

/**
 * La plage lue (`lectureDeLaPlage`) et les refus qu'elle porte : chaque commit jugé par la porte de son
 * ère (`jugeesParLeurEre`), le cumul lu par l'arbre qui juge. `indisponible` nomme une panne de git.
 * @param {Parameters<typeof lectureDeLaPlage>[0]} p
 * @param {(lecture: ReturnType<typeof lectureDeLaPlage>) => void} [observerLecture] reçoit la lecture avant le jugement
 * @returns {Promise<{ refus: object[], reclassements: object[], eres?: { ere: string | null, commits: string[], note: string | null }[], notes: string[], plage: string, indisponible: string|null, commits?: number }>}
 */
export async function croissancesDeLaPlage(p = {}, observerLecture) {
  const lecture = lectureDeLaPlage(p)
  observerLecture?.(lecture)
  const { depot, commits, cumul, projectionDuTronc, notes, plage, pannes, troncDesEres, sauverLesMemos } = lecture
  if (!commits) return { refus: [], reclassements: [], notes, plage, indisponible: pannes[0] ?? null }
  try {
    const { refus, reclassements, eres } = await jugeesParLeurEre(depot, commits, { cumul, projectionDuTronc }, troncDesEres)
    sauverLesMemos()
    const notesDuVerdict = [...notes]
    for (const { note } of eres) if (note) notesDuVerdict.push(note)
    return { refus, reclassements, eres, notes: notesDuVerdict, commits: commits.length, plage, indisponible: pannes[0] ?? null }
  } catch (e) {
    if (!(e instanceof GitIndisponible)) throw e
    return { refus: [], reclassements: [], notes, plage, indisponible: [refusDeGit(e), ...pannes].join(' — ') }
  }
}

export const CONTRATS_DE_DERIVATION = [
  { fonction: lectureDeLaPlage, lectures: 'corpus' },
  { fonction: croissancesDeLaPlage, lectures: 'corpus', retour: { type: 'objetPartiel', champs: {
    refus: { type: 'collection', element: { type: 'objetPartiel', champs: { ere: { type: 'union', variantes: [{ type: 'chaine' }, { type: 'null' }] } } } },
    reclassements: { type: 'collection', element: { type: 'objetPartiel', champs: { ere: { type: 'union', variantes: [{ type: 'chaine' }, { type: 'null' }] } } } },
    notes: { type: 'collection', element: { type: 'chaine' } },
    plage: { type: 'chaine' },
    indisponible: { type: 'union', variantes: [{ type: 'chaine' }, { type: 'null' }] },
  } } },
]

/** La porte de plage telle qu'une ère la charge (`jugeDeLEre`) : son module, ses deux juges, et sa
 *  VIE, une image JSON-objet dont `entreesNominatives` voit l'entrée. */
export const PORTE_DE_PLAGE = Object.freeze({
  module: cheminDuModule(import.meta.url),
  exports: ['refusDeLaPlage', 'reclassementsDeLaPlage'],
  vie: vieDeLaPorte,
})

/** La VIE d'une porte de plage chargée : son `entreesNominatives` voit l'entrée d'une image JSON-objet, et son
 *  `refusDeLaPlage` refuse le commit qui la fait naître sans `CLIQUET:`, le cumul en croissance. */
async function vieDeLaPorte({ module, charger }) {
  const { entreesNominatives } = await charger('scripts/guards/lib/stocksNominatifs.mjs')
  const chemin = (dossiers, extension) => `${['scripts', ...dossiers].join('/')}.${extension}`
  const fichier = chemin(['guards', 'vie-stock'], 'json')
  const image = texteDeStock('vie de la porte', [{ fichier: chemin(['vie'], 'mjs') }])
  const entrees = entreesNominatives(image, fichier)
  if (entrees?.length !== 1) return false
  const lignes = image.split('\n').slice(0, -1)
  const diff = [`diff --git a/${fichier} b/${fichier}`, 'new file mode 100644', '--- /dev/null', `+++ b/${fichier}`,
    `@@ -0,0 +1,${lignes.length} @@`, ...lignes.map((l) => `+${l}`), ''].join('\n')
  const images = { lirePostImage: (f) => (f === fichier ? image : null), lirePreImage: () => null, renommages: new Map() }
  const refus = module.refusDeLaPlage({
    commits: [{ sha: '0'.repeat(40), message: '', diff, images }],
    cumul: [{ fichier, parCle: new Map([[entrees[0].cle, 1]]) }],
  })
  return refus.length > 0
}

/**
 * Les commits lus (`croissancesDeLaPlage`) jugés chacun par la porte de son ÈRE (`groupesParEre`) : refus
 * et reclassements dans l'ordre de l'histoire, chacun avec son `ere` ; `eres` = `[{ ere, commits, note }]`.
 * Une ère sans la porte, non chargeable, ou un tronc illisible : la porte actuelle juge, et la note le dit.
 * @param {import('./gitPorte.mjs').Depot} depot @param {object[]} commits
 * @param {Pick<ReturnType<typeof lectureDeLaPlage>, 'cumul' | 'projectionDuTronc'>} bilans
 * @param {string} tronc le tronc des ères (`lectureDeLaPlage`, `troncDesEres`)
 * @param {Parameters<typeof groupesParEre>[3]} [porte]
 */
async function jugeesParLeurEre(depot, commits, bilans, tronc, porte = PORTE_DE_PLAGE) {
  const rang = new Map(commits.map((c, i) => [c.sha, i]))
  const refus = []
  const reclassements = []
  const eres = []
  const enCroissance = porteursEnCroissance(bilans.cumul)
  for (const { ere, commits: groupe, juge: deLEre, note } of await groupesParEre(depot, commits, tronc, porte)) {
    eres.push({ ere, commits: groupe.map((c) => c.sha), note })
    const juge = deLEre ?? { refusDeLaPlage, reclassementsDeLaPlage }
    refus.push(...juge.refusDeLaPlage({ commits: groupe.filter((c) => refusable(c, enCroissance)), ...bilans }).map((r) => ({ ...r, ere })))
    reclassements.push(...juge.reclassementsDeLaPlage({ commits: groupe }).map((r) => ({ ...r, ere })))
  }
  const ordre = (a, b) => rang.get(a.sha) - rang.get(b.sha)
  return { refus: refus.sort(ordre), reclassements: reclassements.sort(ordre), eres }
}
