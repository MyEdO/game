// CROISSANCE D'UN STOCK NOMINATIF dans un diff. Un stock (tableau/Set/Map/objet de chemins
// `src/…`, `scripts/…`, `docs/…`, parfois `fichier:ligne`) est une DETTE qui va vers zéro : il
// DÉCROÎT. Un stock qui naît ou grossit est une exemption de plus, et l'ajout d'une ligne y est
// toujours le chemin le plus court pour rendre une CI verte — c'est exactement ce que le cliquet
// doit rendre visible (même raison que l'interdit du PLAFOND en tête de `stock.mjs`).
//
// FRONTIÈRE (celle de `stock.mjs`) : cette lib CALCULE, le VERDICT appartient à l'appelant — la
// porte du commit (`scripts/git-hooks/porte-du-commit.mjs`) et les portes a posteriori (dernier commit,
// plage poussée) décident, avec quel message et sous quelle dérogation.
//
// PÉRIMÈTRE : les fichiers où un stock vit dans ce dépôt — tests de `src/**`, libs de garde
// `scripts/guards/lib/**`, tests de `scripts/**`, tables JSON de `scripts/hooks/`, de
// `scripts/guards/` et de `scripts/guards/lib/`, les stocks NOMMÉS de l'Atlas RAW (`scripts/raw/*-stock.json`, #1709) et les BASELINES
// de compte qui les voisinent (`scripts/raw/*-baseline.json` — #1711 T1). Ces motifs nomment
// des FAMILLES, pas des dossiers, et le test de périmètre les CONFRONTE à une dérivation : tout JSON
// suivi dont la racine est un objet à CLÉS-CHEMINS, ou qui porte une liste d'entrées à champ
// `fichier`, doit tomber sous l'un d'eux — sans quoi le rouge le NOMME. Il est exprimé
// en EXPRESSIONS RÉGULIÈRES et non en littéraux de chemin : un tableau de chemins écrit ici serait
// lui-même vu comme un stock par la règle qu'il sert.
//
// CE QU'UNE BASELINE DE COMPTE DÉCLARE, ET CE QU'ELLE TAIT (#1711 T1, le filet). Une baseline gèle
// un COMPTE PAR FICHIER : `{ "src/x.ts": 3 }`. La porte compte des
// ENTRÉES nommées, et la CLÉ en est une — un fichier qui entre au gel est donc vu, déclarable par
// `CLIQUET:`. Le NOMBRE, lui, n'en est pas une : relever `2 → 3` est `-1/+1` sur la même ligne, net
// 0, invisible aux deux portes ; et une entrée qui ne nomme AUCUN fichier (`{ "chapitre": "LDB 8",
// "folio": 12 }`, les gels par chapitre) n'est vue par aucune porte non plus. La forme qui rend un
// relèvement déclarable est le stock NOMINATIF — une entrée par occurrence, comme
// `scripts/raw/source-tables-stock.json` : l'ajout y est une LIGNE de plus. Le filet couvre les
// clés neuves ; les baselines de compte de `scripts/raw` sont, elles, passées à la forme nominative
// (#1711 T2-T4, puis les ancres sans contenu #1727 T2 : leurs entrées nomment le chapitre
// par son CHEMIN `Source/…md`, donc 51 entrées vues sur 51 là où le nom NU à espaces
// (`"05 - Amibe.md"`) n'en donnait AUCUNE à voir). Aucun porteur suivi n'est sous ce filet.
// UNE CLASSE RESTE, et c'est la FORME qui la tient : deux RUBRIQUES d'un même fichier entre
// lesquelles une entrée se DÉPLACE sont net 0 (`-1` et `+1` sous le même toit). C'est pourquoi les
// deux classes d'ancres sans contenu vivent en DEUX FICHIERS
// (`empty-folios-perdues-stock.json` / `…-benignes-stock.json`) : le déclassement d'une page perdue y
// est une croissance nette du fichier receveur, donc un `CLIQUET:` à porter au message.
//
// DÉFINITION. Un PORTEUR est un littéral de TABLEAU ou d'OBJET atteignable depuis une liaison de
// MODULE — `export const X = …`, `const X = …` de module, IIFE, fonction déclarée puis exportée.
// Les options imbriquées appartiennent à leur ARGUMENT. Un tableau scalaire joint avec '/' ou '\\'
// et le descripteur canonique { dossier, suffixe, recursif } ne sont pas des collections nominatives.
// Dans une suite, le littéral `fichiers` des options directement passées en argument 0 aux fabriques
// de depotGabarit est une fixture jetable, comme le livre passé en argument 0 aux fabriques de catalogue
// de test (`FABRIQUES_DE_CATALOGUE`, #5070). L'appel est prouvé par `estAppelDeclare` ; les options
// voisines et les collections déclarées séparément gardent leur mesure. Le checker n'est emprunté
// que si un import candidat est présent, et reste vivant pendant tout le parcours.
// Un ARGUMENT qui ne nomme AUCUN FICHIER est un PARAMÈTRE, pas un porteur : c'est une liste de
// RACINES que l'appelé consomme (`readCorpus(['src/noyau', 'src/engine'])`). Dès qu'un fichier y est
// nommé (extension, ou `fichier:ligne`), le littéral RESTE un porteur quelle que soit la façade —
// `defineStock([ … ])`, `registre([ … ])`, `Array.from([ … ])`, `Object.freeze([ … ])`,
// `new Set([ … ])` : même refus qu’en TÊTE de `lignesLocales`, un stock reste un stock.
// Une ENTRÉE vit à la ligne de son PREMIER caractère, et se lit ainsi :
//   · un ÉLÉMENT de tableau est une entrée si son sous-arbre nomme un fichier — un objet élément
//     compris —, et l'on n'y descend jamais ;
//   · une PROPRIÉTÉ d'objet dont la CLÉ nomme un fichier est une entrée, sans descente (le registre
//     `AUTO_RESOLUS` : `'criticals.json': …`) ;
//   · sinon, une propriété dont la VALEUR est elle-même un littéral de tableau ou d'objet est une
//     RUBRIQUE — un porteur imbriqué (`'test:hooks': [ … ]`) : on y descend, on ne la compte pas ;
//   · toute autre propriété est une entrée si son sous-arbre nomme un fichier.
// Une CLÉ D'ACCÈS indexé (`base['species.json']`) LIT un document, elle n'en déclare aucun : elle ne
// nomme rien, dans un porteur comme ailleurs (#5144).
// Une propriété dont la clé est `foyer` n'est jamais lue, ni sa valeur ni rien au-dessous : un FOYER
// déclaré (le fichier où une construction a le droit de vivre, `sAppliqueA` de `sourceCorpus.mjs`)
// n'est pas une dette.
// Une ENTRÉE NOMINATIVE est une entrée de stock au sens LARGE, celle que cette porte compte :
// `estEntreeNominative` en juge une ligne, `entreesNominatives` les lit dans une image. Une entrée de
// site (`{ fichier, ref, occurrence }`, `stock.mjs`) en est une espèce.
// En JSON, tout est de portée module. Aucun seuil de taille : la porte compte des entrées nées et
// mortes, jamais des stocks.
//
// PORTÉE DE MODULE : une entrée ne compte que si elle vit au niveau du MODULE. Un littéral écrit
// dans une fonction passée en ARGUMENT d'un appel (`test(…)`, `it(…)`, `map(…)`) est une DONNÉE
// LOCALE, pas un stock : il ne survit pas à l'appel qui le porte et ne s'ajoute à aucune dette. Une
// fonction DÉCLARÉE au module, exportée ou non, reste de portée module : c'est une enveloppe d'une
// ligne autour d'un stock (`lignesLocales`). La position se décide sur
// le POST-IMAGE du fichier par l'AST TypeScript, jamais par indentation (les trois « entrées » de
// `429b9a1a2`, les deux faux positifs de `91c928d16` et le `+8` de `572e60b8b` sont tous de cette
// classe ; précédent `0d6ddeee1` : la classe se règle au garde, jamais à la fixture).
//
// MIGRATION DE SITE DE TEST (#1735) : même propriétaire de stock (ou renommage Git), même contenu
// complet hors fichier, même titre littéral. Le titre existe dans l'ancien fichier avant et dans le
// nouveau après, manque dans le nouveau avant, et l'ancien fichier disparaît. Les deux membres
// appariés quittent le bilan ; une panne de lecture ne prouve aucune disparition. Les deux adresses
// sont des suites (`estSuiteVitest`). Les appels sont liés aux imports runtime Vitest/node:test
// (`liaisonImportee`), ou aux globals it/test sans liaison locale. L'ordre des champs ne fait rien,
// une clé calculée ou un étalement ne prouve rien. Lectures et titres sont cachés pour le seul bilan.
// UNE SEULE SOURCE D'IMAGE : le lecteur `lirePostImage` que l'appelant fournit (contrat
// `lirePostImage` de `gitPorte.mjs`). `croissanceDesStocks` REFUSE nommément l'appel qui n'en porte
// pas — un compte sans image ment —, et ne reconstruit aucune image depuis le diff. VOIE NOMINALE :
// les deux lecteurs rendent leur image, `entreesNominatives` y pose les entrées, et le compte est
// l'écart des deux images, entrée par entrée (`ecartDEntrees`) ; le diff ne dit que les porteurs
// touchés, nés ou supprimés. REPLI : quand le lecteur rend `null` (fichier supprimé, binaire, dialecte
// hors `DIALECTE`), `estEntreeNominative` juge la LIGNE seule et l'entrée COMPTE — la porte perd sa
// précision, jamais sa vue. Ce que le repli ne sait pas lire, il le rate : entrée MULTILIGNE,
// entrée-objet JSON, propriété dont la CLÉ ne nomme pas de fichier alors que sa valeur en nomme
// (`"sites": [ … ]`). Les appelants de production
// fournissent l'image (`plageStock.mjs`, `scripts/git-hooks/porte-du-commit.mjs`).
//
// CE QUE LA RÈGLE MESURE MAL, par construction, et qui doit se lire ici plutôt que se découvrir :
//   · plusieurs entrées sur UNE ligne = SOUS-COMPTAGE (la ligne compte pour une), jamais une cécité :
//     la croissance reste vue, son ampleur est minorée ;
//   · une entrée dont aucun littéral ne nomme un fichier (id numérique, nom de symbole seul) est
//     hors de vue : `structuresStock.mjs` porte 1088 membres directs de porteurs, 1049 nomment un
//     fichier — 39 hors de vue (mesuré à `b55d69da7`) ;
//   · une entrée MULTILIGNE vit à la ligne de son PREMIER caractère : un diff qui n'ajoute que des
//     lignes internes d'une entrée déjà là ne compte rien (angle mort latent aujourd'hui, que
//     `scripts/hooks/ecrans-ui.json` deviendra le jour où une entrée y tiendra sur deux lignes) ;
//   · le REPLI ne voit ni accolade ouvrante ni entrée multiligne : ce qu'il rate, il le rate en
//     silence, et c'est le prix d'une image que le lecteur rend `null` ;
//   · une table de MAPPING qui vit sous un chemin de `PORTEURS` (`hors-modal-intent-path.test.ts`)
//     compte comme un stock : la condition de porteur est un CHEMIN, et une ligne de mapping de plus dans une lib de garde se DÉCLARE par `CLIQUET:` comme
//     toute autre croissance ;
//   · un stock de DOSSIERS passé en ARGUMENT est HORS DE VUE, et c'est le prix payé pour cesser de
//     compter une marche d'arbre migrée : `registre(['src/noyau', 'src/engine'])` écrit au module ne
//     rend aucune entrée, là où `const R = ['src/noyau', 'src/engine']` en rend deux. Le REPLI de ligne,
//     lui, ne les voit dans aucun des deux cas ;
//   · un ARGUMENT qui NOMME un fichier reste compté : les sept façades d'une ligne de la sonde du
//     juge (2026-09-07) — `defineStock`, `registre`, `Array.from`, `[].concat`, identité,
//     `Object.freeze(registre([ … ]))`, `table({ 'src/a.ts': 1 })` — rendent chacune leurs entrées ;
//   · une flèche à corps CONCIS reste de portée MODULE (`export const stock = () => [ … ]`) : c'est
//     l'une des trois enveloppes d'une ligne mesurées le 2026-09-04, et la traiter en corps de
//     fonction rouvrirait ce contournement ;
//   · les DIALECTES des porteurs de test ne sont pas énumérés ici : ils viennent du fragment
//     `SUFFIXE_SUITE` (`fichierVitest.mjs`), qui les porte tous — une suite née en `.mts` ou en
//     `.mjs` sous `src/` entre dans le périmètre sans qu'on revienne sur cette liste.
import { estSuiteVitest } from './fichierVitest.mjs'
import { parUnitesDeCode } from './lister.mjs'
import { analyserCorpus, typescript } from './dialecte.mjs'
import { contexteImports, liaisonImportee } from './liaisonsDuProgramme.mjs'
import { enteteDeHunk } from './hunks.mjs'
import {
  cheminNormalise,
  copierSite,
  entreesNominatives,
  estEntreeNominative,
  estPorteurDeStock,
  EXTENSION,
  fichierNommePar,
  importsDeType,
  lireLesImages,
  sitesDesEntrees,
} from './sitesNominatifs.mjs'

/** Les images des `fichiers` que rend le lecteur `lire`, analysées ensemble (`lireLesImages`). */
function lireEnsemble(lire, fichiers) {
  if (typeof lire === 'function') lireLesImages(fichiers.map((rel) => ({ rel, text: lire(rel) })).filter(({ text }) => typeof text === 'string'));
}

/** Entrées d'une image de fichier (`entreesNominatives`), chacune avec son `texte` ENTIER, de `ligne` à
 *  `fin`, lignes rognées et jointes d'une espace, sans la virgule qui la sépare de la suivante (la dernière
 *  d'une liste n'en porte pas, et la gagne en changeant de rang) : c'est l'IDENTITÉ de l'entrée. La seule ligne
 *  nommante confondait deux entrées-objets JSON distinctes du même fichier (`{ famille, fichier, ref }`
 *  ne diffèrent qu'hors de la ligne `fichier`), et une fusion comptait comme une seule les deux
 *  entrées nées de chaque côté (#5615). `null` quand l'image ne se lit pas : lecteur absent, fichier absent de l'image (le
 *  lecteur rend `null`), dialecte inconnu (`entreesNominatives` rend `null`) ; le REPLI de ligne juge
 *  alors, et l'entrée COMPTE. Toute autre erreur, du lecteur ou de l'outillage, se PROPAGE (#2503).
 *  @returns {{ ligne: number, nomme: number, fin: number, cle: string, texte: string }[] | null} */
function entreesDeLImage(lire, fichier) {
  if (typeof lire !== 'function') return null;
  const source = lire(fichier);
  if (typeof source !== 'string') return null;
  const lignes = source.split('\n');
  const texte = (e) => lignes.slice(e.ligne - 1, e.fin).map((l) => l.replace(/\r$/, '').trim()).join(' ').replace(/,$/, '');
  return entreesNominatives(source, fichier)?.map((e) => copierSite(e, { ...e, texte: texte(e) })) ?? null;
}

/** `ligne` → `nomme` d'une image lue (`entreesDeLImage`), ou `null`. */
const lignesDEntrees = (entrees) => entrees && new Map(entrees.map((e) => [e.ligne, e.nomme]));

/** `sans` nomme-t-il le fichier `avec` privé de son extension, `sans` n'en ayant aucune ? */
const extensionAjoutee = (sans, avec) => !EXTENSION.test(sans) && avec.replace(EXTENSION, '') === sans && avec !== sans;

/**
 * L'APPARIEMENT des entrées de deux images (#2223) : une entrée d'`apres` s'apparie à une entrée
 * d'`avant` de même `cle`, à texte égal d'abord, puis à clé seule (une valeur réécrite). Au SECOND
 * RANG, une morte et une née qui restent s'apparient quand l'une nomme `p` sans extension et l'autre
 * `p.<ext>` (`extensionAjoutee`, dans les deux sens) ; deux chemins à extension ne s'apparient jamais.
 * Les objets rendus sont ceux reçus : `paires` = `[avant, apres]`.
 * @template {{ cle: string, texte: string }} E
 * @param {E[]} avant @param {E[]} apres
 * @param {{ cle?: (e: E) => string, extensions?: boolean }} [options]
 * @returns {{ paires: [E, E][], nees: E[], mortes: E[] }}
 */
function apparier(avant, apres, { cle = (e) => e.cle, extensions = true } = {}) {
  /** @type {Map<string, E[]>} */
  const restantes = new Map();
  for (const e of avant) {
    const k = cle(e);
    (restantes.get(k) ?? restantes.set(k, []).get(k)).push(e);
  }
  const paires = [];
  const aTexteInegal = apres.filter((e) => {
    const memes = restantes.get(cle(e)) ?? [];
    const i = memes.findIndex((m) => m.texte === e.texte);
    if (i < 0) return true;
    paires.push([memes.splice(i, 1)[0], e]);
    return false;
  });
  const aCleInegale = aTexteInegal.filter((e) => {
    const [a] = (restantes.get(cle(e)) ?? []).splice(0, 1);
    if (a) paires.push([a, e]);
    return !a;
  });
  const mortes = [...restantes.values()].flat();
  if (!extensions) return { paires, nees: aCleInegale, mortes };
  const nees = aCleInegale.filter((e) => {
    const i = mortes.findIndex((m) => extensionAjoutee(cle(m), cle(e)) || extensionAjoutee(cle(e), cle(m)));
    if (i < 0) return true;
    paires.push([mortes.splice(i, 1)[0], e]);
    return false;
  });
  return { paires, nees, mortes };
}
const vueDEntree = entree => copierSite(entree, { cle: entree.cle, texte: entree.texte });

/**
 * Ce qui NAÎT et ce qui MEURT entre deux images, en ENTRÉES identifiées par leur `cle` (#2223,
 * `apparier`). Réordonner, réindenter ou réécrire la valeur d'une entrée ne fait rien naître.
 * @param {{ cle: string, texte: string }[]} pre @param {{ cle: string, texte: string }[]} post
 * @returns {{ nees: { cle: string, texte: string }[], mortes: { cle: string, texte: string }[] }}
 */
function ecartDEntrees(pre, post) {
  const { nees, mortes } = apparier(pre, post);
  return { nees: nees.map(vueDEntree), mortes: mortes.map(vueDEntree) };
}

/** @typedef {{ cle: string, texte: string }} EntreeDeFusion */
/** @typedef {{ retenues: EntreeDeFusion[], perdues: EntreeDeFusion[], autorisees: number, parents?: number[], lireApres?: () => string | null }} TransactionDeStock */

/** #3050 */
function provenanceDuStock(base, transactions, suivies, fichier) {
  const socle = base.map((e) => ({ ...e, origine: { base: e } }))
  const etats = new Map([[-1, socle]])
  const retraits = new Map()
  const etat = (i) => {
    if (etats.has(i)) return etats.get(i)
    const transaction = transactions[i]
    const image = transaction.lireApres && entreesDeLImage(transaction.lireApres, fichier)
    const textes = new Set(image?.map(identite))
    const versions = new Map()
    for (const entree of (transaction.parents ?? [i - 1]).flatMap(etat)) {
      if (!versions.has(entree.origine) || textes.has(identite(entree))) versions.set(entree.origine, entree)
    }
    const avant = [...versions.values()]
    const parties = new Set(apparier(avant, transaction.perdues, suivies).paires.map(([e]) => e))
    retraits.set(i, [...parties].map((e) => e.origine))
    const apres = [
      ...transaction.retenues.map((e) => ({ ...e, origine: { commit: i } })),
      ...avant.filter((e) => !parties.has(e)),
    ]
    const projetees = image ? apparier(apres, image, suivies).paires.map(([ancienne, e]) => ({ ...e, origine: ancienne.origine })) : apres
    etats.set(i, projetees)
    return projetees
  }
  return { presentes: etat(transactions.length - 1), retraits }
}

/** #3050 */
function financerLesNaissances({ transactions, retraits, communes, effectives, cibles }) {
  const source = Symbol()
  const puits = Symbol()
  const graphe = new Map()
  const pertes = []
  const donnes = new Set()
  const jetons = new Set()
  const relier = (de, vers, capacite = 1) => {
    const sorties = graphe.get(de) ?? new Map()
    const retours = graphe.get(vers) ?? new Map()
    sorties.set(vers, (sorties.get(vers) ?? 0) + capacite)
    if (!retours.has(de)) retours.set(de, 0)
    graphe.set(de, sorties)
    graphe.set(vers, retours)
  }
  const limiter = (origine) => {
    if (!jetons.has(origine)) {
      relier(origine.commit, origine)
      jetons.add(origine)
    }
  }
  for (const [i, { autorisees }] of transactions.entries()) {
    if (autorisees) relier(source, i, autorisees)
    for (const origine of retraits.get(i) ?? []) {
      if (origine.commit !== undefined) {
        limiter(origine)
        relier(origine, i)
      } else if (effectives.has(origine.base)) {
        if (!donnes.has(origine.base)) relier(source, origine.base)
        donnes.add(origine.base)
        relier(origine.base, i)
      } else if (communes.has(origine.base)) {
        pertes.push(i)
      }
    }
  }
  for (const [entree, origine] of cibles) {
    limiter(origine)
    relier(origine, entree)
    relier(entree, puits)
  }
  const augmenter = () => {
    const chemin = new Map([[source, null]])
    const visites = [source]
    for (const noeud of visites) {
      if (noeud === puits) break
      for (const [vers, capacite] of graphe.get(noeud) ?? []) {
        if (capacite > 0 && !chemin.has(vers)) {
          chemin.set(vers, noeud)
          visites.push(vers)
        }
      }
    }
    const payee = chemin.get(puits)
    if (!payee) return null
    for (let etape = puits; etape !== source;) {
      const avant = chemin.get(etape)
      graphe.get(avant).set(etape, graphe.get(avant).get(etape) - 1)
      graphe.get(etape).set(avant, graphe.get(etape).get(avant) + 1)
      etape = avant
    }
    return payee
  }
  const financer = () => {
    const payees = []
    for (let entree = augmenter(); entree !== null; entree = augmenter()) payees.push(entree)
    return payees
  }
  if (financer().length === cibles.size) return []
  for (const i of pertes) relier(source, i)
  return financer()
}

/** #3050 */
function naissancesDuDoubleSolde({ base, chantier, tronc, vueDuChantier, vueDuTronc, fusion, cleSuivie, journal, fichier }) {
  const mortsDuTronc = new Set(vueDuTronc.mortes)
  const communs = new Set(vueDuChantier.mortes.filter((e) => mortsDuTronc.has(e)))
  if (!communs.size) return []
  const { nees, mortes } = apparier(tronc, fusion, { extensions: false })
  const auDelaDuTronc = new Set(nees)
  const neesDansLeChantier = new Set(vueDuChantier.nees)
  const suivies = { cle: cleSuivie }
  const nouvellesVivantes = new Map(apparier(chantier, fusion, suivies).paires
    .filter(([origine, finale]) => neesDansLeChantier.has(origine) && auDelaDuTronc.has(finale)))
  if (!nouvellesVivantes.size) return []
  const sortiesEffectives = new Set(mortes)
  const surLeTronc = new Map(vueDuTronc.paires)
  const soldesEffectifs = new Set(vueDuChantier.mortes.filter((e) => sortiesEffectives.has(surLeTronc.get(e))))
  const transactions = journal?.() ?? [{
    retenues: vueDuChantier.nees,
    perdues: vueDuChantier.mortes,
    autorisees: Math.max(0, vueDuChantier.nees.length - vueDuChantier.mortes.length),
  }]
  const { presentes, retraits } = provenanceDuStock(base, transactions, suivies, fichier)
  const cibles = new Map(apparier(presentes, chantier, suivies).paires
    .filter(([e, actuelle]) => e.origine.commit !== undefined && nouvellesVivantes.has(actuelle))
    .map(([e, actuelle]) => [nouvellesVivantes.get(actuelle), e.origine]))
  if (!cibles.size) return []
  return financerLesNaissances({ transactions, retraits, communes: communs, effectives: soldesEffectifs, cibles })
}

/**
 * Ce qu'une FUSION fait naître ou mourir, en ENTRÉES comptées par CLÉ, PUR (#2223) : contre sa fusion AUTOMATIQUE,
 * rejouée sur les entrées de ses parents réels et de leur `base` commune, et contre son parent TRONC (#1463, #3023).
 * La fusion automatique garde une entrée de `base` que les deux côtés gardent, dans la version du côté qui la réécrit
 * (`apparier`), et perd celle qu'un côté retire ; elle porte les entrées nées d'un côté ou de l'autre, en MULTIENSEMBLE
 * (le même texte des deux côtés compte une fois, une copie née de `^1` en consomme une née de `^2`).
 * Une clé NAÎT de ce dont la fusion la porte de plus que l'automatique ET que le tronc (`tronc` = le rang du parent
 * tronc, `rangDuTronc`, git/histoire.mjs ; sans tronc, l'automatique seule) : aucune clé ne paie une autre. Le fichier naît
 * de même sur ses totaux, ce qui attrape une clé renommée gardée sous ses deux noms ; la croissance retenue est la plus
 * haute des deux. Sans croissance, une clé MEURT symétriquement. Les entrées rendues sont celles des clés qui croissent
 * (ou meurent), d'abord celles dont le texte n'est ni dans l'automatique ni dans le tronc. `renommages` (chemin de la base
 * commune ↦ chemin d'un parent) compte une clé sous le nom que son fichier prend, comme `bilanDuPorteur` d'un commit.
 * CONTRAT : les entrées de `base` sont des objets DISTINCTS — l'appariement les reconnaît par
 * identité d'objet, et deux entrées partageant un objet n'en feraient qu'une.
 * @param {{ base: EntreeDeFusion[], parents: [EntreeDeFusion[], EntreeDeFusion[]], fusion: EntreeDeFusion[], tronc?: 0 | 1 | null, renommages?: Map<string, string>, journal?: () => TransactionDeStock[], fichier?: string }} p
 * @returns {{ nees: EntreeDeFusion[], mortes: EntreeDeFusion[], clesDuSolde?: Set<string>, soldeSeul?: boolean }}
 */
export function apportDeFusion({ base, parents, fusion, tronc = null, renommages = new Map(), journal, fichier }) {
  const [c1, c2] = parents.map((cote) => apparier(base, cote))
  const [g1, g2] = [c1, c2].map((c) => new Map(c.paires))
  const gardees = base.flatMap((e) => {
    if (!g1.has(e) || !g2.has(e)) return []
    const versions = [g1.get(e), g2.get(e)]
    const reecrites = versions.filter((v) => v.texte !== e.texte)
    return [reecrites.length === 2 && tronc !== null ? versions[tronc] : (reecrites[0] ?? e)]
  })
  const deUn = [...c1.nees]
  const nesDesCotes = [...c1.nees, ...c2.nees.filter((e) => {
    const i = deUn.findIndex((d) => d.cle === e.cle && d.texte === e.texte)
    if (i < 0) return true
    deUn.splice(i, 1)
    return false
  })]
  const automatique = [...gardees, ...nesDesCotes]
  const references = [automatique, ...(tronc === null ? [] : [parents[tronc]])]
  const suivies = new Map([...renommages].map(([avant, apres]) => [cheminNormalise(avant), cheminNormalise(apres)]))
  const cleSuivie = (e) => suivies.get(e.cle) ?? e.cle
  const decompte = (entrees, cle = cleSuivie) => entrees.reduce((n, e) => n.set(cle(e), (n.get(cle(e)) ?? 0) + 1), new Map())
  const [parCleDeLaFusion, ...parCleDesReferences] = [fusion, ...references].map((entrees) => decompte(entrees))
  /** Le plus petit `ecart(reference)` sur les décomptes des références, borné à 0. */
  const plancher = (ecart) => Math.max(0, Math.min(...parCleDesReferences.map(ecart)))
  const nait = (k) => plancher((r) => (parCleDeLaFusion.get(k) ?? 0) - (r.get(k) ?? 0))
  const meurt = (k) => plancher((r) => (r.get(k) ?? 0) - (parCleDeLaFusion.get(k) ?? 0))
  const total = (n) => [...n.values()].reduce((s, v) => s + v, 0)
  const cles = [...new Set([fusion, ...references].flat().map(cleSuivie))]
  const parCles = cles.reduce((s, k) => s + nait(k), 0)
  const croissance = Math.max(parCles, plancher((r) => total(parCleDeLaFusion) - total(r)))
  /** `entrees`, celles dont le texte manque au plus grand nombre des images `contre` d'abord. */
  const inedites = (entrees, contre) => {
    const textes = contre.map((entreesContre) => decompte(entreesContre, identite))
    const vues = (e) => textes.filter((t) => t.has(identite(e))).length
    return [...entrees].sort((a, b) => vues(a) - vues(b))
  }
  const prises = (entrees, contre, quota) => cles.flatMap((k) => inedites(entrees.filter((e) => cleSuivie(e) === k), contre).slice(0, quota(k)))
  const soldes = tronc === null ? [] : naissancesDuDoubleSolde({
    base, chantier: parents[1 - tronc], tronc: parents[tronc], vueDuChantier: [c2, c1][tronc],
    vueDuTronc: [c1, c2][tronc], fusion, cleSuivie, journal, fichier,
  })
  if (croissance > 0 || soldes.length > 0) {
    const reprises = new Set(soldes)
    const disponibles = fusion.filter((e) => !reprises.has(e))
    const parCle = prises(disponibles, references, nait)
    const enPlus = inedites(disponibles.filter((e) => !parCle.includes(e)), references).slice(0, croissance - parCle.length)
    return {
      nees: [...parCle, ...enPlus, ...soldes].map(vueDEntree), mortes: [],
      ...(soldes.length ? {
        clesDuSolde: new Set(soldes.map((e) => e.cle)),
        soldeSeul: parCle.length + enPlus.length === 0,
      } : {}),
    }
  }
  return { nees: [], mortes: prises(tronc === null ? automatique : parents[tronc], [fusion], meurt).map(vueDEntree) }
}

/** L'identité TEXTUELLE d'une entrée : sa clé et son texte. */
const identite = (e) => `${e.cle}\n${e.texte}`

/**
 * Bilan d'une FUSION, porteur par porteur, PUR (#2223) : `apportDeFusion` sur les images de chacun
 * des `fichiers` — la fusion, ses deux parents, leur base commune —, rendu comme `bilanDesStocks`.
 * Une image absente (`null`) n'a aucune entrée ; une image hors `DIALECTE` non plus (les familles de
 * `PORTEURS` sont toutes dans un dialecte). `tronc` = le rang du parent tronc, `renommages()` = les fichiers que ses
 * parents renomment depuis la base commune, lus à la demande (`apportDeFusion`).
 * @param {{ fichiers: string[], lire: { fusion: (c: string) => string | null, parents: [(c: string) => string | null, (c: string) => string | null], commune: (c: string) => string | null }, tronc?: 0 | 1 | null, renommages?: () => Map<string, string>, journal?: (fichier: string) => TransactionDeStock[] }} p
 * @returns {ReturnType<typeof bilanDesStocks>}
 */
export function bilanDeFusion({ fichiers, lire, tronc = null, renommages = () => new Map(), journal }) {
  const porteurs = fichiers.filter(estPorteurDeStock).sort(parUnitesDeCode)
  const suivis = porteurs.length ? renommages() : new Map()
  return porteurs.map((fichier) => {
    const entrees = (l) => entreesDeLImage(l, fichier) ?? []
    const { nees, mortes, clesDuSolde, soldeSeul } = apportDeFusion({
      base: entrees(lire.commune),
      parents: [entrees(lire.parents[0]), entrees(lire.parents[1])],
      fusion: entrees(lire.fusion),
      tronc,
      renommages: suivis,
      journal: journal && (() => journal(fichier)),
      fichier,
    })
    return { ...bilanDuPorteur(fichier, nees, mortes, new Map()), ...(clesDuSolde && { clesDuSolde, soldeSeul }) }
  })
}

/** #3050 */
export function bilanDesClesReelles(fichiers, lireAvant, lireApres) {
  const porteurs = fichiers.filter(estPorteurDeStock);
  lireEnsemble(lireAvant, porteurs);
  lireEnsemble(lireApres, porteurs);
  return porteurs.map((fichier) => {
    const { nees, mortes } = apparier(entreesDeLImage(lireAvant, fichier) ?? [], entreesDeLImage(lireApres, fichier) ?? [], { extensions: false })
    return bilanDuPorteur(fichier, nees, mortes, new Map())
  })
}

/** Le bilan d'un porteur : `parCle` = clé → nées moins mortes, les mortes reportées par `renommages`
 *  (chemin au parent ↦ chemin au commit, normalisés comme une clé). */
function bilanDuPorteur(fichier, retenues, perdues, renommages) {
  /** @type {Map<string, number>} clé → croissance nette */
  const parCle = new Map();
  const reportees = new Map([...renommages].map(([a, b]) => [cheminNormalise(a), cheminNormalise(b)]));
  for (const { cle: k } of retenues) parCle.set(k, (parCle.get(k) ?? 0) + 1);
  for (const { cle: k } of perdues) {
    const reportee = reportees.get(k) ?? k;
    parCle.set(reportee, (parCle.get(reportee) ?? 0) - 1);
  }
  return { fichier, retenues, perdues, parCle };
}

/** En-têtes de diff qui ne portent ni contenu ni numérotation. Ceux qui en portent sont lus AVANT :
 *  `diff --git ` (drapeau de zone d'en-tête) et `--- `/`+++ ` (les chemins pré et post). */
const ENTETE_INERTE =
  /^(?:index |old mode |new mode |similarity |dissimilarity |rename |copy |new file mode |deleted file mode |Binary files |GIT binary patch|\\)/;

/**
 * DÉPLACEMENT : une entrée qui QUITTE un porteur DISPARU et reparaît À L'IDENTIQUE ailleurs dans le
 * même diff. Le stock ne grandit pas — c'est le même élément, sous un autre toit —, donc
 * `git mv aStock.mjs bStock.mjs` d'un porteur de six entrées vaut net 0 (#1720). Un `CLIQUET: +6`
 * y serait faux par construction : `+N` compte les entrées du stock, pas un déménagement.
 *
 * BORNE : la source doit DISPARAÎTRE (son post-chemin est `/dev/null`). Sa raison est un
 * CONSERVATISME fail-closed, pas une doctrine du compte — entre deux porteurs VIVANTS, le retrait
 * reste créditable à SON site, hors migration de site de test prouvée par
 * `apparierLesSitesDeTests`. Une redistribution sans cette preuve se DIT par `CLIQUET:`. Rien ne
 * reste à créditer : ses entrées ont déménagé, la porte le lit sans avoir à deviner une intention.
 * L'appariement se fait sur le TEXTE de l'entrée, un pour un.
 *
 * CE QU'IL NE VOIT PAS, mesuré : une entrée RÉÉCRITE en chemin n'est plus la même (c'est le but),
 * mais une entrée seulement REFORMATÉE non plus — guillemets doubles, ou déplacement accompagné
 * d'une retouche — et elle se recompte `+1` chez le receveur (mesuré `+2` sur un renommage de deux
 * entrées dont une requotée). La RÉINDENTATION et la virgule finale, elles, n'y échappent pas : le
 * texte est comparé `trim()` et sans virgule finale (`entreesDeLImage`, mesuré `[]`).
 * @param {{ fichier: string, disparu: boolean, retenues: string[], perdues: string[] }[]} parFichier
 *   muté sur place : les entrées appariées quittent `retenues`.
 */
function apparierLesDeplacements(parFichier) {
  /** @type {Map<string, number>} texte d'entrée → combien de fois il a quitté un porteur disparu. */
  const partantes = new Map();
  for (const f of parFichier) {
    if (!f.disparu) continue;
    for (const { texte } of f.perdues) partantes.set(texte, (partantes.get(texte) ?? 0) + 1);
  }
  if (partantes.size === 0) return;
  for (const f of parFichier) {
    if (f.disparu) continue;
    f.retenues = f.retenues.filter(({ texte }) => {
      const reste = partantes.get(texte) ?? 0;
      if (reste === 0) return true;
      partantes.set(texte, reste - 1);
      return false;
    });
  }
}

function apparierLesSitesDeTests(parFichier, { lirePreImage, lirePostImage, renommages }) {
  if (typeof lirePreImage !== 'function') return;
  const caches = [new Map(), new Map()];
  const lire = (cote, chemin) => {
    const cache = caches[cote];
    if (!cache.has(chemin)) {
      try { cache.set(chemin, [lirePreImage, lirePostImage][cote](chemin)); }
      catch { cache.set(chemin, undefined); }
    }
    return cache.get(chemin);
  };
  const titresLus = new Map();
  const titres = (source, chemin) => {
    if (typeof source !== 'string' || !estSuiteVitest(chemin)) return null;
    const cle = JSON.stringify([chemin, source]);
    if (titresLus.has(cle)) return titresLus.get(cle);
    let trouves = null;
    for (const { sourceFile: sf, diagnostics, checker } of analyserCorpus([{ rel: chemin, text: source }], { inconnu: 'refus' })) {
      if (!sf || diagnostics.length) break;
      const ts = typescript();
      const imports = contexteImports(sf, checker);
      const typesSeuls = importsDeType(ts, sf);
      const apiDeTest = e => {
        if (ts.isIdentifier(e)) {
          if (typesSeuls.has(e.text)) return false;
          const origine = liaisonImportee(e, sf, imports);
          if (origine) return ['vitest', 'node:test'].includes(origine.spec)
            && (['it', 'test'].includes(origine.nom) || (origine.spec === 'node:test' && origine.nom === 'default'));
          return ['it', 'test'].includes(e.text) && !checker.getSymbolAtLocation(e);
        }
        if (!ts.isPropertyAccessExpression(e) || !ts.isIdentifier(e.expression)
          || typesSeuls.has(e.expression.text) || !['it', 'test'].includes(e.name.text)) return false;
        const origine = liaisonImportee(e.expression, sf, imports);
        return !!origine && origine.nom === '*' && ['vitest', 'node:test'].includes(origine.spec);
      };
      trouves = new Set();
      const visiter = node => {
        if (ts.isCallExpression(node)) {
          const titre = node.arguments[0];
          if (titre && ts.isStringLiteral(titre) && apiDeTest(node.expression)) trouves.add(titre.text);
        }
        node.forEachChild(visiter);
      };
      visiter(sf);
    }
    titresLus.set(cle, trouves);
    return trouves;
  };
  const preuve = (a, b) => {
    if (a.fichier === b.fichier || a.titre !== b.titre || a.contenu !== b.contenu
      || a.proprietaire !== b.proprietaire || lire(1, a.fichier) !== null) return false;
    const avant = titres(lire(0, a.fichier), a.fichier);
    const apres = titres(lire(1, b.fichier), b.fichier);
    const preNouveau = lire(0, b.fichier);
    const deja = preNouveau === null ? new Set() : titres(preNouveau, b.fichier);
    return !!avant?.has(a.titre) && !!apres?.has(b.titre) && deja !== null && !deja.has(b.titre);
  };
  for (const receveur of parFichier) {
    receveur.retenues = receveur.retenues.filter(nee => {
      const b = sitesDesEntrees.get(nee);
      if (!b) return true;
      for (const donneur of parFichier) {
        if (donneur.fichier !== receveur.fichier && renommages.get(donneur.fichier) !== receveur.fichier) continue;
        const i = donneur.perdues.findIndex(morte => {
          const a = sitesDesEntrees.get(morte);
          return a && preuve(a, b);
        });
        if (i >= 0) { donneur.perdues.splice(i, 1); return false; }
      }
      return true;
    });
  }
}

/**
 * Le TEXTE qui représente une entrée touchée : la ligne où elle NOMME son fichier quand le diff la
 * porte, sinon la ligne de l'entrée elle-même. Une entrée-objet JSON vit à son accolade ouvrante :
 * la citer telle quelle rendrait un exemple `"{"`, sans information, et apparierait deux déplacements
 * sur une accolade. La ligne nommante est ce qui distingue une entrée d'une autre.
 * @param {{ texte: string, ligne: number }[]} touchees
 * @param {Map<number, number> | null} entrees ligne d'entrée → ligne nommante de l'image
 */
function texteDEntree(touchees, entrees) {
  const parLigne = new Map(touchees.map((t) => [t.ligne, t.texte]));
  return (t) => parLigne.get(entrees?.get(t.ligne)) ?? t.texte;
}

/**
 * Croissance des stocks nominatifs d'un diff unifié (`-U0` ou non : seuls les `+`/`-` comptent), PAR
 * PORTEUR (#2472) : la clé d'une entrée est le fichier qu'elle nomme (`fichierNommePar`), et la
 * croissance d'un porteur est la somme signée de ses clés. Les clés RETIRÉES sont d'abord reportées par
 * `images.renommages` (chemin au parent ↦ chemin au commit, la carte `-M`, FOURNIE par l'appelant) : un
 * renommage pur coûte 0. Un porteur n'est rendu que si cette somme est positive.
 *
 * Une entrée DÉPLACÉE d'un porteur DISPARU vers un autre porteur ne compte nulle part
 * (`apparierLesDeplacements`, qui porte la borne et sa raison).
 *
 * Les entrées se lisent sur le POST-IMAGE (`lirePostImage(chemin)`) et le PRÉ-IMAGE
 * (`lirePreImage(chemin)`) de chaque porteur touché, et le compte est leur écart (`ecartDEntrees`) :
 * réordonner ou réécrire la valeur d'une entrée ne fait rien naître (#2223). Quand un lecteur rend
 * `null`, les lignes du diff jugent : une ligne compte quand `entreesNominatives` de l'image lisible
 * y pose une entrée, sinon `estEntreeNominative` la juge seule. Les deux lecteurs sont fournis par
 * l'appelant : la lib reste PURE.
 * @param {string} diffU0
 * @param {{ lirePostImage: (chemin: string) => string | null,
 *           lirePreImage?: (chemin: string) => string | null,
 *           renommages?: ReadonlyMap<string, string> }} images
 * @returns {{ fichier: string, ajoutees: number, retirees: number, net: number, exemples: string[] }[]}
 *   trié par fichier ; `net` = ajoutées moins retirées par porteur ; `exemples` = jusqu'à 3 entrées ajoutées sous
 *   une clé qui croît, citées par leur texte entier (`entreesDeLImage`), ou par leur ligne NOMMANTE
 *   (`texteDEntree`) au REPLI.
 * @throws {TypeError} si le diff n'est pas une chaîne.
 * @throws {Error} si `images.lirePostImage` n'est pas une fonction : sans image, une entrée que le
 *   repli de ligne ne sait pas lire (entrée-objet JSON, propriété dont la clé ne nomme pas de
 *   fichier) ne se compte pas, et l'appelant reçoit un zéro qui ment. Un lecteur qui rend `null`
 *   est un lecteur : le repli juge alors, et la porte le sait.
 */
export function croissanceDesStocks(diffU0, images) {
  return croissancesDuBilan(bilanDesStocks(diffU0, images));
}

/**
 * Le BILAN SIGNÉ d'un diff, porteur par porteur : `parCle` = clé → croissance nette, NÉGATIVE comprise,
 * pour TOUT porteur touché. `croissanceDesStocks` en est la lecture positive ; deux bilans se
 * SOUSTRAIENT clé par clé (`bilanSoustrait`, `plageStock.mjs`, #1806). Mêmes paramètres et mêmes
 * levées que `croissanceDesStocks`, qui les lui délègue.
 * @param {string} diffU0 @param {Parameters<typeof croissanceDesStocks>[1]} images
 * @returns {{ fichier: string, retenues: { cle: string, texte: string }[], perdues: { cle: string, texte: string }[], parCle: Map<string, number> }[]}
 */
export function bilanDesStocks(diffU0, images) {
  if (typeof diffU0 !== 'string') {
    throw new TypeError(
      `bilanDesStocks(diffU0, images) attend le diff en CHAÎNE, reçu ${typeof diffU0} `
      + '— la signature est POSITIONNELLE : bilanDesStocks(diff, { lirePostImage, lirePreImage })',
    );
  }
  if (typeof images?.lirePostImage !== 'function') {
    throw new Error(
      "bilanDesStocks : aucun lecteur d'image post — un compte sans image ment. Passer "
      + '`{ lirePostImage: (chemin) => string | null }` ; un lecteur qui rend `null` laisse le REPLI '
      + 'de ligne juger.',
    );
  }
  const { lirePostImage, lirePreImage = null, renommages = new Map() } = images;
  /** @type {Map<string, { ajoutees: { texte: string, ligne: number }[],
   *    retirees: { texte: string, ligne: number }[], disparu: boolean, ne: boolean }>} */
  const parFichier = new Map();
  const suivi = (chemin) => {
    if (!parFichier.has(chemin)) parFichier.set(chemin, { ajoutees: [], retirees: [], disparu: false, ne: false });
    return parFichier.get(chemin);
  };
  const porteurOuNull = (brut) => {
    const chemin = brut.trim();
    return chemin !== '/dev/null' && estPorteurDeStock(chemin) ? chemin.replace(/\\/g, '/') : null;
  };
  // Les AJOUTS vivent sous le post-chemin, les RETRAITS sous le PRÉ-chemin : ils coïncident sur une
  // modification, et divergent sur une SUPPRESSION, dont le post-chemin est `/dev/null`. C'est ce
  // qui rend visibles les entrées que perd un porteur supprimé, et fait d'un renommage un
  // DÉPLACEMENT plutôt qu'un porteur neuf de N entrées (#1720).
  let ancien = null;
  let preAbsent = false;
  let nouveau = null;
  let numAncien = 0;
  let numNouveau = 0;
  // `--- `/`+++ ` ne sont des EN-TÊTES que hors d'un hunk : DANS un hunk, une ligne de CONTENU
  // retirée qui commence par `-- ` s'écrit `--- …` et n'est qu'un retrait. Le drapeau de zone la
  // laisse donc à sa branche, et le pré-chemin tient pour TOUS les retraits du fichier — `@@` ne le
  // réarme pas, un stock qui MAIGRIT se lit jusqu'au bout.
  let dansHunk = false;
  for (const brute of diffU0.split('\n')) {
    const ligne = brute.replace(/\r$/, '');
    if (ligne.startsWith('diff --git ')) {
      dansHunk = false;
      continue;
    }
    const entetePre = dansHunk ? null : /^--- (?:a\/)?(.+)$/.exec(ligne);
    if (entetePre) {
      ancien = porteurOuNull(entetePre[1]);
      preAbsent = entetePre[1].trim() === '/dev/null';
      continue;
    }
    const entete = dansHunk ? null : /^\+\+\+ (?:b\/)?(.+)$/.exec(ligne);
    if (entete) {
      nouveau = porteurOuNull(entete[1]);
      if (ancien && entete[1].trim() === '/dev/null') suivi(ancien).disparu = true;
      if (nouveau && preAbsent) suivi(nouveau).ne = true;
      numAncien = 0;
      numNouveau = 0;
      continue;
    }
    const hunk = enteteDeHunk(ligne);
    if (hunk) {
      numAncien = hunk.a;
      numNouveau = hunk.c;
      dansHunk = true;
      continue;
    }
    if (ENTETE_INERTE.test(ligne)) continue;
    const ajout = ligne.startsWith('+');
    const retrait = ligne.startsWith('-');
    if (!ajout && !retrait) {
      // Ligne de CONTEXTE : elle existe des deux côtés et fait avancer les deux numérotations.
      numAncien += 1;
      numNouveau += 1;
      continue;
    }
    const porteur = ajout ? nouveau : ancien;
    const numero = ajout ? numNouveau++ : numAncien++;
    if (!porteur) continue;
    const touchee = { texte: ligne.slice(1).trim(), ligne: numero };
    const compte = suivi(porteur);
    if (ajout) compte.ajoutees.push(touchee);
    else compte.retirees.push(touchee);
  }
  lireEnsemble(lirePostImage, [...parFichier].filter(([, { disparu }]) => !disparu).map(([fichier]) => fichier));
  lireEnsemble(lirePreImage, [...parFichier].filter(([, { ne }]) => !ne).map(([fichier]) => fichier));
  const lus = [...parFichier]
    .map(([fichier, { ajoutees, retirees, disparu, ne }]) => {
      const post = disparu ? [] : entreesDeLImage(lirePostImage, fichier);
      const pre = ne ? [] : entreesDeLImage(lirePreImage, fichier);
      if (post && pre) {
        const { nees, mortes } = ecartDEntrees(pre, post);
        return { fichier, disparu, retenues: nees, perdues: mortes };
      }
      const surPost = lignesDEntrees(post);
      const surPre = lignesDEntrees(pre);
      const estEntree = (entrees) => (t) => (entrees ? entrees.has(t.ligne) : estEntreeNominative(t.texte));
      const identifiee = (texte) => ({ cle: fichierNommePar(texte), texte });
      const { nees, mortes } = ecartDEntrees(
        retirees.filter(estEntree(surPre)).map(texteDEntree(retirees, surPre)).map(identifiee),
        ajoutees.filter(estEntree(surPost)).map(texteDEntree(ajoutees, surPost)).map(identifiee),
      );
      return { fichier, disparu, retenues: nees, perdues: mortes };
    })
    .sort((a, b) => parUnitesDeCode(a.fichier, b.fichier));
  apparierLesDeplacements(lus);
  apparierLesSitesDeTests(lus, { lirePreImage, lirePostImage, renommages });
  return lus.map(({ fichier, retenues, perdues }) => bilanDuPorteur(fichier, retenues, perdues, renommages));
}

/** #2472 */
export const croissanceDesCles = (parCle) => [...parCle.values()].reduce((s, n) => s + n, 0);

/** La lecture POSITIVE d'un bilan : les porteurs qui croissent, trois exemples sous une clé qui croît. */
export function croissancesDuBilan(bilan) {
  return bilan
    .map(({ fichier, retenues, perdues, parCle }) => {
      const croit = (t) => (parCle.get(t.cle) ?? 0) > 0;
      return {
        fichier,
        ajoutees: retenues.length,
        retirees: perdues.length,
        net: croissanceDesCles(parCle),
        exemples: retenues.filter(croit).slice(0, 3).map((t) => t.texte),
      };
    })
    .filter((c) => c.net > 0);
}

/** Longueur minimale d'un motif de cliquet : sous ce seuil, c'est un tampon, pas une raison. */
export const MOTIF_MIN = 20;
