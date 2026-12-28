// LES ÉTAPES DE L'ÉDITEUR SUR UNE SCÈNE NEUVE : un bâtiment, ses ouvrages un à un, enregistré puis essayé.
import { boutonDeLEditeur, choisirALaListe, cliquerAuPanneau, editeur, lus, presserTour } from './panneau.mjs'
import { MANUSCRITS, PUBLICATION_MS, ecran, geste, marquer, noter, nouvelEcran, session, vue, waitFor } from '../../pilotage/seance.mjs'
import { auMonde, capturer, cliquerPoint } from '../../pilotage/gestes.mjs'
import assert from 'node:assert/strict'

/** Une scène neuve, où un bloc de cases à l'écran reçoit un bâtiment : son origine, sa largeur, et ses gestes, aux cases comptées de l'origine. */
export async function ouvrirLeChantier() {
  await cliquerAuPanneau({ element: 'bouton/scenes/ajouter' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.titre'][0].texte === 'Nouvelle scène'`)
  const ecranNeuf = await ecran()
  const sceneNeuve = ecranNeuf.cases
  const largeur = Math.max(...Object.keys(sceneNeuve).map((k) => Number(k.split(',')[0]))) + 1
  const hauteur = Math.max(...Object.keys(sceneNeuve).map((k) => Number(k.split(',')[1]))) + 1
  /** L'origine du bâti : le bloc de ses cases, de (-1, -1) à (9, 6), à l'écran hors du panneau et dans la carte. */
  const origine = Object.keys(sceneNeuve).map((k) => k.split(',').map(Number))
    .find(([x, y]) => x >= 1 && y >= 1 && x + 9 < largeur && y + 6 < hauteur && Array.from({ length: 11 * 8 }, (_, i) => sceneNeuve[`${x - 1 + (i % 11)},${y - 1 + Math.floor(i / 11)}`]).every((c) => c && auMonde(ecranNeuf, c)))
  assert.ok(origine, 'un bloc de onze cases sur huit de la scène neuve à l’écran, hors du panneau')
  const [ox, oy] = origine
  /** Le point de l'écran de la case (`dx`, `dy`) du bâti, tel que l'écran le publie maintenant. */
  const aLaCase = async (dx, dy) => (await ecran()).cases[`${ox + dx},${oy + dy}`]
  const cliquerLaCase = async (dx, dy) => cliquerPoint(...(await aLaCase(dx, dy)))
  /** Un clic sur la case (`dx`, `dy`) du bâti, tout près de son côté qui la sépare de sa voisine (`vx`, `vy`). */
  const cliquerLeCote = async ([dx, dy], [vx, vy]) => {
    const [[ax, ay], [bx, by]] = [await aLaCase(dx, dy), await aLaCase(vx, vy)]
    await cliquerPoint(ax + 0.45 * (bx - ax), ay + 0.45 * (by - ay))
  }
  /** Le pointeur tenu de la première case du bâti de `chemin` à la dernière, par chacune. */
  const tirerPar = async (chemin, qui) => {
    const points = await Promise.all(chemin.map(([dx, dy]) => aLaCase(dx, dy)))
    await geste(session, { surface: 'canvas', x: points[0][0], y: points[0][1] }, { qui }, async ({ x, y }, emettre) => {
      const emettreEtAttendre = async (evenement) => {
        await marquer()
        await emettre('souris', evenement)
        await nouvelEcran(PUBLICATION_MS)
      }
      await emettre('souris', { type: 'mouseMoved', x, y })
      await emettreEtAttendre({ type: 'mousePressed', x, y, button: 'left', clickCount: 1 })
      for (const [px, py] of points.slice(1)) {
        await emettreEtAttendre({ type: 'mouseMoved', x: px, y: py, button: 'left', buttons: 1 })
      }
      const [fx, fy] = points[points.length - 1]
      await emettreEtAttendre({ type: 'mouseReleased', x: fx, y: fy, button: 'left', clickCount: 1 })
    })
  }
  return { ox, oy, largeur, cliquerLaCase, cliquerLeCote, tirerPar }
}

/** Le palier du bâtiment sur une seconde couche, ses murs, sa porte et sa fenêtre. */
export async function etapeDesOuvrages({ cliquerLaCase, cliquerLeCote }) {
  const palier = [[8, 0], [8, 1], [8, 2]]
  await presserTour('couche/ajouter', 'outil/tile', 'pinceau/1')
  await choisirALaListe('terrains', 'terrain/dalle')
  for (const c of palier) await cliquerLaCase(...c)
  await presserTour('outil/height', 'pinceau/1', 'hauteur/haute')
  for (const c of palier) await cliquerLaCase(...c)
  await presserTour('couche/0')
  let e = await editeur()
  assert.equal(boutonDeLEditeur(e, 'couche/1')?.libelle, 'Couche 1', 'la scène neuve a deux couches')
  noter(`« Ajouter une couche », le palier peint en Dallage à 4 m sur la couche 1 : ${e.zones['editeur.couches'][0].valeurs.map((b) => b.libelle).join(', ')}`)
  const aretesAvantLesMurs = e.aretes
  await presserTour('outil/wall')
  await choisirALaListe('structures', 'structure/mur-a-ossature-en-bois')
  for (const d of [0, 1, 2]) {
    await cliquerLeCote([d, 0], [d, -1])
    await cliquerLeCote([d, 2], [d, 3])
    await cliquerLeCote([0, d], [-1, d])
    await cliquerLeCote([2, d], [3, d])
  }
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.aretes === ${aretesAvantLesMurs + 12}`)
  await presserTour('arete/door')
  await cliquerLeCote([1, 0], [1, -1])
  await presserTour('outil/select')
  await cliquerLeCote([2, 2], [2, 3])
  await presserTour('arete/fenetre')
  await waitFor(session, `(globalThis.wfrpEcran?.editeur?.zones['editeur.pointee'] ?? []).some((l) => l.id === 'arete' && l.texte.includes(' · fenêtre · '))`)
  e = await editeur()
  noter(`outil Murs, « Mur à ossature en bois », douze côtés cliqués autour de trois cases sur trois, une porte au nord, une fenêtre au sud : ${e.zones['editeur.pointee'].find((l) => l.id === 'arete').texte}`)
}

/** La pièce du bâtiment, son corps, son étage, sa façade et son ouverture. */
export async function etapeDuCorps({ cliquerLaCase, cliquerLeCote, tirerPar }) {
  await presserTour('outil/zone', 'zone/room')
  await tirerPar([[0, 0], [1, 1], [2, 2]], 'la pièce tirée')
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.surcouche.zones.find((z) => z.choisi)?.cases.length === 9`)
  await presserTour('outil/architecture')
  await cliquerLaCase(0, 0)
  await presserTour('batir/corps', 'batir/etage')
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.couches'][0].valeurs.find((b) => b.presse)?.id === 'couche/1'`)
  await presserTour('couche/0', 'architecture/facade')
  await cliquerLeCote([2, 0], [2, -1])
  await waitFor(session, `(globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'] ?? []).some((l) => l.id === 'facade/apparence')`)
  await presserTour('baie/ajouter')
  await waitFor(session, `(globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'] ?? []).some((l) => l.id.startsWith('baie/') && l.id.endsWith('/sorte'))`)
  noter('outil Zone, la pièce tirée sur les neuf cases ; outil Architecture, « Nouveau corps », « Nouvel étage », une façade au nord et son ouverture')
}

/** La volée tracée vers le palier, puis posée. */
export async function etapeDeLaVoleePosee({ tirerPar }) {
  await presserTour('outil/stair', 'etage/1')
  await tirerPar([[4, 1], [5, 1], [6, 1], [7, 1]], 'la volée tracée')
  await waitFor(session, 'globalThis.wfrpEcran?.editeur?.surcouche.cases.length === 4')
  const plan = (await editeur()).zones['editeur.options'].filter((l) => l.type === 'ligne').map((l) => l.texte)
  assert.deepEqual(plan, ['Tracé : 4 cases', '0 m → 4 m · cotes 1 · 2 · 3 · 4 m'], 'la volée tracée monte au palier')
  await presserTour('volee/poser')
  await waitFor(session, 'globalThis.wfrpEcran?.editeur?.surcouche.cases.length === 0')
  noter(`outil Volée, quatre cases tirées vers le palier : ${plan.join(', ')} ; « Poser la volée »`)
}

/** Un décor tourné, un départ, un déclencheur : la scène bâtie sans erreur. */
export async function etapeDuPeuplement({ cliquerLaCase, tirerPar }) {
  await presserTour('outil/prop')
  await cliquerLaCase(5, 4)
  await presserTour('outil/select')
  await cliquerLaCase(5, 4)
  await presserTour('entite/cap/E')
  await presserTour('outil/heroStart')
  await cliquerLaCase(3, 5)
  await presserTour('outil/zone', 'zone/trigger')
  await tirerPar([[6, 4], [7, 5], [8, 6]], 'le déclencheur tiré')
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.surcouche.zones.find((z) => z.choisi)?.cases.length === 9`)
  const e = await editeur()
  const validation = e.zones['editeur.validation'][0].texte
  assert.match(validation, /^Validation : 0 erreur\(s\)/, 'la scène bâtie ne porte aucune erreur')
  noter(`un décor tourné à l’est, un départ, un déclencheur tiré sur trois cases sur trois : ${validation}`)
  await capturer('3508-l7-1-batie')
}

/** La scène bâtie, enregistrée au dépôt avec chacun de ses ouvrages. */
export async function etapeDeLEnregistrement({ ox, oy, largeur }) {
  const avantLeBati = lus()
  await cliquerAuPanneau({ element: 'bouton/enregistrer' })
  await waitFor(session, `Object.values(globalThis.wfrpEcran?.editeur?.zones ?? {}).flat().some((el) => el.id === 'enregistrer' && el.refus === 'Rien à enregistrer')`)
  const ecrit = lus().findIndex((texte, i) => texte !== avantLeBati[i])
  const anciennes = new Set(JSON.parse(avantLeBati[ecrit]).scenes.map((sc) => sc.id))
  const batie = JSON.parse(lus()[ecrit]).scenes.find((sc) => !anciennes.has(sc.id))
  const ici = (dx, dy) => ({ x: ox + dx, y: oy + dy })
  assert.deepEqual(batie.layers.map((l) => l.z), [0, 1], 'deux couches')
  assert.deepEqual([4, 5, 6, 7].map((dx) => batie.layers[0].height[(oy + 1) * largeur + ox + dx]), [1, 2, 3, 4], 'la volée cotée de cran en cran')
  assert.equal(batie.walls.filter((w) => w.structure === 'mur-a-ossature-en-bois').length, 11, 'onze murs à ossature en bois')
  assert.deepEqual(batie.walls.filter((w) => w.door).map((w) => [w.x, w.y, w.side]), [[ox + 1, oy, 'N']], 'la porte au nord')
  assert.deepEqual(batie.walls.filter((w) => w.window).map((w) => [w.x, w.y, w.side]), [[ox + 2, oy + 3, 'N']], 'la fenêtre au sud')
  assert.deepEqual(batie.architecture[0].storeys.map((st) => st.z), [0, 1], 'un corps de deux étages')
  assert.equal(batie.architecture[0].facades.flatMap((f) => f.features ?? []).length, 1, 'une façade et son ouverture')
  assert.deepEqual(batie.effectZones.map((z) => [z.presentation, z.area]), [['interior', { kind: 'rect', ...ici(0, 0), w: 3, h: 3 }]], 'la pièce')
  assert.deepEqual(batie.entities.map((en) => [en.kind, en.pos, en.facing]), [['prop', ici(5, 4), 'E'], ['heroStart', ici(3, 5), undefined]], 'le décor tourné, le départ')
  assert.deepEqual(batie.triggers.map((tr) => [tr.rect, tr.flow]), [[{ ...ici(6, 4), w: 3, h: 3 }, { kind: 'sequence', etapes: [] }]], 'le déclencheur, au flux vide')
  noter(`« Enregistrer » : ${MANUSCRITS[ecrit]} porte la scène ${batie.id} : ${batie.layers.length} couches, ${batie.walls.length} arêtes, ${batie.architecture[0].storeys.length} étages, ${batie.effectZones.length} pièce, ${batie.entities.length} entités, ${batie.triggers.length} déclencheur`)
}

/** « Tester la scène » ouvre la partie sur la scène bâtie. */
export async function etapeDeLEssai() {
  await cliquerAuPanneau({ element: 'bouton/tester' })
  await waitFor(session, '!globalThis.wfrpEcran?.editeur && !!globalThis.wfrpEcran?.cases && wfrpEcran.boutons.length > 0', { timeoutMs: 120000 })
  const v = await vue()
  assert.equal(v.projection.scene?.nom, 'Nouvelle scène', '« Tester la scène » ouvre le combat sur la scène bâtie')
  noter(`« Tester la scène » : partie ouverte sur ${v.projection.scene.nom}, ${Object.keys((await ecran()).cases).length} cases`)
  await capturer('3508-l7-2-essai')
}
