// LES ÉTAPES DE L'ÉDITEUR SUR LA CARTE DU MONDE. #3606, #5630
import { boutonDeLEditeur, choisirALaListe, choisirAuChamp, cliquerAuPanneau, ecrirePlanche, editeur, inspecte, montre, saisieDu, taper } from './panneau.mjs'
import {
  ATTENTE_ECHUE,
  FENETRE,
  MANUSCRITS,
  PUBLICATION_MS,
  depot,
  geste,
  lieu,
  lire,
  marquer,
  noter,
  nouvelEcran,
  session,
  waitFor,
} from '../../pilotage/seance.mjs'
import assert from 'node:assert/strict'
import { capturer, cliquerBouton, cliquerPoint, recharger } from '../../pilotage/gestes.mjs'
import { join } from 'node:path'
import { dossierDesProjetsLivres } from '../../../../scripts/guards/lib/projetsLivres.mjs'
import { readFileSync } from 'node:fs'

/** Le plan de la zone `editeur.carte` de l'éditeur publié `ed`. */
const planDeLaCarte = (ed) => ed.zones['editeur.carte'][0]
/** Le point du plan choisi (`alerte`) de l'éditeur publié `ed`. */
const pointChoisi = (ed) => planDeLaCarte(ed).points.find((pt) => pt.ton === 'alerte')
/** Le point de l'écran du point (`u`, `v`) du cadre du plan, au cadre publié de l'éditeur `ed` (`editeur.plan`). */
const auPlan = (ed, [u, v]) => [ed.plan.x + u * ed.plan.largeur, ed.plan.y + v * ed.plan.hauteur]
/** L'expression de la page vraie quand le point `id` du plan publié est au point (`u`, `v`) du cadre, au centième près. */
const pointEn = (id, [u, v]) => `(globalThis.wfrpEcran?.editeur?.zones['editeur.carte'][0]?.points ?? []).some((pt) => pt.id === ${JSON.stringify(id)} && Math.abs(pt.x - ${u}) < 0.01 && Math.abs(pt.y - ${v}) < 0.01)`
/** Le point du cadre du plan de `ed`, parmi une grille du cadre, le plus loin à l'écran de chaque point et de chaque
 *  tronçon du tracé de chaque trait du plan (`TraitDuPlan.trace`). */
const auLarge = (ed) => {
  const plan = planDeLaCarte(ed)
  const places = Object.fromEntries(plan.points.map((pt) => [pt.id, auPlan(ed, [pt.x, pt.y])]))
  const auTrait = ([ax, ay], [bx, by], [cx, cy]) => {
    const l2 = (bx - ax) ** 2 + (by - ay) ** 2
    const t = l2 ? Math.max(0, Math.min(1, ((cx - ax) * (bx - ax) + (cy - ay) * (by - ay)) / l2)) : 0
    return Math.hypot(ax + t * (bx - ax) - cx, ay + t * (by - ay) - cy)
  }
  const ecart = (c) => Math.min(...Object.values(places).map(([x, y]) => Math.hypot(x - c[0], y - c[1])), ...plan.traits.flatMap((tr) => tr.trace.slice(1).map((q, i) => auTrait(auPlan(ed, [tr.trace[i].x, tr.trace[i].y]), auPlan(ed, [q.x, q.y]), c))))
  const grille = Array.from({ length: 17 * 17 }, (_, i) => [0.1 + 0.05 * (i % 17), 0.1 + 0.05 * Math.floor(i / 17)])
  return grille.reduce((loin, c) => (ecart(auPlan(ed, c)) > ecart(auPlan(ed, loin)) ? c : loin))
}
/** Le cadre `plan` publié de l'éditeur, en texte : `largeur × hauteur à (x, y)`. */
const cadreEnTexte = (plan) => (plan ? `${plan.largeur} × ${plan.hauteur} à (${plan.x}, ${plan.y})` : 'aucun')
/** Le pointeur tenu sur le plan de `ed` du point `de` du cadre au point `a`, par deux points entre eux, puis relâché ;
 *  le cadre du plan publié, celui de la visée, avant l'appui, après l'appui et après le relâché, reste le même. */
async function glisserSurLePlan(ed, de, a, qui) {
  const [x0, y0] = auPlan(ed, de)
  const [x1, y1] = auPlan(ed, a)
  const cadres = [['visé', ed.plan], ['avant l’appui', (await editeur()).plan]]
  await geste(session, { surface: 'canvas', x: x0, y: y0 }, { qui }, async ({ x, y }, emettre) => {
    await emettre('souris', { type: 'mouseMoved', x, y })
    await marquer()
    await emettre('souris', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 })
    await nouvelEcran(PUBLICATION_MS)
    cadres.push(['après l’appui', (await editeur()).plan])
    for (const t of [1 / 3, 2 / 3, 1]) {
      await emettre('souris', { type: 'mouseMoved', x: x0 + t * (x1 - x0), y: y0 + t * (y1 - y0), button: 'left', buttons: 1 })
    }
    await marquer()
    await emettre('souris', { type: 'mouseReleased', x: x1, y: y1, button: 'left', clickCount: 1 })
  })
  await nouvelEcran(PUBLICATION_MS)
  cadres.push(['après le relâché', (await editeur()).plan])
  const textes = cadres.map(([quand, plan]) => `${quand} ${cadreEnTexte(plan)}`)
  const [vise, ...pendant] = cadres.map(([, plan]) => cadreEnTexte(plan))
  assert.ok(pendant.every((c) => c === pendant[0]), `${qui} : le cadre du plan à l’écran ne bouge pas pendant le geste — ${textes.join(' ; ')}`)
  assert.equal(vise, pendant[0], `${qui} : la visée lit le cadre du plan à l’écran à l’appui — ${textes.join(' ; ')}`)
}
/** Le plan de la carte sans ses tons : ses lieux, chacun à sa place et nommé, et ses routes. */
const formeDuPlan = (ed) => JSON.stringify([planDeLaCarte(ed).id, planDeLaCarte(ed).points.map((pt) => [pt.id, pt.nom, pt.x, pt.y]), planDeLaCarte(ed).traits.map((tr) => [tr.id, tr.de, tr.vers])])
/** Le retrait d'un axe actif offert à l'inspecteur de l'éditeur publié `ed`, s'il y en a un. */
const axeARetirer = (ed) => ed.zones['editeur.inspecteur'].find((el) => el.type === 'bouton' && /^valeur\/activeAxes\/.+\/retirer$/.test(el.id))
/** Le menu Fichier ouvre la carte du monde : son plan publié, son cadre à l'écran. */
async function ouvrirLaCarte() {
  await cliquerAuPanneau({ element: 'bouton/document/carte' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.carte'][0]?.id === 'carte/plan' && !!wfrpEcran.editeur.plan`)
  return editeur()
}
/** Le menu Fichier rend la scène éditée, la carte refermée. */
async function revenirALaScene() {
  await cliquerAuPanneau({ element: 'bouton/document/scene' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.carte'].length === 0 && wfrpEcran.editeur.plan === null`)
}
/** La carte du monde (#3606 M5) : ouverte au menu Fichier, un lieu posé au pointeur, un second par « Ajouter un lieu »,
 *  le premier glissé puis ramené d'une annulation, les deux reliés au pointeur, la route choisie et orientée, un champ
 *  du lieu et un de la route écrits, un billet posé au clic sur la route, un point d'intérêt épinglé au plan du lieu puis retiré, un axe actif coché ;
 *  « Annuler » jusqu'au plan d'avant, puis la scène rendue. */
export async function etapeDeLaCarte() {
  const titre = (await editeur()).zones['editeur.titre'][0].texte
  let ed = await ouvrirLaCarte()
  const avant = formeDuPlan(ed)
  const { points, traits } = planDeLaCarte(ed)
  noter(`menu Fichier, « ${boutonDeLEditeur(ed, 'document/carte').libelle} » : ${planDeLaCarte(ed).id}, ${points.length} lieux, ${traits.length} routes, cadre ${Math.round(ed.plan.largeur)} × ${Math.round(ed.plan.hauteur)} px à (${Math.round(ed.plan.x)}, ${Math.round(ed.plan.y)})`)
  await cliquerAuPanneau({ element: 'bouton/outil/lieu' })
  const ici = auLarge(ed)
  await cliquerPoint(...auPlan(ed, ici))
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.carte'][0]?.points.length === ${points.length + 1}`)
  ed = await editeur()
  const premier = pointChoisi(ed)
  assert.ok(premier && !points.some((pt) => pt.id === premier.id) && Math.abs(premier.x - ici[0]) < 0.01 && Math.abs(premier.y - ici[1]) < 0.01, `l’outil Lieu pose un lieu, choisi, au point cliqué (${ici}) : ${JSON.stringify(premier)}`)
  await cliquerAuPanneau({ element: 'bouton/logique/lieu/ajouter' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.carte'][0]?.points.length === ${points.length + 2}`)
  ed = await editeur()
  const second = pointChoisi(ed)
  assert.ok(second && second.id !== premier.id, `« Ajouter un lieu » pose un second lieu, choisi : ${JSON.stringify(second)}`)
  noter(`outil Lieu, un clic au point (${ici.map((c) => c.toFixed(2))}) du plan : ${premier.nom} ; « Ajouter un lieu » : ${second.nom} à (${second.x.toFixed(2)}, ${second.y.toFixed(2)})`)
  await cliquerAuPanneau({ element: 'bouton/outil/select' })
  const vers = auLarge(ed)
  await glisserSurLePlan(ed, [premier.x, premier.y], vers, `le lieu ${premier.id} glissé`)
  await waitFor(session, pointEn(premier.id, vers))
  await cliquerAuPanneau({ element: 'bouton/annuler' })
  await waitFor(session, pointEn(premier.id, [premier.x, premier.y]))
  noter(`outil Sélection, ${premier.nom} glissé de (${premier.x.toFixed(2)}, ${premier.y.toFixed(2)}) à (${vers.map((c) => c.toFixed(2))}) ; « Annuler » une fois : rendu à sa place`)
  await cliquerAuPanneau({ element: 'bouton/outil/chemin' })
  ed = await editeur()
  await glisserSurLePlan(ed, [premier.x, premier.y], [second.x, second.y], 'la route tirée')
  const paire = [premier.id, second.id].sort().join()
  await waitFor(session, `(globalThis.wfrpEcran?.editeur?.zones['editeur.carte'][0]?.traits ?? []).some((tr) => tr.id !== 'brouillon/route' && [tr.de, tr.vers].sort().join() === ${JSON.stringify(paire)})`).catch((e) => {
    if (e.code !== ATTENTE_ECHUE) throw e
  })
  ed = await editeur()
  const route = planDeLaCarte(ed).traits.find((tr) => tr.id !== 'brouillon/route' && [tr.de, tr.vers].sort().join() === paire)
  assert.ok(route, `outil Chemin, la route tirée relie les deux lieux : ${JSON.stringify(planDeLaCarte(ed).traits)}`)
  await cliquerAuPanneau({ element: 'bouton/outil/select' })
  await cliquerPoint(...auPlan(ed, [(premier.x + second.x) / 2, (premier.y + second.y) / 2]))
  await waitFor(session, `${montre('route/sens')} && globalThis.wfrpEcran.editeur.zones['editeur.carte'][0].traits.find((tr) => tr.id === '${route.id}')?.ton === 'reussite'`)
  await capturer('3606-m5-3-selection-route')
  await cliquerAuPanneau({ element: `bouton/route/sens/${second.id}` })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((el) => el.id === 'route/sens')?.valeurs.find((b) => b.presse)?.id === 'route/sens/${second.id}'`)
  await cliquerAuPanneau({ element: 'bouton/valeur/refus/ajouter' })
  await waitFor(session, montre('valeur/refus/texte'))
  const refus = await saisieDu('/valeur/refus/texte/')
  assert.ok(refus, 'le texte du refus de la route, à son formulaire')
  await taper(refus.element, 'Pont rompu')
  await cliquerAuPanneau({ element: 'formulaire/valeur/refus/texte' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((el) => el.id === 'valeur/refus/texte')?.champs.some((c) => c.valeur === 'Pont rompu')`)
  ed = await editeur()
  noter(`outil Chemin, ${premier.nom} tiré jusqu’à ${second.nom} : la route ${route.id} ; outil Sélection, un clic sur elle, « ${inspecte(ed, 'route/sens').valeurs.find((b) => b.presse).libelle} », son refus écrit au formulaire : « Pont rompu »`)
  const choisirAuChoix = async (id, voulue, attendu) => {
    const c = inspecte(await editeur(), id)
    const valeur = c.valeurs.find(voulue)
    assert.ok(valeur, `${id} offre la valeur voulue : ${c.valeurs.map((b) => b.libelle).join(', ')}`)
    if (c.type === 'liste') await choisirALaListe(id, valeur.id, 'editeur.inspecteur', attendu)
    else await cliquerAuPanneau({ element: `bouton/${valeur.id}` })
    await waitFor(session, attendu)
    return valeur
  }
  await choisirAuChoix('valeur/modes/ajouter', (b) => b.libelle === 'Diligence', montre('valeur/billets/ajouter'))
  await cliquerAuPanneau({ element: 'bouton/valeur/billets/ajouter' })
  await waitFor(session, montre('valeur/billets/diligence/ajouter'))
  await cliquerAuPanneau({ element: 'bouton/valeur/billets/diligence/ajouter' })
  await waitFor(session, montre('valeur/billets/diligence/price/interieur'))
  const depart = await choisirAuChoix('valeur/billets/diligence/depuis/ajouter', (b) => b.libelle === second.nom, `(globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'] ?? []).find((el) => el.id === 'valeur/billets/diligence/depuis/id')?.valeurs.find((b) => b.presse)?.libelle === ${JSON.stringify(second.nom)}`)
  ed = await editeur()
  noter(`la route ${route.id} : « Diligence » ajoutée à ses modes, son billet posé au clic, ses prix par classe offerts (${ed.zones['editeur.inspecteur'].filter((el) => /^valeur\/billets\/diligence\/price\/[^/]+$/.test(el.id)).map((el) => el.id.split('/').pop()).join(', ')}), son départ, le seul de sa route à sens unique, « ${depart.libelle} »`)
  await capturer('3606-l6-billet')
  await cliquerPoint(...auPlan(ed, [premier.x, premier.y]))
  await waitFor(session, montre('lieu/plan'))
  await taper('saisieTexte/valeur/label/valeur', 'Bourg')
  await cliquerAuPanneau({ element: 'formulaire/valeur/label' })
  await waitFor(session, `(globalThis.wfrpEcran?.editeur?.zones['editeur.carte'][0]?.points ?? []).some((pt) => pt.id === '${premier.id}' && pt.nom === 'Bourg')`)
  noter(`un clic sur ${premier.nom}, son libellé écrit au formulaire : « Bourg », au plan`)
  await capturer('3606-m5-3-selection')
  await cliquerAuPanneau({ element: 'bouton/lieu/plan' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.carte'][0]?.id === 'lieu/plan'`)
  ed = await editeur()
  const poiAvant = planDeLaCarte(ed).points.length
  await cliquerAuPanneau({ element: 'bouton/outil/epingler' })
  const epingle = auLarge(ed)
  await cliquerPoint(...auPlan(ed, epingle))
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.carte'][0]?.points.length === ${poiAvant + 1}`)
  ed = await editeur()
  const poi = pointChoisi(ed)
  assert.ok(poi && Math.abs(poi.x - epingle[0]) < 0.01 && Math.abs(poi.y - epingle[1]) < 0.01, `l’outil Épingler pose un point d’intérêt, choisi, au point cliqué (${epingle}) : ${JSON.stringify(poi)}`)
  await cliquerAuPanneau({ element: 'bouton/lieu/poi/retirer' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.carte'][0]?.points.length === ${poiAvant}`)
  noter(`« Plan du lieu » : ${poiAvant} point(s) d’intérêt ; outil Épingler, un clic au point (${epingle.map((c) => c.toFixed(2))}) : ${poi.nom} ; « Retirer le point d’intérêt » : ${poiAvant} point(s)`)
  await cliquerAuPanneau({ element: 'bouton/annuler' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.carte'][0]?.points.length === ${poiAvant + 1}`)
  ed = await editeur()
  const libelleInspecte = inspecte(ed, 'valeur/label')?.champs.find((c) => c.valeur === 'Bourg')?.valeur
  assert.ok(planDeLaCarte(ed).id === 'lieu/plan' && boutonDeLEditeur(ed, 'lieu/plan')?.presse === true && libelleInspecte === 'Bourg', `« Annuler » au plan du lieu le garde ouvert, son lieu à l’inspecteur : plan ${planDeLaCarte(ed).id}, « ${boutonDeLEditeur(ed, 'lieu/plan')?.libelle} » pressé : ${boutonDeLEditeur(ed, 'lieu/plan')?.presse}, libellé inspecté : ${libelleInspecte}`)
  noter(`« Annuler » au plan du lieu : le plan ${planDeLaCarte(ed).id}, ${planDeLaCarte(ed).points.length} point(s), l’inspecteur du lieu « ${libelleInspecte} », « ${boutonDeLEditeur(ed, 'lieu/plan').libelle} » pressé`)
  await capturer('3606-m5-2-annuler-au-plan-du-lieu')
  await cliquerAuPanneau({ element: 'bouton/lieu/plan' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.carte'][0]?.id === 'carte/plan'`)
  ed = await editeur()
  await cliquerPoint(...auPlan(ed, auLarge(ed)))
  await waitFor(session, montre('valeur/activeAxes/ajouter'))
  ed = await editeur()
  const axes = inspecte(ed, 'valeur/activeAxes/ajouter')
  const [axe] = axes.valeurs.filter((b) => b.refus === null)
  if (axes.type === 'liste') await choisirALaListe(axes.id, axe.id, 'editeur.inspecteur', `(globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'] ?? []).some((el) => /^valeur\\/activeAxes\\/.+\\/retirer$/.test(el.id))`)
  else await cliquerAuPanneau({ element: `bouton/${axe.id}` })
  await waitFor(session, `(globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'] ?? []).some((el) => /^valeur\\/activeAxes\\/.+\\/retirer$/.test(el.id))`)
  noter(`un clic au large sur la carte, sans sélection : « ${axes.libelle} » « ${axe.libelle} » coché`)
  let annulations = 0
  for (ed = await editeur(); formeDuPlan(ed) !== avant || axeARetirer(ed); ed = await editeur()) {
    assert.ok(annulations < 20, `« Annuler » rend la carte d’avant en moins de 20 fois : ${formeDuPlan(ed)}`)
    await cliquerAuPanneau({ element: 'bouton/annuler' })
    annulations++
  }
  noter(`« Annuler » ${annulations} fois : la carte rendue, ${planDeLaCarte(ed).points.length} lieux, ${planDeLaCarte(ed).traits.length} routes, sans axe actif`)
  await capturer('3606-m5-1-carte')
  await revenirALaScene()
  assert.equal((await editeur()).zones['editeur.titre'][0].texte, titre, 'le menu Fichier rend la scène éditée')
  noter(`menu Fichier, « ${boutonDeLEditeur(await editeur(), 'document/scene').libelle} » : ${titre}`)
}
/** Une rencontre que lance l'embuscade d'une route (#3606 M4c) : ajoutée à la scène éditée, visée par l'embuscade de
 *  la première route de la carte, renommée à la zone Logique ; « Supprimer » refusé, la route dite ; « Annuler »
 *  jusqu'à la scène sans rencontre. */
export async function etapeDeLEmbuscade() {
  await cliquerAuPanneau({ element: 'bouton/logique/rencontre/ajouter' })
  await waitFor(session, montre('rencontre/membres'))
  let ed = await editeur()
  const visee = inspecte(ed, 'nommer').champs[0].valeur
  const sceneVisee = ed.zones['editeur.scenes'].find((el) => el.id === 'scenes').valeurs.find((b) => b.presse).id.slice('scenes/'.length)
  ed = await ouvrirLaCarte()
  const routeVisee = ed.zones['editeur.logique'].find((el) => el.id === 'logique/route/liste').valeurs[0]
  await choisirALaListe('logique/route/liste', routeVisee.id, 'editeur.logique', montre('route/sens'))
  await cliquerAuPanneau({ element: 'bouton/valeur/ambush/ajouter' })
  await waitFor(session, `(globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'] ?? []).some((el) => el.id.startsWith('valeur/ambush/'))`)
  const routeId = routeVisee.id.slice('logique/route/'.length)
  /** L'expression de la page vraie quand la valeur pressée du champ `id` de l'inspecteur joue `valeur`. */
  const presseeA = (id, valeur) => `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((el) => el.id === '${id}')?.valeurs.find((b) => b.presse)?.jeu.args[2] === ${JSON.stringify(valeur)}`
  await choisirAuChamp('valeur/ambush/scene/id', (v) => v === sceneVisee, presseeA('valeur/ambush/scene/id', sceneVisee))
  await choisirAuChamp('valeur/ambush/encounter', (v) => v === visee, presseeA('valeur/ambush/encounter', visee))
  noter(`« Ajouter une rencontre » : « ${visee} » ; menu Fichier, « Carte du monde », la route ${routeId} choisie à la zone Logique, « Ajouter : embuscade » : sa scène ${sceneVisee}, sa rencontre « ${visee} »`)
  await revenirALaScene()
  /** L'expression de la page vraie quand la zone Logique liste la rencontre `id`. */
  const rencontreALaListe = (id) => `(globalThis.wfrpEcran?.editeur?.zones['editeur.logique'].find((el) => el.id === 'logique/rencontre/liste')?.valeurs ?? []).some((b) => b.id === 'logique/rencontre/${id}')`
  await choisirALaListe('logique/rencontre/liste', `logique/rencontre/${visee}`, 'editeur.logique', montre('rencontre/membres'))
  await taper('saisieTexte/nommer/nom', 'embuscade')
  await cliquerAuPanneau({ element: 'formulaire/nommer' })
  await waitFor(session, `${rencontreALaListe('embuscade')} && !${rencontreALaListe(visee)}`)
  ed = await editeur()
  const refus = boutonDeLEditeur(ed, 'rencontre/supprimer')?.refus
  assert.ok(refus?.includes(routeId), `« Supprimer » refusé tant que l’embuscade de ${routeId} lance la rencontre, la route dite : ${refus}`)
  noter(`menu Fichier, « Scène », « ${visee} » choisie à la zone Logique, renommée « embuscade » : ${ed.zones['editeur.logique'].find((el) => el.id === 'logique/rencontre').texte} ; « Supprimer » refusé : ${refus}`)
  let annulations = 0
  while (String(await lire(`${rencontreALaListe('embuscade')} || ${rencontreALaListe(visee)}`)) === 'true') {
    assert.ok(annulations < 10, '« Annuler » retire la rencontre en moins de 10 fois')
    await cliquerAuPanneau({ element: 'bouton/annuler' })
    annulations++
  }
  if (boutonDeLEditeur(await editeur(), 'document/carte')?.presse) await revenirALaScene()
  ed = await editeur()
  noter(`« Annuler » ${annulations} fois : ${ed.zones['editeur.logique'].find((el) => el.id === 'logique/rencontre').texte}, ${ed.zones['editeur.titre'][0].texte} éditée`)
}
/** Le décor de la carte du monde (#5630), sur la carte du paquet de test, servie sans décor : une forêt, une chaîne et un
 *  lac tracés à l'outil Étendue, sommet par sommet au clic, fermés d'un clic sur leur premier sommet, l'esquisse au plan
 *  pendant le tracé ; une rivière à l'outil Tracé, finie d'un second clic sur son dernier point ; le lac sélectionné d'un
 *  clic, cerné ; « Enregistrer », le jeu rechargé, l'éditeur rouvert sur le dépôt : la carte porte le décor posé, son
 *  plan le même. */
export async function etapeDuDecor() {
  await recharger()
  await cliquerBouton('Éditeur')
  await waitFor(session, '!!globalThis.wfrpEcran?.editeur && !!wfrpEcran.cases', { timeoutMs: 120000 })
  const fichier = join(dossierDesProjetsLivres(depot), MANUSCRITS[0])
  const carteLue = () => JSON.parse(readFileSync(fichier, 'utf8')).worldMap
  const planPublie = async () => planDeLaCarte(await editeur())
  let ed = await ouvrirLaCarte()
  assert.equal(carteLue().decor, undefined, 'la carte du dépôt est servie sans décor')
  assert.deepEqual([planDeLaCarte(ed).decor.fragments.length, planDeLaCarte(ed).decor.poses], [1, []], 'son plan, sans décor : son sol seul')
  /** Les sommets `sommets` (`u`, `v` du cadre du plan) cliqués à l'outil `outil`, au motif `motif` choisi à sa liste,
   *  puis le clic qui clôt : sur le premier sommet d'une étendue, sur le dernier point d'un tracé ; `avantDeClore`
   *  joué l'esquisse entière au plan. */
  const tracer = async (outil, motif, sommets, avantDeClore = async () => {}) => {
    await cliquerAuPanneau({ element: `bouton/outil/${outil}` })
    await waitFor(session, `(globalThis.wfrpEcran?.editeur?.zones['editeur.options'] ?? []).some((el) => el.id === 'motifs')`)
    const valeurs = (await editeur()).zones['editeur.options'].find((el) => el.id === 'motifs').valeurs
    if (!valeurs.find((b) => b.id === `motif/${motif}`).presse) await choisirALaListe('motifs', `motif/${motif}`)
    const elements = (d) => d.fragments.length + d.poses.length
    const avant = elements((await planPublie()).decor)
    for (const [n, s] of sommets.entries()) {
      await cliquerPoint(...auPlan(ed, s))
      await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.carte'][0]?.esquisse?.points.length === ${n + 1}`)
    }
    const esquisse = (await planPublie()).esquisse
    assert.deepEqual([esquisse.outil, esquisse.motif, esquisse.points.length], [outil, motif, sommets.length], `l’esquisse de ${motif} au plan`)
    await avantDeClore()
    await cliquerPoint(...auPlan(ed, outil === 'etendue' ? sommets[0] : sommets.at(-1)))
    await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.carte'][0]?.esquisse === null && ((d) => d.fragments.length + d.poses.length)(wfrpEcran.editeur.zones['editeur.carte'][0].decor) > ${avant}`)
    noter(`outil ${outil}, « ${valeurs.find((b) => b.id === `motif/${motif}`).libelle} » : ${sommets.length} clics, puis un sur ${outil === 'etendue' ? 'le premier sommet' : 'le dernier point'} ; au plan, ${(await planPublie()).decor.fragments.length} fragments et ${(await planPublie()).decor.poses.length} poses du décor`)
  }
  const foret = [[0.08, 0.66], [0.3, 0.62], [0.33, 0.9], [0.1, 0.93]]
  const chaine = [[0.06, 0.08], [0.36, 0.06], [0.3, 0.24], [0.1, 0.3]]
  const lac = [[0.6, 0.66], [0.86, 0.69], [0.82, 0.9], [0.62, 0.88]]
  const riviere = [[0.96, 0.08], [0.88, 0.3], [0.94, 0.5], [0.86, 0.62]]
  await tracer('etendue', 'vegetation/sapin', foret)
  await tracer('etendue', 'relief/montagne', chaine)
  await tracer('etendue', 'eau/lac', lac, () => capturer('5630-decor-1-esquisse'))
  await tracer('trace', 'eau/riviere', riviere)
  await cliquerAuPanneau({ element: 'bouton/outil/select' })
  await cliquerPoint(...auPlan(ed, [0.73, 0.78]))
  await waitFor(session, `typeof globalThis.wfrpEcran?.editeur?.zones['editeur.carte'][0]?.surligne === 'string'`)
  noter(`outil Sélection, un clic dans le lac : cerné au plan (${(await planPublie()).surligne.slice(0, 40)}…)`)
  await capturer('5630-decor-2-surligne')
  const pose = (await planPublie()).decor
  await cliquerAuPanneau({ element: 'bouton/enregistrer' })
  await waitFor(session, `Object.values(globalThis.wfrpEcran?.editeur?.zones ?? {}).flat().some((el) => el.id === 'enregistrer' && el.refus === 'Rien à enregistrer')`)
  const { decor } = carteLue()
  const proche = (points, cliques) => points.length === cliques.length && points.every((p, i) => Math.abs(p.x - 100 * cliques[i][0]) < 1 && Math.abs(p.y - 100 * cliques[i][1]) < 1)
  assert.deepEqual(decor.zones.map((z) => z.motif), ['vegetation/sapin', 'relief/montagne', 'eau/lac'], 'trois zones enregistrées, à leur motif')
  assert.ok([foret, chaine, lac].every((s, i) => proche(decor.zones[i].contour, s)), `chaque contour enregistré aux sommets cliqués : ${JSON.stringify(decor.zones.map((z) => z.contour))}`)
  assert.deepEqual([decor.traces.map((t) => t.motif), proche(decor.traces[0].points, riviere), decor.poses], [['eau/riviere'], true, []], `la rivière enregistrée à ses points : ${JSON.stringify(decor.traces)}`)
  noter(`« Enregistrer » : ${MANUSCRITS[0]} porte ${decor.zones.length} zones (${decor.zones.map((z) => z.motif).join(', ')}) et ${decor.traces.length} tracé (${decor.traces[0].motif})`)
  await recharger()
  await cliquerBouton('Éditeur')
  await waitFor(session, '!!globalThis.wfrpEcran?.editeur && !!wfrpEcran.cases', { timeoutMs: 120000 })
  ed = await ouvrirLaCarte()
  assert.deepEqual(planDeLaCarte(ed).decor, pose, 'rouverte, la carte montre le décor posé')
  noter(`le jeu rechargé, l’éditeur rouvert, « Carte du monde » : ${planDeLaCarte(ed).decor.fragments.length} fragments et ${planDeLaCarte(ed).decor.poses.length} poses, le décor identique`)
  await capturer('5630-decor-3-rouverte')
}
/** Le calque de référence de la carte du monde (#5630 point 8), sur la carte décorée rouverte : « Charger une
 *  planche… » remplie d'une planche quadrillée, posée sur le plan (`calque.sur` `carte`) ; à trois tailles de la
 *  fenêtre, le cadre du plan garde le rapport de la carte et un carré de la planche, mesuré sur ce cadre publié, y reste carré ; « Caler par
 *  deux points », un point de l'image cliqué sur lui-même puis un second, dix centièmes plus loin, vingt centièmes plus
 *  loin : la planche s'étire du double, la part de la largeur qu'elle couvre doublée ; « Dessous », « Visible »
 *  décochée, « Retirer le calque » : plus de calque. */
export async function etapeDuCalqueDeLaCarte() {
  const planche = join(depot, 'planche-de-la-carte.png')
  ecrirePlanche(planche)
  await lieu.choisirLeFichier(session, planche, () => cliquerAuPanneau({ element: 'bouton/calque/charger' }))
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.calque_pose === true && wfrpEcran.editeur.calque?.sur === 'carte' && wfrpEcran.editeur.zones['editeur.calque'].some((l) => l.id === 'calque/echelle')`, { timeoutMs: 30000 })
  let ed = await editeur()
  const ligneDuCalque = (id) => ed.zones['editeur.calque'].find((l) => l.id === id)?.texte
  const couvre = () => Number(/([\d.,]+)\s*%/.exec(ligneDuCalque('calque/echelle'))[1].replace(',', '.'))
  /** La largeur sur la hauteur, à l'écran, de la planche carrée posée sur le cadre publié du plan. */
  const carreALEcran = () => {
    const [a, b, , d] = ed.calque.coins
    return Math.hypot((b.x - a.x) * ed.plan.largeur, (b.y - a.y) * ed.plan.hauteur) / Math.hypot((d.x - a.x) * ed.plan.largeur, (d.y - a.y) * ed.plan.hauteur)
  }
  assert.equal(ligneDuCalque('calque'), 'Calque de référence · carte du monde', 'la tête du calque dit la carte du monde')
  assert.ok(Math.abs(carreALEcran() - 1) < 0.01, `posée, la planche carrée reste carrée à l’écran : ${carreALEcran()}, coins ${JSON.stringify(ed.calque.coins)}, cadre ${cadreEnTexte(ed.plan)}`)
  noter(`« Charger une planche… » sur la carte : ${ligneDuCalque('calque')}, coins ${JSON.stringify(ed.calque.coins)}, ${ligneDuCalque('calque/opacite')}, ${ligneDuCalque('calque/echelle')}, dessus : ${ed.calque.dessus}`)
  await capturer('5630-calque-1-pose')
  for (const [largeur, hauteur] of [[FENETRE[2], 1000], [1900, FENETRE[3]], [FENETRE[2], FENETRE[3]]]) {
    await marquer()
    await lieu.fenetre(session, largeur, hauteur)
    await nouvelEcran()
    ed = await editeur()
    const rapport = ed.plan.largeur / ed.plan.hauteur
    assert.ok(Math.abs(rapport - 100 / 64) < 0.01, `fenêtre ${largeur} × ${hauteur} : le cadre du plan garde le rapport de la carte, ${cadreEnTexte(ed.plan)}`)
    assert.ok(Math.abs(carreALEcran() - 1) < 0.01, `fenêtre ${largeur} × ${hauteur} : la planche carrée reste carrée à l’écran, ${carreALEcran()}`)
    noter(`fenêtre ${largeur} × ${hauteur} : cadre du plan ${cadreEnTexte(ed.plan)} (rapport ${rapport.toFixed(4)}), carré de la planche à l’écran ${carreALEcran().toFixed(4)}`)
    await capturer(`5630-calque-2-fenetre-${largeur}x${hauteur}`)
  }
  const avantLeCalage = couvre()
  await cliquerAuPanneau({ element: 'bouton/calque/caler' })
  for (const point of [[0.2, 0.5], [0.2, 0.5], [0.3, 0.5], [0.4, 0.5]]) await cliquerPoint(...auPlan(ed, point))
  await waitFor(session, `!(globalThis.wfrpEcran?.editeur?.zones['editeur.calque'] ?? []).some((l) => l.id === 'calque/calage')`)
  ed = await editeur()
  assert.ok(Math.abs(couvre() / avantLeCalage - 2) < 0.04, `calée, la planche s’étire du double : ${avantLeCalage} puis ${couvre()} % de la largeur`)
  assert.ok(Math.abs(carreALEcran() - 1) < 0.01, `calée, la planche carrée reste carrée à l’écran : ${carreALEcran()}`)
  noter(`« Caler par deux points » sur la carte, (0.2, 0.5) sur lui-même, (0.3, 0.5) sur (0.4, 0.5) : ${avantLeCalage} % puis ${ligneDuCalque('calque/echelle')}, coins ${JSON.stringify(ed.calque.coins)}`)
  await capturer('5630-calque-3-cale')
  await cliquerAuPanneau({ element: 'bouton/calque/dessous' })
  await waitFor(session, 'globalThis.wfrpEcran?.editeur?.calque?.dessus === false')
  noter('« Dessous » : le calque servi dessous (`dessus` faux), son rang sous le décor se lit sur la capture')
  await capturer('5630-calque-4-dessous')
  await cliquerAuPanneau({ element: 'bouton/calque/visible' })
  await waitFor(session, 'globalThis.wfrpEcran?.editeur?.calque === null && wfrpEcran.editeur.calque_pose === false')
  noter('« Visible » décochée : le calque caché, plus rien de posé')
  await capturer('5630-calque-5-cache')
  await cliquerAuPanneau({ element: 'bouton/calque/retirer' })
  await waitFor(session, `(globalThis.wfrpEcran?.editeur?.zones['editeur.calque'] ?? []).some((l) => l.id === 'calque/aucun')`)
  noter(`« Retirer le calque » : ${(await editeur()).zones['editeur.calque'].find((l) => l.id === 'calque/aucun').texte}`)
}
