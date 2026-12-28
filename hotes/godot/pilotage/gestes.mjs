// LES GESTES D'UNE RECETTE : ce qu'elle trouve à l'écran publié (boutons, listes, cases, zones de la vue) et ce qu'elle y joue au clic, à la molette et au clavier.
import {
  ATTENTE_ECHUE,
  FENETRE,
  PUBLICATION_MS,
  atelier,
  attendreLeMenu,
  clic,
  ecran,
  geste,
  lieu,
  marquer,
  molette,
  noter,
  nouvelEcran,
  o,
  realKey,
  realKeyDown,
  realKeyUp,
  sansRendu,
  session,
  shot,
  sleep,
  vue,
  waitFor,
} from './seance.mjs'
import assert from 'node:assert/strict'
import { gestesDessines } from '../pont/dessines.ts'

/** Un coup de touche tenue (`tenirJusqua`). */
const TENUE_MS = 800
/** La touche `touche` tenue par coups de `TENUE_MS`, relâchée après chacun, jusqu'à ce que `condition` (une expression
 *  du lieu) soit vraie, `PUBLICATION_MS` de tenue au plus : ce qu'elle mène avance d'image en image, un jeu chargé en
 *  dessine peu pendant un coup, et la caméra qui glisse ne publie l'écran qu'une fois posée (`publication.gd`). Rend si
 *  `condition` l'est. */
export async function tenirJusqua(touche, condition) {
  for (let tenue = 0; tenue < PUBLICATION_MS; tenue += TENUE_MS) {
    await realKeyDown(session, touche)
    await sleep(TENUE_MS)
    await realKeyUp(session, touche)
    try {
      await waitFor(session, condition, { timeoutMs: TENUE_MS })
      return true
    } catch (erreur) {
      if (erreur.code !== ATTENTE_ECHUE) throw erreur
    }
  }
  return false
}
export const actif = (v) => v.projection.combat?.actif
/** Les éléments que la vue montre dans la zone `zone` (`vue.zones`, `CONTRAT.md`). */
export const zone = (v, z) => v.zones[z]
/** Le bouton de la carte d'un héros du groupe (`groupe.heros`), ou en combat de son rang de l'ordre du tour
 *  (`combat.ordre`), qui ouvre sa fiche. */
export const ficheDuHeros = (carte) => carte.elements.find((e) => e.type === 'bouton' && e.id.startsWith('fiche/'))
/** Le combattant `id` dans l'ordre du tour de la vue `v` (`combat.ordre`) : son rang parmi ceux qui restent à jouer ce
 *  round (`ordre/`), sinon à l'ordre du round suivant (`suite/`). */
export const rangDe = (v, id) => element(v, 'combat.ordre', `ordre/${id}`) ?? element(v, 'combat.ordre', `suite/${id}`)
/** Les héros du groupe de la vue `v` qui portent le bouton de leur fiche : leurs cartes, en combat leurs rangs
 *  (`rangDe`), chaque héros en vue (`voisins`) une fois. */
export const herosAFiche = (v) => [
  ...zone(v, 'groupe.heros'),
  ...(v.projection.combat?.voisins.liste ?? []).filter((c) => c.camp === 'heros').map((c) => rangDe(v, c.id)),
].filter((carte) => carte && ficheDuHeros(carte))
/** Le bouton `quoi` amené à l'écran dans une liste qui défile : la molette tournée d'un cran sur le premier bouton
 *  publié que retient `voisin`, un bouton de la même liste, dans le sens `sens`, attendu ailleurs à l'écran publié ou hors de lui, jusqu'à
 *  ce que `quoi` paraisse. */
export async function amenerDansLaListe(quoi, voisin, liste, sens = 1) {
  for (let n = 0; n < CRANS; n++) {
    const { boutons } = await ecran()
    if (trouver(boutons, quoi)) return
    const ancre = boutons.find(voisin)
    assert.ok(ancre, `${liste} se montre ; boutons : ${boutons.map((x) => x.element ?? x.texte).join(' | ')}`)
    await molette(session, { surface: 'canvas', x: ancre.x, y: ancre.y }, sens * CRAN_DE_MOLETTE)
    const [, defile] = await attendreALEcran((e) => {
      const a = trouver(e.boutons, ancre.onglet ? { onglet: ancre.texte } : { element: ancre.element })
      return !a || a.x !== ancre.x || a.y !== ancre.y
    })
    assert.ok(defile, `${JSON.stringify(quoi)} hors de ${liste}, qui ne défile plus sous la molette`)
  }
  throw new Error(`${JSON.stringify(quoi)} hors de ${liste} après ${CRANS} crans`)
}
/** Le bouton `quoi` d'une carte du groupe ou d'un rang de l'ordre du tour amené à l'écran : la liste défile. */
export const amenerAuGroupe = (quoi) => amenerDansLaListe(quoi, (b) => b.element?.startsWith('bouton/fiche/'), 'la rangée du groupe')
/** Le bouton `quoi` d'un service de l'écran du lieu `v` amené à l'écran : la liste des services défile. */
export const amenerAuService = (v, quoi) => {
  const services = new Set(zone(v, 'fenetre.corps').filter((e) => e.id?.startsWith('service/')).flatMap((e) => e.elements).filter((b) => b.type === 'bouton').map((b) => `bouton/${b.id}`))
  return amenerDansLaListe(quoi, (b) => services.has(b.element), 'la liste des services du lieu')
}
/** L'élément d'id `id` de la zone `z`. */
export const element = (v, z, id) => zone(v, z).find((e) => e.id === id)
/** L'offre d'id `id` de la barre, rangée sous la part de l'économie du tour qu'elle prend. */
export const offre = (v, id) => zone(v, 'combat.offres').flatMap((e) => e.valeurs).find((e) => e.id === id)
/** Les gestes que la fenêtre dessine, par leur identité. */
export const ouverts = (v) => gestesDessines(v).map((g) => g.id)
/** Le geste en focus : celui que la fenêtre joue à l'Entrée. */
export const enFocus = (v) => {
  const gestes = gestesDessines(v).filter((g) => g.focus)
  assert.equal(gestes.length, 1, `un geste en focus dans ${JSON.stringify(ouverts(v))}`)
  return gestes[0]
}
/** Le texte de chaque élément du corps de la fenêtre. */
export const corps = (v) => zone(v, 'fenetre.corps').map((e) => e.texte ?? [e.qui, e.libelle, e.resultat, e.verdict].filter(Boolean).join(' ')).join(' / ')
/** L'étape de cascade que la fenêtre tient. */
export const etape = (v) => v.projection.fenetre?.etape?.genre

export async function cliquerPoint(x, y) {
  await marquer()
  await geste(session, { surface: 'canvas', x, y }, { qui: `clic (${Math.round(x)}, ${Math.round(y)})` }, clic())
  await nouvelEcran()
}
/** Le bouton publié dont le texte vaut `quoi`, ou, pour `{ cle }`, `{ element }` ou `{ onglet }`, dont la clé,
 *  l'élément dessiné ou le titre d'onglet vaut celui-ci ; `undefined` hors de l'écran. */
export const trouver = (boutons, quoi) =>
  boutons.find((x) => (typeof quoi === 'string' ? x.texte === quoi : 'element' in quoi ? x.element === quoi.element : 'choix' in quoi ? x.choix?.includes(quoi.choix) : 'onglet' in quoi ? x.onglet && x.texte === quoi.onglet : x.cle === quoi.cle))
/** Le bouton publié qui dessine le bouton `b` de la vue. */
export const bouton = (b) => ({ element: `bouton/${b.id}` })
/** L'écran publié une fois que `lu(ecran)` y trouve ce qu'il cherche, et ce qu'il y trouve ; `PUBLICATION_MS` échues,
 *  le dernier écran lu, sans lui. */
export async function attendreALEcran(lu) {
  const echeance = Date.now() + PUBLICATION_MS
  for (;;) {
    const e = await ecran()
    const trouve = e && lu(e)
    if (trouve || Date.now() >= echeance) return [e, trouve]
    await sleep(50)
  }
}
export async function cliquerBouton(quoi) {
  const [{ boutons }, b] = await attendreALEcran((e) => trouver(e.boutons, quoi))
  if (!b) throw new Error(`bouton ${JSON.stringify(quoi)} absent ; boutons : ${boutons.map((x) => `${x.element ?? x.cle ?? ''} « ${x.texte} »`).join(' | ')}`)
  await cliquerPoint(b.x, b.y)
}
/** La liste déroulante publiée `quoi` une fois que `tient(liste)`, attendue (`attendreALEcran`) ; `etat` dit ce qui
 *  est attendu d'elle. */
export async function attendreLaListe(quoi, tient, etat) {
  const [e, liste] = await attendreALEcran((e) => {
    const l = trouver(e.boutons, quoi)
    return l && tient(l) && l
  })
  assert.ok(liste, `la liste ${JSON.stringify(quoi)} ${etat} ; publiée : ${JSON.stringify(trouver(e?.boutons ?? [], quoi))}`)
  return liste
}
const FLECHE_HAUT = { key: 'ArrowUp', code: 'ArrowUp', windowsVirtualKeyCode: 38 }
const FLECHE_BAS = { key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 }
/** L'article de rang `rang` de la liste déroulante `quoi` désigné au clavier, la liste attendue ouverte : une flèche
 *  vers lui tant qu'elle en désigne un autre (`designe`), l'article désigné attendu à l'écran après chacune. */
export async function designerALaListe(quoi, rang) {
  let liste = await attendreLaListe(quoi, (l) => l.ouverte, 'est ouverte')
  for (let fleches = 0; liste.designe !== rang; fleches++) {
    const { designe } = liste
    assert.ok(fleches < liste.choix.length, `l'article ${rang} de la liste ${JSON.stringify(quoi)} se désigne au clavier ; désigné après ${fleches} flèches : ${designe}`)
    await realKey(session, designe > rang ? FLECHE_HAUT : FLECHE_BAS)
    liste = await attendreLaListe(quoi, (l) => l.ouverte && l.designe !== designe, `désigne un autre article que le ${designe} après la flèche`)
  }
}
/** La valeur `id` des valeurs `valeurs` de la liste déroulante `liste`, publiée `deroulante`, choisie : cliquée,
 *  attendue ouverte, le pointeur sorti d'elle ; son article, celui de son rang parmi les articles de même libellé,
 *  désigné au clavier (`designerALaListe`), puis Entrée ; l'écran attendu ensuite à la condition `fait`. */
export async function choisirLaValeur(deroulante, liste, valeurs, id, fait) {
  const libelle = valeurs.find((b) => b.id === id).libelle
  const homonymesAvant = valeurs.slice(0, valeurs.findIndex((b) => b.id === id)).filter((b) => b.libelle === libelle).length
  const quoi = { element: `liste/${liste}` }
  const rang = deroulante.choix.flatMap((texte, n) => (texte === libelle ? [n] : []))[homonymesAvant] ?? -1
  assert.ok(rang >= 0, `${libelle} (${id}) est offert : ${deroulante.choix.join(', ')}`)
  await geste(session, { surface: 'canvas', x: deroulante.x, y: deroulante.y }, { qui: `liste ${liste}` }, clic())
  await attendreLaListe(quoi, (l) => l.ouverte, 'est ouverte au clic')
  await geste(session, { surface: 'canvas', x: 1000, y: 700 }, { qui: `le pointeur hors de la liste ${liste}` }, ({ x, y }, emettre) => emettre('souris', { type: 'mouseMoved', x, y }))
  await designerALaListe(quoi, rang)
  await marquer()
  await realKey(session, { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
  await waitFor(session, fait)
}
/** Tape `texte` dans la saisie publiée `c`, d'élément `element`, à la place du sien. */
export async function taperDans(c, element, texte) {
  await geste(session, { surface: 'canvas', x: c.x, y: c.y }, { qui: element }, clic())
  await realKey(session, { key: 'End', code: 'End', windowsVirtualKeyCode: 35 })
  for (let n = 0; n < c.texte.length; n++) await realKey(session, { key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 })
  for (const lettre of texte) await realKey(session, { key: lettre, code: `Key${lettre.toUpperCase()}`, windowsVirtualKeyCode: lettre.toUpperCase().charCodeAt(0) })
  await waitFor(session, `globalThis.wfrpEcran?.saisies.find((x) => x.element === '${element}')?.texte === ${JSON.stringify(texte)}`)
}
/** La pastille d'une ouvrante (`projet/scripts/ouvrante.gd`), que l'élément `pastille` de la vue dessine, pressée quand
 *  `quoi` n'est pas à l'écran : sa liste fermée ne publie aucun bouton. Un choix de la barre du combat
 *  (`combat.offres`) hors de l'Action ouvre sa liste au-dessus du meuble, le menu de la partie (`partie.menu`) les
 *  gestes du groupe et de la partie. */
export async function ouvrirLaPastilleDe(pastille, quoi) {
  if (!trouver((await ecran()).boutons, quoi)) await cliquerBouton({ element: `${pastille.type}/${pastille.id}` })
}
/** L'offre `b` de la barre du combat pressée, la liste de sa pastille ouverte d'abord. */
export async function presserLOffre(b) {
  await ouvrirLaPastilleDe(zone(await vue(), 'combat.offres').find((c) => c.valeurs.some((x) => x.id === b.id)), bouton(b))
  await cliquerBouton(bouton(b))
}
/** Le geste d'id `id` du menu de la partie (`groupe.gestes`, `partie.gestes`) pressé, le menu ouvert d'abord. */
export async function presserAuMenu(id) {
  const v = await vue()
  const gestes = [...zone(v, 'groupe.gestes'), ...zone(v, 'partie.gestes')]
  const b = gestes.find((e) => e.id === id)
  assert.ok(b, `le geste ${id} est au menu de la partie : ${gestes.map((e) => e.id).join(', ')}`)
  await ouvrirLaPastilleDe(zone(v, 'partie.menu')[0], bouton(b))
  await cliquerBouton(bouton(b))
}
/** Les points des cases de l'écran `e` une fois la caméra posée (`glisse`), où chacun est celui qu'un clic désigne. */
const casesPosees = (e) => !e.glisse && e.cases
/** L'écran publié une fois la caméra posée, ses cases à l'écran. */
export async function ecranPose() {
  const [e, cases] = await attendreALEcran(casesPosees)
  assert.ok(cases, e?.glisse ? 'la caméra ne glisse plus avant la lecture des points des cases' : 'le plateau publie ses cases')
  return e
}
/** Les mouvements du plateau qui doivent finir avant de capturer l'écran publié. */
const imagePosee = (e) => !e.glisse && !e.fondu && !e.marche
async function attendreLImage(posee) {
  const [e, fige] = await attendreALEcran(posee)
  assert.ok(fige, `image stable attendue avant la capture : ${e ? JSON.stringify({ plateau: !!e.cases, glisse: e.glisse, fondu: e.fondu, marche: e.marche }) : 'aucun écran publié'}`)
  return e
}
/** L'écran du plateau dont on peut lire les pixels aux points publiés de ses cases. */
export const ecranFige = () => attendreLImage((e) => e.cases && imagePosee(e))
/** Si le point `[px, py]` de l'écran est dans le rectangle `[x, y, largeur, hauteur]`. */
export const dans = ([x, y, l, h], [px, py]) => px >= x && px <= x + l && py >= y && py <= y + h
/** Le panneau de l'écran publié `e` (`panneaux`) sous lequel est le point `point`, `undefined` sans lui. */
export const panneauSur = (e, point) => e.panneaux.find((p) => dans(p, point))
/** Si le point `point` de l'écran publié `e` montre le monde : dans son cadre (`cadre`), la fenêtre s'il n'en publie
 *  pas, et sous aucun de ses panneaux (`panneauSur`). */
export const auMonde = (e, point) => dans(e.cadre ?? FENETRE, point) && !panneauSur(e, point)
/** Les crans de pivot (Q) d'un tour complet de la caméra tactique. */
export const CRANS_DE_PIVOT = 4
export const PIVOT = { key: 'q', code: 'KeyQ', windowsVirtualKeyCode: 81 }
/** Le point publié de la case `{ x, y, z }`, la caméra posée, amené au monde (`auMonde`) : la caméra pivotée d'un cran (Q)
 *  tant qu'un panneau couvre ce point ou qu'il sort du cadre, moins d'un tour (`CRANS_DE_PIVOT`), comme le joueur la tourne.
 *  Le pivot n'appelle pas le pont : l'écran qu'il publie (`Monde.cadrage_change`) s'attend neuf (`nouvelEcran`). */
export async function amenerAuMonde({ x, y, z = 0 }) {
  const lire = () => attendreALEcran((e) => casesPosees(e)?.[`${x},${y},${z}`])
  let [e, point] = await lire()
  for (let cran = 1; cran < CRANS_DE_PIVOT && point && !auMonde(e, point); cran++) {
    await marquer()
    await realKey(session, PIVOT)
    await nouvelEcran()
    ;[e, point] = await lire()
  }
  assert.ok(point, e?.glisse ? `la caméra ne glisse plus avant la lecture de la case ${x},${y},${z}` : `la case ${x},${y},${z} est à l'écran ; cases : ${Object.keys(e?.cases ?? {}).join(' ')}`)
  assert.ok(auMonde(e, point), `la case ${x},${y},${z} au point ${point.map(Math.round)} montre le monde : ${panneauSur(e, point) ? `le panneau ${panneauSur(e, point).map(Math.round)} la couvre` : `hors du cadre ${e.cadre.map(Math.round)}`}`)
  return point
}
/** Le clic sur la case `{ x, y, z }` à son point amené au monde (`amenerAuMonde`). */
export async function cliquerCase(c) {
  await cliquerPoint(...await amenerAuMonde(c))
}
/** La case de la cible `id`, en vue du groupe ou non (`vue.casesDesCibles`). */
export function caseDeLaCible(v, id) {
  const [x, y, z] = v.casesDesCibles[id]
  return { x, y, z }
}
export async function prendreLaCapture(nom) {
  const image = sansRendu ? null : await shot(session, nom, o.captures)
  noter(image ? `capture ${image}` : `capture ${nom} sautée : sans rendu`)
}
export async function capturer(nom) {
  if (!sansRendu) await attendreLImage(imagePosee)
  await prendreLaCapture(nom)
}
/** Chaque fenêtre qui tient la main fermée à l'Entrée, un choix sans geste au focus passé par sa dernière valeur, jusqu'à la
 *  fenêtre `jusqua`, ou jusqu'à ce qu'aucune ne la tienne ; la vue d'alors. */
export async function fermerLesFenetres(jusqua) {
  let v = await vue()
  while (v.projection.fenetre && v.projection.fenetre.cle !== jusqua) {
    const choix = zone(v, 'fenetre.gestes').some((b) => b.focus) ? undefined : zone(v, 'fenetre.reglages').find((e) => e.type === 'choix')
    if (choix) {
      await cliquerBouton(bouton(choix.valeurs.at(-1)))
    } else {
      await marquer()
      await realKey(session, { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
      await nouvelEcran()
    }
    v = await vue()
  }
  return v
}
/** Le jeu rechargé (`lieu.recharger`), son menu publié : son pont repart de rien, son stockage reste. */
export async function recharger() {
  await lieu.recharger(session)
  await attendreLeMenu()
}
/** Le jeu redessiné en haute définition (`lieu.enHauteDefinition`), son menu publié. */
export async function enHauteDefinition() {
  await lieu.enHauteDefinition(session)
  await attendreLeMenu()
}
export async function finirLeTour() {
  await cliquerBouton({ element: 'bouton/fin-de-tour' })
  const v = await vue()
  if (v.projection.combat.finDeTourArmee) await cliquerBouton({ element: 'bouton/fin-de-tour' })
}
const ESPACE = { key: ' ', code: 'Space', windowsVirtualKeyCode: 32 }
export const DIGIT1 = { key: '1', code: 'Digit1', windowsVirtualKeyCode: 49 }
/** La fin du tour jouée à sa touche, Espace (`fin_de_tour`, `projet/project.godot`), comme `finirLeTour` la clique. */
export async function finirLeTourAEspace() {
  assert.equal(offre(await vue(), 'fin-de-tour')?.touche, 'fin_de_tour', 'la fin du tour porte sa touche')
  for (let fois = 0; fois < 2; fois++) {
    await marquer()
    await realKey(session, ESPACE)
    await nouvelEcran()
    if (!(await vue()).projection.combat.finDeTourArmee) return
  }
}
export const CRANS = 150

/** Le `deltaY` d'un cran de molette de Chrome sous Windows. Le panneau en défile moins que la hauteur de sa fenêtre :
 *  aucun bouton ne passe entre deux écrans publiés (#3111). */
export const CRAN_DE_MOLETTE = 100
/** Un cran de molette au point `ou`, vers le bas (`sens` 1) ou le haut (-1) : `true` si le défilement publié de l'atelier
 *  (`atelier.defilement`) change en `FIN_DE_COURSE_MS`, `false` sinon, au bout de course. Une publication sans défilement
 *  (chaque image d'un clip lu) ne compte pas. */
const FIN_DE_COURSE_MS = 3000
export async function cran(sens, ou) {
  const avant = (await atelier()).defilement
  assert.equal(typeof avant, 'number', `l'atelier publie son défilement ; reçu ${JSON.stringify(avant)}`)
  await molette(session, { surface: 'canvas', x: ou.x, y: ou.y }, sens * CRAN_DE_MOLETTE)
  return waitFor(session, `(() => { const d = globalThis.wfrpEcran?.atelier?.defilement; return typeof d === 'number' && d !== ${avant} })()`, { timeoutMs: FIN_DE_COURSE_MS }).then(
    () => true,
    (e) => {
      if (e.code === ATTENTE_ECHUE) return false
      throw e
    },
  )
}

export const proche = (a, b, tolerance, quoi) => assert.ok(Math.abs(a - b) <= tolerance, `${quoi} : ${a} contre ${b} (tolérance ${tolerance})`)
