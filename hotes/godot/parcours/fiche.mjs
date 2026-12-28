// LES PARCOURS DE LA FICHE ET DE L'INVENTAIRE.
import {
  amenerAuGroupe,
  amenerAuMonde,
  amenerDansLaListe,
  attendreALEcran,
  bouton,
  capturer,
  cliquerBouton,
  element,
  fermerLesFenetres,
  ficheDuHeros,
  herosAFiche,
  rangDe,
  zone,
} from '../pilotage/gestes.mjs'
import { attendreLaVue, clic, geste, marquer, noter, nouvelEcran, realKey, session, vue, waitFor } from '../pilotage/seance.mjs'
import assert from 'node:assert/strict'

/**
 * Le parcours `fiche` : la fenêtre du round à l'Entrée, puis le statbloc du premier héros ouvert par le bouton de son rang, la puce d'un de
 * ses Talents pressée à son onglet ouvre son volet, dont le bouton ouvre le Compendium sur son entrée, l'atelier caché, et « Fermer » le cache sur la
 * fiche ; puis le statbloc d'un ennemi de l'ordre du tour, donc en vue, dont la case montre le monde (`auMonde`), ouvert au clic droit sur elle, et la fiche fermée par son bouton « Fermer ».
 */
export async function parcoursFiche() {
  await cliquerBouton('Combat')
  await waitFor(session, '!!globalThis.wfrpEcran?.cases && wfrpEcran.boutons.length > 0', { timeoutMs: 120000 })
  await marquer()
  await realKey(session, { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
  await nouvelEcran()
  let v = await vue()
  assert.equal(v.projection.fenetre, null, 'l’Entrée ferme la fenêtre du round')
  const [heros] = herosAFiche(v)
  assert.ok(heros, 'en combat, le rang d’un héros du groupe porte le bouton de sa fiche')
  await cliquerBouton(bouton(ficheDuHeros(heros)))
  v = await vue()
  assert.equal(zone(v, 'fiche.porteur')[0]?.nom, heros.nom, 'le bouton de son rang ouvre le statbloc du héros')
  noter(`rang « ${heros.nom} » : ${zone(v, 'fiche.profil').map((p) => `${p.libelle} ${p.valeur}`).join(' · ')} ; ${zone(v, 'fiche.sections').map((s) => s.nom).join(', ')}`)
  await capturer('3678-statbloc-1-heros')
  const talents = zone(v, 'fiche.sections').find((s) => s.id === 'section/talents')
  const talent = talents?.elements.find((e) => e.type === 'puce' && e.jeu !== null)
  assert.ok(talent, `un Talent du héros désigne son entrée du Codex : ${JSON.stringify(talents?.elements.map((e) => [e.id, e.jeu]))}`)
  await cliquerBouton({ onglet: talents.nom })
  await cliquerBouton({ element: `puce/${talent.id}` })
  await attendreLaVue(`v.zones['fiche.objet'][0]?.nom === ${JSON.stringify(talent.libelle)}`)
  const renvoi = zone(await vue(), 'fiche.objet')[0].elements.find((e) => e.id === 'renvoi')
  await cliquerBouton({ element: 'bouton/renvoi' })
  await waitFor(session, `globalThis.wfrpEcran?.compendium?.zones?.['compendium.fiche']?.[0]?.nom === ${JSON.stringify(talent.libelle)}`, { timeoutMs: 30000 })
  const [, atelier] = await attendreALEcran((e) => e.boutons.some((b) => b.element === 'bouton/compendium/fermer') && { offert: e.compendium.zones['compendium.atelier'].some((b) => b.id === 'modifier'), modifier: e.boutons.find((b) => b.element === 'bouton/modifier') })
  assert.ok(atelier?.offert, `la session offre « Modifier » : ${JSON.stringify(atelier)}`)
  assert.equal(atelier.modifier, undefined, 'au combat, le Compendium s’ouvre en consultation : l’atelier caché')
  noter(`la puce « ${talent.libelle} » de la fiche ouvre son volet, dont le bouton ouvre le Compendium sur son entrée (${JSON.stringify(renvoi.jeu.compendium)})`)
  await capturer('4020-compendium-depuis-la-fiche')
  await cliquerBouton({ element: 'bouton/compendium/fermer' })
  await waitFor(session, `Object.keys(globalThis.wfrpEcran?.compendium?.zones ?? { x: 1 }).length === 0`)
  assert.equal((await vue()).zones['fiche.porteur'][0]?.nom, heros.nom, '« Fermer » cache le Compendium sur la fiche toujours ouverte')
  const [cle, ennemi] = Object.entries(v.occupants).find(([, id]) => rangDe(v, id)?.ton === 'echec')
  assert.ok(ennemi, 'un ennemi en vue occupe une case')
  const [x, y, z] = cle.split(',').map(Number)
  const [px, py] = await amenerAuMonde({ x, y, z })
  await marquer()
  await geste(session, { surface: 'canvas', x: px, y: py }, { qui: `clic droit (${Math.round(px)}, ${Math.round(py)})` }, clic({ bouton: 'right' }))
  await nouvelEcran()
  v = await vue()
  assert.equal(v.zones['fiche.porteur'][0]?.id, ennemi, 'le clic droit sur sa case ouvre le statbloc de l’ennemi')
  noter(`clic droit sur ${cle} : ${zone(v, 'fiche.porteur')[0].nom} ; ${zone(v, 'fiche.sections').map((s) => s.nom).join(', ')} ; ${zone(v, 'fiche.source').map((p) => p.libelle).join('')}`)
  await capturer('3678-statbloc-2-ennemi')
  await cliquerBouton({ element: 'bouton/fermer' })
  v = await vue()
  assert.deepEqual(zone(v, 'fiche.porteur'), [], 'le bouton « Fermer » ferme la fiche')
  await capturer('3678-statbloc-3-fermee')
}

/**
 * Le parcours `inventaire` (`--scenario porte-close`) : l'entrée de la scène poursuivie à l'Entrée, le statbloc de Apothicaire, sa
 * carte amenée à la molette dans la rangée du groupe, son armure choisie à l'onglet de ses possessions puis ôtée par « Ôter », sa potion amenée à la molette et choisie.
 */
export async function parcoursInventaire() {
  await cliquerBouton('Combat')
  await waitFor(session, '!!globalThis.wfrpEcran?.cases && wfrpEcran.boutons.length > 0', { timeoutMs: 120000 })
  let v = await fermerLesFenetres()
  const heros = herosAFiche(v).find((c) => c.nom === 'Apothicaire')
  assert.ok(heros, 'Apothicaire a le bouton de sa fiche')
  await amenerAuGroupe(bouton(ficheDuHeros(heros)))
  await cliquerBouton(bouton(ficheDuHeros(heros)))
  await attendreLaVue(`v.zones['fiche.sections'].some((e) => e.id === 'section/possessions')`)
  v = await vue()
  const possession = (libelle) => element(v, 'fiche.sections', 'section/possessions').elements.find((b) => b.libelle === libelle)
  const onglet = { onglet: element(v, 'fiche.sections', 'section/possessions').nom }
  await amenerDansLaListe(onglet, (b) => b.onglet, 'la barre des onglets')
  await cliquerBouton(onglet)
  await cliquerBouton(bouton(possession('Justaucorps de cuir')))
  await attendreLaVue(`v.zones['fiche.objet'][0]?.nom === 'Justaucorps de cuir'`)
  v = await vue()
  noter(`possession choisie : ${zone(v, 'fiche.objet')[0].elements.map((e) => e.libelle).join(' | ')}`)
  await capturer('3328-inventaire-1-armure-portee')
  await cliquerBouton({ element: 'bouton/porter' })
  await attendreLaVue(`v.zones['fiche.objet'][0]?.ton === 'neutre'`)
  noter('« Ôter » pressé : l’armure ôtée')
  await capturer('3328-inventaire-2-armure-otee')
  v = await vue()
  await amenerDansLaListe(bouton(possession('Potion de guérison')), (b) => b.element?.startsWith('bouton/possession/'), 'la liste des possessions')
  await cliquerBouton(bouton(possession('Potion de guérison')))
  await attendreLaVue(`v.zones['fiche.objet'][0]?.nom === 'Potion de guérison'`)
  v = await vue()
  noter(`possession choisie : ${zone(v, 'fiche.objet')[0].elements.map((e) => e.libelle).join(' | ')}`)
  await capturer('3328-inventaire-3-consommable')
}
