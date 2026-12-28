// LES ÉTAPES DE L'ÉDITEUR SUR LA SCÈNE OUVERTE : ses surfaces, ses murs, son décor, ses pièces, son architecture, sa planche, puis les scènes du projet.
import {
  amenerAuPanneau,
  boutonDeLEditeur,
  caseLibre,
  casesDe,
  choisirALaListe,
  cliquerAuPanneau,
  duCentre,
  ecrirePlanche,
  editeur,
  glisserDe,
  idDeLaValeur,
  inspecte,
  lus,
  taper,
} from './panneau.mjs'
import assert from 'node:assert/strict'
import { MANUSCRITS, clic, depot, ecran, geste, lieu, lire, marquer, noter, nouvelEcran, realKey, session, waitFor } from '../../pilotage/seance.mjs'
import { auMonde, capturer, cliquerPoint } from '../../pilotage/gestes.mjs'
import { join } from 'node:path'

/** Le texte du nord de l'inspecteur de la scène après « +15° » depuis `texte` : 15° depuis le haut du plan, sinon le
 *  nord tourné de 15°, borné à 345° (`PAS_DU_NORD`, `src/hote/editeur/scene.ts`). */
const nordTourne = (texte) => `Nord : ${texte === 'Nord : vers le haut du plan' ? 15 : Math.min(Number(/\d+/.exec(texte)[0]) + 15, 345)}° dans le sens horaire`
/** Les cases que couvre l'emprise d'un pinceau 3×3 glissé sur trois cases d'une rangée. */
const EMPRISE_DU_GLISSE = 15

/** La scène ouverte telle que le dépôt la sert, son nord tourné puis rendu, son message de départ ajouté, écrit puis retiré. */
export async function etapeDeLaSceneOuverte() {
  let e = await editeur()
  assert.equal(boutonDeLEditeur(e, 'couche/0')?.presse, true, 'la carte s’ouvre sur sa couche 0')
  assert.equal(boutonDeLEditeur(e, 'enregistrer')?.refus, 'Rien à enregistrer', 'la carte s’ouvre telle que le dépôt la sert')
  noter(`éditeur ouvert : ${e.zones['editeur.titre'][0].texte}, couches ${e.zones['editeur.couches'][0].valeurs.map((b) => b.libelle).join(', ')}`)
  await capturer('3508-l1-1-ouverte')
  const nord = () => e.zones['editeur.inspecteur'].find((l) => l.id === 'scene/nord')?.texte
  const nordInitial = nord()
  assert.match(nordInitial ?? '', /^Nord : /, 'sans sélection, l’inspecteur est celui de la scène')
  await cliquerAuPanneau({ element: 'bouton/scene/nord/plus' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((l) => l.id === 'scene/nord')?.texte === ${JSON.stringify(nordTourne(nordInitial))}`)
  e = await editeur()
  noter(`inspecteur de la scène, « +15° » : ${nordInitial} → ${nord()}`)
  await capturer('3508-l6-1-scene')
  await cliquerAuPanneau({ element: 'bouton/annuler' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((l) => l.id === 'scene/nord')?.texte === ${JSON.stringify(nordInitial)}`)
  noter(`« Annuler » : le nord rendu à ${nordInitial}`)
  const message = 'Au relais\nEn route'
  const formulaireDuMessage = `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((l) => l.id === 'valeur/startMessage/texte')`
  assert.equal(boutonDeLEditeur(await editeur(), 'valeur/startMessage/ajouter')?.libelle, 'Ajouter : message de départ', 'la scène n’a pas de message de départ')
  await cliquerAuPanneau({ element: 'bouton/valeur/startMessage/ajouter' })
  await waitFor(session, `${formulaireDuMessage} !== undefined`)
  const champMessage = await amenerAuPanneau({ element: 'saisieMultiligne/valeur/startMessage/texte/valeur' }, 'saisies')
  assert.equal(champMessage.texte, '', 'le message de départ ajouté, vide')
  await geste(session, { surface: 'canvas', x: champMessage.x, y: champMessage.y }, { qui: 'le champ du message de départ' }, clic())
  for (const lettre of message) {
    await realKey(session, lettre === '\n' ? { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }
      : lettre === ' ' ? { key: ' ', code: 'Space', windowsVirtualKeyCode: 32 }
        : { key: lettre, code: `Key${lettre.toUpperCase()}`, windowsVirtualKeyCode: lettre.toUpperCase().charCodeAt(0) })
  }
  await waitFor(session, `globalThis.wfrpEcran?.saisies.find((x) => x.element === 'saisieMultiligne/valeur/startMessage/texte/valeur')?.texte === ${JSON.stringify(message)}`)
  await cliquerAuPanneau({ element: 'formulaire/valeur/startMessage/texte' })
  const valeurDuMessage = `${formulaireDuMessage}?.champs[2].valeur`
  await waitFor(session, `${valeurDuMessage} === ${JSON.stringify(message)}`)
  noter(`inspecteur de la scène, le message de départ tapé sur deux lignes au formulaire de la scène, « ${(await editeur()).zones['editeur.inspecteur'].find((l) => l.id === 'valeur/startMessage/texte').champs[2].libelle} » : ${JSON.stringify(message)}`)
  await capturer('3606-m0c-1-message-de-depart')
  await cliquerAuPanneau({ element: 'bouton/annuler' })
  await waitFor(session, `${valeurDuMessage} === ''`)
  await cliquerAuPanneau({ element: 'bouton/annuler' })
  await waitFor(session, `${formulaireDuMessage} === undefined`)
  noter('« Annuler » deux fois : la scène rendue sans message de départ')
}

/** L'outil Hauteur : trois cases voisines peintes d'un glissé, enregistrées au dépôt, puis rendues. Le plateau publié et la case de départ. */
export async function etapeDuPinceau() {
  for (const id of ['outil/height', 'hauteur/haute', 'pinceau/3']) {
    await cliquerAuPanneau({ element: `bouton/${id}` })
    assert.equal(boutonDeLEditeur(await editeur(), id)?.presse, true, `${id} choisi à son bouton`)
  }
  const carte = await ecran()
  const { cases } = carte
  const depart = Object.keys(cases).map((k) => k.split(',').map(Number)).find(([x, y]) => [0, 1, 2].every((d) => cases[`${x + d},${y}`] && auMonde(carte, cases[`${x + d},${y}`])) && x > 1 && y > 1)
  assert.ok(depart, 'trois cases voisines à l’écran, hors du panneau')
  const [x0, y0] = depart
  const avant = cases[`${x0 + 2},${y0}`]
  const [px, py] = cases[`${x0},${y0}`]
  let tenu = null
  await geste(session, { surface: 'canvas', x: px, y: py }, { qui: `glissé depuis la case ${x0},${y0}` }, async ({ x, y }, emettre) => {
    await emettre('souris', { type: 'mouseMoved', x, y })
    await emettre('souris', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 })
    for (const d of [1, 2]) {
      const [cx, cy] = cases[`${x0 + d},${y0}`]
      await marquer()
      await emettre('souris', { type: 'mouseMoved', x: cx, y: cy, button: 'left', buttons: 1 })
      await nouvelEcran()
    }
    await waitFor(session, `globalThis.wfrpEcran?.editeur?.surcouche.cases.length === ${EMPRISE_DU_GLISSE}`)
    tenu = { surcouche: (await editeur()).surcouche, point: (await ecran()).cases[`${x0 + 2},${y0}`] }
    const [fx, fy] = cases[`${x0 + 2},${y0}`]
    await emettre('souris', { type: 'mouseReleased', x: fx, y: fy, button: 'left', clickCount: 1 })
  })
  assert.equal(tenu.surcouche.cases.length, EMPRISE_DU_GLISSE, `bouton tenu, la surcouche couvre l’emprise 3×3 sur trois cases : ${JSON.stringify(tenu.surcouche.cases)}`)
  assert.deepEqual(tenu.point, avant, 'bouton tenu, le monde reste tel quel')
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.surcouche.cases.length === 0 && wfrpEcran.cases['${x0 + 2},${y0}'][1] < ${avant[1] - 20}`)
  const e = await editeur()
  noter(`glissé de (${x0}, ${y0}) à (${x0 + 2}, ${y0}) : ${tenu.surcouche.cases.length} cases en surcouche, puis la surface montée de ${Math.round(avant[1] - (await ecran()).cases[`${x0 + 2},${y0}`][1])} px ; ${e.zones['editeur.pointee'][0]?.texte}`)
  await capturer('3508-l1-2-peinte')
  const avantLEnregistrement = lus()
  await cliquerAuPanneau({ element: 'bouton/enregistrer' })
  await waitFor(session, `Object.values(globalThis.wfrpEcran?.editeur?.zones ?? {}).flat().some((el) => el.id === 'enregistrer' && el.refus === 'Rien à enregistrer')`)
  const ecrits = lus().filter((texte, i) => texte !== avantLEnregistrement[i])
  assert.equal(ecrits.length, 1, '« Enregistrer » écrit la carte au dépôt')
  noter(`« Enregistrer » : ${MANUSCRITS[lus().findIndex((texte, i) => texte !== avantLEnregistrement[i])]} écrit (${ecrits[0].length} caractères), puis rien à enregistrer`)
  await cliquerAuPanneau({ element: 'bouton/annuler' })
  await waitFor(session, `Math.abs(globalThis.wfrpEcran?.cases['${x0 + 2},${y0}'][1] - ${avant[1]}) < 0.5`)
  noter('« Annuler » : la surface revient à sa place')
  return { carte, depart }
}

/** L'outil Murs : une cloison posée au clic sur un côté, relevée par la validation, choisie, faite porte fermée, puis retirée. */
export async function etapeDesMurs({ carte, depart: [x0, y0] }) {
  const { cases } = carte
  const aretes = (await editeur()).aretes
  const [ax, ay] = cases[`${x0},${y0}`]
  const [bx, by] = cases[`${x0 + 1},${y0}`]
  const cote = [(ax + bx) / 2, (ay + by) / 2]
  await cliquerAuPanneau({ element: 'bouton/outil/wall' })
  assert.equal(boutonDeLEditeur(await editeur(), 'arete/wall')?.presse, true, 'l’outil Murs pose une cloison')
  await cliquerPoint(...cote)
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.aretes === ${aretes + 1}`)
  noter(`outil Murs, clic entre (${x0}, ${y0}) et (${x0 + 1}, ${y0}) : ${aretes} puis ${aretes + 1} arêtes sur le monde`)
  let e = await editeur()
  const releves = e.zones['editeur.validation'].filter((el) => el.type === 'ligne' && /^validation\/\d+$/.test(el.id))
  const neuf = releves.find((l) => l.texte.includes(`(${x0},${y0})`) || l.texte.includes(`(${x0 + 1},${y0})`))
  assert.ok(neuf && boutonDeLEditeur(e, `${neuf.id}/aller`), `la cloison seule relevée par la validation, « Y aller » offert : ${JSON.stringify(releves.map((l) => l.texte))}`)
  await cliquerAuPanneau({ element: `bouton/${neuf.id}/aller` })
  await waitFor(session, `(globalThis.wfrpEcran?.editeur?.surcouche.zones ?? []).some((z) => z.sorte === 'defaut')`)
  e = await editeur()
  noter(`validation : ${e.zones['editeur.validation'][0].texte} ; « Y aller » sur « ${neuf.texte.slice(0, 80)}… » : ${e.surcouche.zones.find((z) => z.sorte === 'defaut').cases.length} case(s) suivie(s)`)
  await capturer('3508-l6-2-validation')
  await cliquerAuPanneau({ element: 'bouton/outil/select' })
  await cliquerPoint(...cote)
  await waitFor(session, 'globalThis.wfrpEcran?.editeur?.surcouche.arete != null')
  e = await editeur()
  const choisie = e.zones['editeur.pointee'].find((l) => l.id === 'arete')
  assert.match(choisie?.texte ?? '', /^Arête .* · couche 0 · mur · /, 'la sélection dit l’arête choisie')
  noter(`outil Sélection, même point : ${choisie.texte}, gainée`)
  await capturer('3508-l2-1-cloison-choisie')
  await cliquerAuPanneau({ element: 'bouton/arete/porte' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.surcouche.arete?.piece.startsWith('porte-') === true`)
  await cliquerAuPanneau({ element: 'bouton/arete/fermee' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.surcouche.arete?.piece === 'porte-fermee'`)
  e = await editeur()
  assert.equal(boutonDeLEditeur(e, 'arete/fermee')?.presse, true, 'la porte fermée au départ, à l’inspecteur')
  noter(`inspecteur : « Porte » puis « Fermée au départ » : ${e.zones['editeur.pointee'].find((l) => l.id === 'arete')?.texte}, ${e.aretes} arêtes`)
  await capturer('3508-l2-3-porte-fermee')
  await cliquerAuPanneau({ element: 'bouton/annuler' })
  await cliquerAuPanneau({ element: 'bouton/annuler' })
  await cliquerAuPanneau({ element: 'bouton/annuler' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.aretes === ${aretes} && globalThis.wfrpEcran.editeur.surcouche.arete === null`)
  noter('« Annuler » trois fois : la cloison retirée')
}

/** Les outils Volée et Crénelage : une volée d'une seule case refusée, raison dite, et une façade couronnée posée puis retirée. */
export async function etapeDesTraces({ carte, depart: [x0, y0] }) {
  const [ax, ay] = carte.cases[`${x0},${y0}`]
  await cliquerAuPanneau({ element: 'bouton/outil/stair' })
  await cliquerPoint(ax, ay)
  await waitFor(session, 'globalThis.wfrpEcran?.editeur?.surcouche.cases.length === 1')
  let e = await editeur()
  const poser = boutonDeLEditeur(e, 'volee/poser')
  assert.ok(poser?.refus, '« Poser la volée » se refuse d’une case seule')
  assert.equal(e.zones['editeur.options'].find((l) => l.id === 'plan')?.texte, poser.refus, 'la raison du refus, en clair au panneau')
  noter(`outil Volée, un clic : ${e.zones['editeur.options'].find((l) => l.id === 'trace')?.texte}, en surcouche ; « Poser la volée » refusé : ${poser.refus}`)
  await capturer('3508-l2-2-volee-tracee')
  await cliquerAuPanneau({ element: 'bouton/volee/effacer' })
  await waitFor(session, 'globalThis.wfrpEcran?.editeur?.surcouche.cases.length === 0')
  noter('« Effacer le tracé » : la surcouche vide')
  await cliquerAuPanneau({ element: 'bouton/outil/crenellated' })
  await cliquerPoint(ax, ay)
  await waitFor(session, `(globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'] ?? []).some((l) => l.id === 'facade/apparence')`)
  e = await editeur()
  noter(`outil Crénelage, un clic : une façade couronnée « ${e.zones['editeur.inspecteur'].find((l) => l.id === 'facade/apparence').valeurs.find((b) => b.presse).libelle} » posée sur l’arête`)
  await cliquerAuPanneau({ element: 'bouton/annuler' })
  await waitFor(session, `!(globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'] ?? []).some((l) => l.id === 'facade/apparence')`)
  noter('« Annuler » : la façade retirée')
}

/** L'outil Décor : un décor posé, renommé, copié et collé, puis allumé. La case qu'il occupe. */
export async function etapeDUnDecor({ carte }) {
  const { cases } = carte
  await cliquerAuPanneau({ element: 'bouton/outil/prop' })
  let e = await editeur()
  const catalogue = e.zones['editeur.options'].find((c) => c.id === 'decors').valeurs.find((b) => b.presse)
  const libre = caseLibre(carte, e)
  const [dx, dy] = Object.keys(cases).map((k) => k.split(',').map(Number)).find(([x, y]) => libre([x, y]) && libre([x + 2, y]))
  await cliquerPoint(...cases[`${dx},${dy}`])
  await waitFor(session, '(globalThis.wfrpEcran?.editeur?.surcouche.reperes ?? []).some((r) => r.choisi)')
  e = await editeur()
  const decor = e.surcouche.reperes.find((r) => r.choisi)
  assert.deepEqual([decor.sorte, decor.x, decor.y, decor.nom, e.noms[`${dx},${dy},0`]], ['prop', dx, dy, catalogue.libelle, catalogue.libelle], 'l’outil Décor pose le décor choisi sur la case cliquée, sélectionné, nommé au-dessus d’elle')
  noter(`outil Décor, un clic : ${e.zones['editeur.pointee'].find((l) => l.id === 'entite').texte}`)
  assert.equal((await amenerAuPanneau({ element: 'saisieTexte/nommer/nom' }, 'saisies')).texte, decor.nom, 'le champ du nom, prérempli, à l’inspecteur')
  await taper('saisieTexte/nommer/nom', 'Comptoir')
  await cliquerAuPanneau({ element: 'formulaire/nommer' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.noms['${dx},${dy},0'] === 'Comptoir'`)
  noter(`« Renommer » : ${(await editeur()).zones['editeur.pointee'].find((l) => l.id === 'entite').texte}`)
  await capturer('3508-l3-1-decor-nomme')
  await cliquerAuPanneau({ element: 'bouton/copier' })
  await cliquerAuPanneau({ element: 'bouton/outil/select' })
  await cliquerPoint(...cases[`${dx + 2},${dy}`])
  await cliquerAuPanneau({ element: 'bouton/coller' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.noms['${dx + 2},${dy},0'] === 'Comptoir'`)
  e = await editeur()
  noter(`« Copier », un clic sur la case ${dx + 2}, ${dy}, « Coller » : ${e.surcouche.reperes.filter((r) => r.nom === 'Comptoir').map((r) => `${r.x}, ${r.y}`).join(' et ')}`)
  await capturer('3508-l3-2-decor-colle')
  await cliquerAuPanneau({ element: 'bouton/lumiere' })
  await waitFor(session, `(globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'] ?? []).some((l) => l.id === 'lumiere/rayon')`)
  const rayonDuModele = Number(inspecte(await editeur(), 'lumiere/rayon').texte.match(/(\d+) m$/)[1])
  await cliquerAuPanneau({ element: 'bouton/lumiere/plus' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((l) => l.id === 'lumiere/rayon')?.texte.endsWith(' ${rayonDuModele + 1} m')`)
  e = await editeur()
  noter(`« Source de lumière », « Rayon +1 m » : ${inspecte(e, 'lumiere/rayon').texte}`)
  await capturer('3508-l3b-1-lumiere')
  return [dx, dy]
}

/** L'outil Emplacement de siège : une baliste posée, son créneau tourné à tribord. */
export async function etapeDUnEmplacement({ carte }) {
  const { cases } = carte
  let e = await editeur()
  const [ex, ey] = casesDe(carte).find(caseLibre(carte, e))
  await cliquerAuPanneau({ element: 'bouton/outil/emplacement' })
  await choisirALaListe('engins', 'engin/baliste-ade2')
  await cliquerPoint(...cases[`${ex},${ey}`])
  await waitFor(session, `(globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'] ?? []).some((c) => c.id === 'poste/arc')`)
  await cliquerAuPanneau({ element: 'bouton/poste/arc/tribord' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((c) => c.id === 'poste/arc')?.valeurs.find((b) => b.id === 'poste/arc/tribord')?.presse === true`)
  e = await editeur()
  const engins = inspecte(e, 'poste/engin').valeurs
  assert.equal(engins.find((b) => b.id === 'poste/engin/baliste')?.libelle, 'Baliste (AA)', 'le choix de l’engin nomme le livre Aux Armes')
  assert.equal(engins.find((b) => b.id === 'poste/engin/baliste-ade2')?.libelle, 'Baliste (ADE II)', 'le choix de l’engin nomme le livre Archives de l’Empire II')
  const engin = engins.find((b) => b.presse)
  assert.equal(engin?.id, 'poste/engin/baliste-ade2', 'le poste porte l’identifiant de la baliste choisie')
  assert.equal(e.surcouche.reperes.find((r) => r.choisi)?.nom, 'Baliste', 'l’emplacement porte le nom joueur de son engin')
  noter(`outil Emplacement de siège, un clic sur la case ${ex}, ${ey}, puis « Droite (tribord) » : ${engin.libelle}, créneau tribord`)
  await capturer('3508-l3b-2-emplacement')
}

/** L'outil Zone : une pièce tirée, agrandie par sa poignée, munie d'un Test de traversée, puis retirée. Sa première case. */
export async function etapeDUnePiece({ carte }) {
  const { cases } = carte
  await cliquerAuPanneau({ element: 'bouton/outil/select' })
  const libre = caseLibre(carte, await editeur())
  /** Si un clic de l'outil Sélection au point publié de la case `x`, `y` la désigne : aucune case plus haute devant
   *  elle n'en couvre le point. */
  const designee = async (x, y) => {
    await cliquerPoint(...cases[`${x},${y}`])
    return (await editeur()).zones['editeur.pointee'][0]?.texte.startsWith(`Case ${x}, ${y} ·`) === true
  }
  let zx, zy
  for (const [x, y] of casesDe(carte).filter(([x, y]) => [0, 1, 2, 3].every((d) => libre([x + d, y]) && libre([x + d, y + 1])))
    .sort(duCentre(carte))) {
    if (await designee(x, y) && await designee(x + 1, y + 1) && await designee(x + 3, y + 1)) {
      [zx, zy] = [x, y]
      break
    }
  }
  assert.ok(zx !== undefined, 'deux rangées de quatre cases libres, chacune que son clic désigne')
  await cliquerAuPanneau({ element: 'bouton/outil/zone' })
  let e = await editeur()
  assert.equal(boutonDeLEditeur(e, 'zone/room')?.presse, true, 'l’outil Zone trace d’abord une pièce')
  await glisserDe(carte, `${zx},${zy}`, `${zx + 1},${zy + 1}`, `la pièce tirée de ${zx},${zy}`)
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.surcouche.zones.find((z) => z.choisi)?.cases.length === 4`)
  e = await editeur()
  assert.equal(e.noms[`${zx},${zy},0`], 'Pièce', 'la pièce tracée, nommée au-dessus de sa première case')
  assert.deepEqual(e.surcouche.poignee, { x: zx + 1, y: zy + 1, z: 0 }, 'sa poignée, au coin sud-est')
  noter(`outil Zone, pièce tirée de (${zx}, ${zy}) à (${zx + 1}, ${zy + 1}) : ${e.zones['editeur.pointee'].find((l) => l.id === 'zone').texte}`)
  await capturer('3508-l4-1-piece-tracee')
  await cliquerAuPanneau({ element: 'bouton/outil/select' })
  await glisserDe(carte, `${zx + 1},${zy + 1}`, `${zx + 3},${zy + 1}`, 'la poignée de la pièce')
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.surcouche.zones.find((z) => z.choisi)?.cases.length === 8`)
  e = await editeur()
  noter(`outil Sélection, la poignée glissée de deux cases à l’est : ${e.zones['editeur.pointee'].find((l) => l.id === 'zone').texte}`)
  await capturer('3508-l4-2-piece-agrandie')
  await cliquerAuPanneau({ element: 'bouton/valeur/crossTest/ajouter' })
  await waitFor(session, `(globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'] ?? []).some((l) => l.id === 'valeur/crossTest/difficulty')`)
  e = await editeur()
  await choisirALaListe('valeur/crossTest/difficulty', idDeLaValeur(e, 'valeur/crossTest/difficulty', 'difficile'), 'editeur.inspecteur')
  const sansSoutien = idDeLaValeur(e, 'valeur/crossTest/noSupport', true)
  await cliquerAuPanneau({ element: `bouton/${sansSoutien}` })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((el) => el.id === 'valeur/crossTest/noSupport')?.valeurs.find((b) => b.id === '${sansSoutien}')?.presse === true`)
  e = await editeur()
  const difficulte = inspecte(e, 'valeur/crossTest/difficulty').valeurs.find((b) => b.presse).libelle
  noter(`« Ajouter Test de traversée », difficulté « ${difficulte} », soutien refusé : ${e.zones['editeur.validation'][0].texte}`)
  await capturer('3606-m0a-1-test-de-traversee')
  await cliquerAuPanneau({ element: 'bouton/zone/supprimer' })
  await waitFor(session, '!globalThis.wfrpEcran?.editeur?.surcouche.zones.some((z) => z.choisi)')
  noter('« Supprimer » : la pièce retirée')
  return [zx, zy]
}

/** L'outil Architecture : un corps, une façade et son ouverture, une exclusion de toiture tirée, une masse de deux niveaux. */
export async function etapeDeLArchitecture({ carte }, [zx, zy]) {
  const { cases } = carte
  await cliquerAuPanneau({ element: 'bouton/outil/architecture' })
  await cliquerPoint(...cases[`${zx},${zy}`])
  await cliquerAuPanneau({ element: 'bouton/batir/corps' })
  await waitFor(session, `(globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'] ?? []).some((l) => l.id === 'toiture')`)
  let e = await editeur()
  noter(`outil Architecture, un clic sur la case ${zx}, ${zy}, « Nouveau corps » : ${e.zones['editeur.options'].find((c) => c.id === 'corps').valeurs.find((b) => b.presse).libelle} ; ${inspecte(e, 'toiture').texte}`)
  await cliquerAuPanneau({ element: 'bouton/architecture/facade' })
  const [[nx, ny], [sx, sy]] = [cases[`${zx},${zy - 1}`], cases[`${zx},${zy}`]]
  await cliquerPoint((nx + sx) / 2, (ny + sy) / 2)
  await waitFor(session, `(globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'] ?? []).some((l) => l.id === 'facade/apparence')`)
  await cliquerAuPanneau({ element: 'bouton/baie/ajouter' })
  await waitFor(session, `(globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'] ?? []).some((l) => l.id.startsWith('baie/') && l.id.endsWith('/sorte'))`)
  e = await editeur()
  const baie = e.zones['editeur.inspecteur'].find((l) => l.id.startsWith('baie/') && l.id.endsWith('/sorte'))
  noter(`« Poser une façade », un clic sur le côté nord de la case, « Ajouter une ouverture » : ${baie.valeurs.find((b) => b.presse).libelle}, ${inspecte(e, baie.id.replace(/sorte$/, 'position')).texte}`)
  await capturer('3508-l5-1-facade')
  await cliquerAuPanneau({ element: 'bouton/architecture/exclusion' })
  await glisserDe(carte, `${zx + 1},${zy}`, `${zx + 2},${zy + 1}`, 'l’exclusion de toiture tirée')
  await waitFor(session, `(globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'] ?? []).some((l) => l.id === 'toiture/exclusion/0')`)
  e = await editeur()
  assert.equal(boutonDeLEditeur(e, 'architecture/selection')?.presse, true, 'l’exclusion tirée, le clic revient à la sélection')
  noter(`« Tirer une exclusion de toiture », de (${zx + 1}, ${zy}) à (${zx + 2}, ${zy + 1}) : ${inspecte(e, 'toiture/exclusion/0').texte}`)
  await cliquerPoint(...cases[`${zx},${zy}`])
  await cliquerAuPanneau({ element: 'bouton/batir/masse' })
  await waitFor(session, `(globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'] ?? []).some((l) => l.id === 'masse/niveaux')`)
  await cliquerAuPanneau({ element: 'bouton/masse/niveaux/plus' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((l) => l.id === 'masse/niveaux')?.texte === 'Niveaux : 2'`)
  e = await editeur()
  assert.equal(e.surcouche.zones.find((z) => z.choisi)?.sorte, 'masse', 'la masse bâtie, sélectionnée en surcouche')
  noter(`un clic sur la case, « Nouvelle masse de toiture », « +1 » : ${e.zones['editeur.pointee'].find((l) => l.id === 'zone')?.texte} ; ${inspecte(e, 'masse/niveaux').texte}`)
  await capturer('3508-l5-2-masse')
}

/** Une planche chargée sous la carte, calée par deux points sur la grille. */
export async function etapeDUnePlanche({ carte }) {
  const { cases } = carte
  const planche = join(depot, 'planche.png')
  ecrirePlanche(planche)
  await lieu.choisirLeFichier(session, planche, () => cliquerAuPanneau({ element: 'bouton/calque/charger' }))
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.calque_pose === true && wfrpEcran.editeur.zones['editeur.calque'].some((l) => l.id === 'calque/echelle')`, { timeoutMs: 30000 })
  let e = await editeur()
  const ligneDuCalque = (e, id) => e.zones['editeur.calque'].find((l) => l.id === id)?.texte
  const echelle = (e) => Number(ligneDuCalque(e, 'calque/echelle').split(' ')[0].replace(',', '.'))
  const avantLeCalage = echelle(e)
  noter(`« Charger une planche… » : ${ligneDuCalque(e, 'calque')}, coins ${JSON.stringify(e.calque.coins)}, ${ligneDuCalque(e, 'calque/opacite')}, ${ligneDuCalque(e, 'calque/echelle')}`)
  await capturer('3508-l1b-1-planche-posee')
  const rangee = Object.keys(cases).map((k) => k.split(',').map(Number))
    .find(([x, y]) => Array.from({ length: 20 }, (_, i) => cases[`${x + (i % 10)},${y + Math.floor(i / 10)}`]).every((c) => c && auMonde(carte, c)))
  assert.ok(rangee, 'deux rangées de dix cases voisines à l’écran, hors du panneau')
  const [cx, cy] = rangee
  /** Le point de l'écran du nœud au coin bas-droit de la case `x`, `cy` : le milieu des centres des quatre cases qui le bordent. */
  const noeud = (x) => [0, 1].map((axe) => [[x, cy], [x + 1, cy], [x, cy + 1], [x + 1, cy + 1]].reduce((somme, [a, b]) => somme + cases[`${a},${b}`][axe], 0) / 4)
  await cliquerAuPanneau({ element: 'bouton/calque/caler' })
  for (const point of [cases[`${cx},${cy}`], noeud(cx), cases[`${cx + 4},${cy}`], noeud(cx + 8)]) {
    await cliquerPoint(...point)
  }
  await waitFor(session, `!(globalThis.wfrpEcran?.editeur?.zones['editeur.calque'] ?? []).some((l) => l.id === 'calque/calage')`)
  e = await editeur()
  assert.ok(Math.abs(echelle(e) / avantLeCalage - 0.5) < 0.02, `calée, la planche s’étire du double : ${avantLeCalage} puis ${echelle(e)} px par case`)
  noter(`« Caler par deux points », la case ${cx}, ${cy} sur son nœud, la case ${cx + 4}, ${cy} sur celui de la case ${cx + 8}, ${cy} : ${avantLeCalage} puis ${ligneDuCalque(e, 'calque/echelle')}`)
  await capturer('3508-l1b-2-planche-calee')
}

/** Une couche ajoutée, sans calque. */
export async function etapeDUneCouche() {
  await cliquerAuPanneau({ element: 'bouton/couche/ajouter' })
  const e = await editeur()
  assert.equal(boutonDeLEditeur(e, 'couche/1')?.presse, true, '« Ajouter une couche » : la couche 1 s’édite')
  assert.equal(e.calque_pose, false, 'la couche 1 n’a pas de calque')
  await capturer('3508-l1-3-couche-1')
}

/** Les scènes du projet : une scène ajoutée, annulée, rétablie, retirée ; l'annulation qui rend la scène où elle porte. */
export async function etapeDesScenes() {
  let e = await editeur()
  const scenes = (z) => z['editeur.scenes'].find((el) => el.id === 'scenes').valeurs
  const avantLAjout = scenes(e.zones)
  const titreAvantLAjout = e.zones['editeur.titre'][0].texte
  await cliquerAuPanneau({ element: 'bouton/scenes/ajouter' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.titre'][0].texte === 'Nouvelle scène'`)
  e = await editeur()
  assert.equal(scenes(e.zones).length, avantLAjout.length + 1, '« Nouvelle scène » l’ajoute au projet')
  assert.equal(boutonDeLEditeur(e, 'couche/0')?.presse, true, 'la scène neuve s’édite sur sa couche 0')
  noter(`« Nouvelle scène » : ${scenes(e.zones).length} scènes, ${e.zones['editeur.titre'][0].texte} éditée, ${Object.keys((await ecran()).cases).length} cases`)
  await capturer('3508-l6-3-scene-neuve')
  await cliquerAuPanneau({ element: 'bouton/annuler' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.scenes'].find((el) => el.id === 'scenes').valeurs.length === ${avantLAjout.length}`)
  assert.equal((await editeur()).zones['editeur.titre'][0].texte, titreAvantLAjout, '« Annuler » montre la scène d’avant l’ajout')
  noter(`« Annuler » : ${avantLAjout.length} scènes, ${titreAvantLAjout} éditée`)
  await cliquerAuPanneau({ element: 'bouton/retablir' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.scenes'].find((el) => el.id === 'scenes').valeurs.length === ${avantLAjout.length + 1} && wfrpEcran.editeur.zones['editeur.titre'][0].texte === 'Nouvelle scène'`)
  noter(`« Rétablir » : ${avantLAjout.length + 1} scènes, Nouvelle scène éditée`)
  await cliquerAuPanneau({ element: 'bouton/scenes/retirer' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.scenes'].find((el) => el.id === 'scenes').valeurs.length === ${avantLAjout.length}`)
  e = await editeur()
  assert.equal(e.zones['editeur.titre'][0].texte, avantLAjout.at(-1).libelle, 'retirée, sa précédente s’édite')
  noter(`« Retirer la scène » : ${scenes(e.zones).length} scènes, ${e.zones['editeur.titre'][0].texte} éditée`)
  const ecrite = e.zones['editeur.titre'][0].texte
  const nordDe = `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((l) => l.id === 'scene/nord')?.texte`
  const nordEcrit = await lire(nordDe)
  await cliquerAuPanneau({ element: 'bouton/scene/nord/plus' })
  await waitFor(session, `${nordDe} === ${JSON.stringify(nordTourne(nordEcrit))}`)
  const ailleurs = avantLAjout.find((b) => b.libelle !== ecrite)
  await choisirALaListe('scenes', ailleurs.id, 'editeur.scenes', `globalThis.wfrpEcran?.editeur?.zones['editeur.titre'][0].texte === ${JSON.stringify(ailleurs.libelle)}`)
  await cliquerAuPanneau({ element: 'bouton/annuler' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.titre'][0].texte === ${JSON.stringify(ecrite)} && ${nordDe} === ${JSON.stringify(nordEcrit)}`)
  noter(`« +15° » sur ${ecrite}, ${ailleurs.libelle} choisie à la liste des scènes, « Annuler » : ${ecrite} éditée, le nord rendu à ${nordEcrit}`)
}
