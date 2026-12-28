// LES ÉTAPES DE L'ÉDITEUR SUR UN DÉCLENCHEUR : sa condition, son flux et ses ops, champ par champ.
import { ajouterLePas, choisi, choisirALaListe, choisirAuChamp, cliquerAuPanneau, ecrireAuFlux, editeur, inspecte, montre } from './panneau.mjs'
import { noter, session, waitFor } from '../../pilotage/seance.mjs'
import { auMonde, capturer, cliquerPoint } from '../../pilotage/gestes.mjs'
import assert from 'node:assert/strict'

/** « Annuler » pressé `n` fois, le déclencheur recliqué : son flux et sa condition rendus à ce qu'ils étaient. */
async function annulerJusquAuDeclencheur({ cases }, { case: [tx, ty], avant }, n) {
  for (let i = 0; i < n; i++) await cliquerAuPanneau({ element: 'bouton/annuler' })
  await waitFor(session, `!(globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'] ?? []).some((l) => l.id.startsWith('valeur/flow/etapes/${avant.pas}/') || l.id.startsWith('valeur/when/of'))`)
  await cliquerPoint(...cases[`${tx},${ty}`])
  await waitFor(session, montre('valeur/when/kind'))
  assert.deepEqual(etatDuDeclencheur(await editeur()), avant, `« Annuler » ${n} fois, le déclencheur recliqué : rendu à sa condition et à son flux d’avant`)
}
/** Le déclencheur tel que l'inspecteur le montre : sa condition pressée et les pas de son flux. */
const etatDuDeclencheur = (e) => ({
  condition: inspecte(e, 'valeur/when/kind').valeurs.find((b) => b.presse)?.id,
  pas: e.zones['editeur.inspecteur'].filter((el) => /^valeur\/flow\/etapes\/\d+\/kind$/.test(el.id)).length,
})

/** Un déclencheur de la scène choisi à l'outil Sélection : sa case et l'état que l'inspecteur en montre. */
export async function choisirUnDeclencheur({ carte }) {
  const { cases } = carte
  let e = await editeur()
  await cliquerAuPanneau({ element: 'bouton/outil/select' })
  /** Une case du premier déclencheur de la couche, à l'écran et sans repère : son clic le désigne. */
  const [tx, ty] = (e.surcouche.zones.find((z) => z.sorte === 'declencheur')?.cases ?? []).map(({ x, y }) => [x, y])
    .find(([x, y]) => cases[`${x},${y}`] && auMonde(carte, cases[`${x},${y}`]) && !e.surcouche.reperes.some((r) => r.x === x && r.y === y)) ?? []
  assert.ok(tx !== undefined, `une case d’un déclencheur de la couche, à l’écran, sans repère : ${JSON.stringify(e.surcouche.zones.map((z) => z.sorte))}`)
  await cliquerPoint(...cases[`${tx},${ty}`])
  await waitFor(session, '(globalThis.wfrpEcran?.editeur?.zones["editeur.pointee"] ?? []).some((l) => l.id === "zone")')
  noter(`outil Sélection, un clic sur la case ${tx}, ${ty} : ${(await editeur()).zones['editeur.pointee'].find((l) => l.id === 'zone').texte}`)
  await waitFor(session, `(globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'] ?? []).some((l) => l.id === 'valeur/when/kind')`)
  e = await editeur()
  return { case: [tx, ty], avant: etatDuDeclencheur(e) }
}

/** La condition d'un déclencheur, « TOUS (ET) » et une condition dans son contenu, puis un pas de son flux ; tout annulé. */
export async function etapeDeLaCondition({ carte }, declencheur) {
  let e = await editeur()
  await choisirALaListe('valeur/when/kind', inspecte(e, 'valeur/when/kind').valeurs.find((b) => b.libelle === 'TOUS (ET)').id, 'editeur.inspecteur')
  await waitFor(session, `(globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'] ?? []).some((l) => l.id === 'valeur/when/of/ajouter')`)
  await cliquerAuPanneau({ element: 'bouton/valeur/when/of/ajouter' })
  await waitFor(session, `(globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'] ?? []).some((l) => l.id === 'valeur/when/of/0/kind')`)
  e = await editeur()
  const sousCondition = inspecte(e, 'valeur/when/of/0/kind').valeurs.find((b) => b.presse)?.libelle
  noter(`à l’inspecteur du déclencheur, la condition « ${inspecte(e, 'valeur/when/kind').valeurs.find((b) => b.presse).libelle} », puis « Ajouter » : une condition « ${sousCondition} » dans son contenu`)
  await capturer('3606-m0b-1-condition-du-declencheur')
  const rangDuPas = declencheur.avant.pas
  await ajouterLePas('valeur/flow', rangDuPas, 'effet', `valeur/flow/etapes/${rangDuPas}/effet/flag`)
  await ecrireAuFlux('valeur/flow', `etapes/${rangDuPas}/effet/flag`, 'piege')
  e = await editeur()
  noter(`le flux du même déclencheur : « ${inspecte(e, 'valeur/flow/kind').valeurs.find((b) => b.presse).libelle} » ; « ${inspecte(e, 'valeur/flow/etapes/ajouter').libelle} » : un pas « ${inspecte(e, `valeur/flow/etapes/${rangDuPas}/kind`).valeurs.find((b) => b.presse).libelle} » après les ${rangDuPas} du flux, effet « ${inspecte(e, `valeur/flow/etapes/${rangDuPas}/effet/type`).valeurs.find((b) => b.presse).libelle} » sur l’indicateur « piege »`)
  await capturer('3606-m2c-1-declencheur')
  await annulerJusquAuDeclencheur(carte, declencheur, 5)
}

/** Le flux d'un déclencheur : un pas d'effet à deux ops, écrites champ par champ ; la seconde annulée, puis tout. */
export async function etapeDesOps({ carte }, declencheur) {
  const rangDuPas = declencheur.avant.pas
  const pasDOps = `valeur/flow/etapes/${rangDuPas}/effet`
  const { cases } = carte
  const [tx, ty] = declencheur.case
  await ajouterLePas('valeur/flow', rangDuPas, 'effet', `valeur/flow/etapes/${rangDuPas}/effet/flag`)
  let e = await editeur()
  await choisirALaListe(`${pasDOps}/type`, inspecte(e, `${pasDOps}/type`).valeurs.find((b) => b.jeu.args[2]?.type === 'ops').id, 'editeur.inspecteur', montre(`${pasDOps}/ops/ajouter`))
  await cliquerAuPanneau({ element: `bouton/${pasDOps}/ops/ajouter` })
  await waitFor(session, montre(`${pasDOps}/ops/0/op`))
  e = await editeur()
  await choisirALaListe(`${pasDOps}/ops/0/op`, inspecte(e, `${pasDOps}/ops/0/op`).valeurs.find((b) => b.jeu.args[2]?.op === 'grantNaturalWeapon').id, 'editeur.inspecteur', montre(`${pasDOps}/ops/0/label`))
  await ecrireAuFlux('valeur/flow', `etapes/${rangDuPas}/effet/ops/0/label`, 'Griffe')
  e = await editeur()
  await choisirALaListe(`${pasDOps}/ops/0/attackKind`, inspecte(e, `${pasDOps}/ops/0/attackKind`).valeurs.find((b) => b.jeu.args[2] === 'morsure').id, 'editeur.inspecteur')
  e = await editeur()
  noter(`le flux du même déclencheur, un pas « ${choisi(e, `valeur/flow/etapes/${rangDuPas}/kind`)} » d’effet « ${choisi(e, `${pasDOps}/type`)} » : l’op « ${choisi(e, `${pasDOps}/ops/0/op`)} », champ par champ, libellée « ${inspecte(e, `${pasDOps}/ops/0/label`).champs[2].valeur} », type d’attaque « ${choisi(e, `${pasDOps}/ops/0/attackKind`)} »`)
  await capturer('3606-m2a-1-op-typee')
  const opTypee = choisi(e, `${pasDOps}/ops/0/op`)
  await cliquerAuPanneau({ element: `bouton/${pasDOps}/ops/ajouter` })
  await waitFor(session, montre(`${pasDOps}/ops/1/op`))
  e = await editeur()
  await choisirALaListe(`${pasDOps}/ops/1/op`, inspecte(e, `${pasDOps}/ops/1/op`).valeurs.find((b) => b.jeu.args[2]?.op === 'condition').id, 'editeur.inspecteur', montre(`${pasDOps}/ops/1/id/id`))
  e = await editeur()
  await choisirALaListe(`${pasDOps}/ops/1/id/id`, inspecte(e, `${pasDOps}/ops/1/id/id`).valeurs.find((b) => b.jeu.args[2] === 'sonne').id, 'editeur.inspecteur')
  e = await editeur()
  noter(`le même pas d’effet, une seconde op « ${choisi(e, `${pasDOps}/ops/1/op`)} », champ par champ : l’État « ${choisi(e, `${pasDOps}/ops/1/id/id`)} » choisi à la liste du catalogue`)
  await capturer('3606-m2a2-1-etat')
  for (let n = 0; n < 3; n++) await cliquerAuPanneau({ element: 'bouton/annuler' })
  await cliquerPoint(...cases[`${tx},${ty}`])
  await waitFor(session, montre(`${pasDOps}/ops/0/op`))
  e = await editeur()
  assert.deepEqual([inspecte(e, `${pasDOps}/ops/1/op`), choisi(e, `${pasDOps}/ops/0/op`)], [undefined, opTypee], '« Annuler » trois fois, le déclencheur recliqué : la seconde op partie, l’op typée reste')
  await annulerJusquAuDeclencheur(carte, declencheur, 7)
}

/** Le flux d'un déclencheur : une transition, sa scène choisie parmi celles du projet ; tout annulé. */
export async function etapeDeLaTransition({ carte }, declencheur) {
  const rangDuPas = declencheur.avant.pas
  const pasDOps = `valeur/flow/etapes/${rangDuPas}/effet`
  await ajouterLePas('valeur/flow', rangDuPas, 'effet', `valeur/flow/etapes/${rangDuPas}/effet/flag`)
  let e = await editeur()
  await choisirALaListe(`${pasDOps}/type`, inspecte(e, `${pasDOps}/type`).valeurs.find((b) => b.jeu.args[2]?.type === 'transition').id, 'editeur.inspecteur', montre(`${pasDOps}/scene/id`))
  e = await editeur()
  const scenesOffertes = inspecte(e, `${pasDOps}/scene/id`).valeurs
  assert.equal(scenesOffertes.length, e.zones['editeur.scenes'].find((el) => el.id === 'scenes').valeurs.length, 'la scène de la transition se choisit parmi les scènes du projet, exactement')
  assert.equal(inspecte(e, `${pasDOps}/scene/id`).type, 'liste', 'la scène, choix parmi des entrées, se choisit en liste')
  await choisirALaListe(`${pasDOps}/scene/id`, scenesOffertes[0].id, 'editeur.inspecteur')
  e = await editeur()
  assert.equal(inspecte(e, `${pasDOps}/scene/id`).valeurs.find((b) => b.presse)?.jeu.args[2], scenesOffertes[0].jeu.args[2], 'la scène choisie est écrite')
  noter(`le flux du même déclencheur, un pas « ${choisi(e, `valeur/flow/etapes/${rangDuPas}/kind`)} » d’effet « ${choisi(e, `${pasDOps}/type`)} » : la scène choisie à la liste des ${scenesOffertes.length} scènes du projet, « ${choisi(e, `${pasDOps}/scene/id`)} »`)
  await capturer('3606-m2d-1-ref-locale')
  await annulerJusquAuDeclencheur(carte, declencheur, 4)
}

/** Les choix par variante d'un déclencheur : l'acteur de sa condition, le terme d'une op de son flux ; tout annulé. */
export async function etapeDesVariantes({ carte }, declencheur) {
  const rangDuPas = declencheur.avant.pas
  const pasDOps = `valeur/flow/etapes/${rangDuPas}/effet`
  let e = await editeur()
  await choisirALaListe('valeur/when/kind', inspecte(e, 'valeur/when/kind').valeurs.find((b) => b.jeu.args[2]?.kind === 'partyDead').id, 'editeur.inspecteur', montre('valeur/when/who/forme'))
  e = await editeur()
  const parEtat = inspecte(e, 'valeur/when/who/forme').valeurs.find((b) => b.jeu.args[2]?.etat !== undefined)
  await cliquerAuPanneau({ element: `bouton/${parEtat.id}` })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((el) => el.id === 'valeur/when/who/forme')?.valeurs.find((b) => b.id === '${parEtat.id}')?.presse === true`)
  e = await editeur()
  assert.deepEqual(inspecte(e, 'valeur/when/who/forme').valeurs.find((b) => b.presse)?.jeu.args[2], { etat: '' }, 'le héros désigné par un état, posé par le choix de sa variante')
  await ajouterLePas('valeur/flow', rangDuPas, 'effet', `valeur/flow/etapes/${rangDuPas}/effet/flag`)
  e = await editeur()
  await choisirALaListe(`${pasDOps}/type`, inspecte(e, `${pasDOps}/type`).valeurs.find((b) => b.jeu.args[2]?.type === 'ops').id, 'editeur.inspecteur', montre(`${pasDOps}/ops/ajouter`))
  await cliquerAuPanneau({ element: `bouton/${pasDOps}/ops/ajouter` })
  await waitFor(session, montre(`${pasDOps}/ops/0/op`))
  e = await editeur()
  await choisirALaListe(`${pasDOps}/ops/0/op`, inspecte(e, `${pasDOps}/ops/0/op`).valeurs.find((b) => b.jeu.args[2]?.op === 'navireMod').id, 'editeur.inspecteur', montre(`${pasDOps}/ops/0/jusqua/forme`))
  e = await editeur()
  const parJours = inspecte(e, `${pasDOps}/ops/0/jusqua/forme`).valeurs.find((b) => b.jeu.args[2]?.jours !== undefined)
  await cliquerAuPanneau({ element: `bouton/${parJours.id}` })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((el) => el.id === '${pasDOps}/ops/0/jusqua/forme')?.valeurs.find((b) => b.id === '${parJours.id}')?.presse === true`)
  e = await editeur()
  noter(`à l’inspecteur du déclencheur, la condition « ${choisi(e, 'valeur/when/kind')} » : son acteur, « ${choisi(e, 'valeur/when/who/forme')} », choisi par sa variante ; au flux, l’op « ${choisi(e, `${pasDOps}/ops/0/op`)} », jusqu’à « ${choisi(e, `${pasDOps}/ops/0/jusqua/forme`)} », choisi par sa variante`)
  await capturer('3606-m2e-1-variante-nommee')
  await annulerJusquAuDeclencheur(carte, declencheur, 8)
}

/** Le flux d'un déclencheur : l'adresse d'une prose, désignée par des choix seuls, son empreinte jamais offerte ; tout annulé. */
export async function etapeDUneProse({ carte }, declencheur) {
  const rangDuPas = declencheur.avant.pas
  const pasDOps = `valeur/flow/etapes/${rangDuPas}/effet`
  await ajouterLePas('valeur/flow', rangDuPas, 'effet', `valeur/flow/etapes/${rangDuPas}/effet/flag`)
  let e = await editeur()
  const adresse = `${pasDOps}/descRef`
  await choisirALaListe(`${pasDOps}/type`, inspecte(e, `${pasDOps}/type`).valeurs.find((b) => b.jeu.args[2]?.type === 'journal').id, 'editeur.inspecteur', montre(`${adresse}/ajouter`))
  const ligneDeLAdresse = `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((el) => el.id === '${adresse}/etat')?.texte ?? ''`
  await choisirAuChamp(`${adresse}/ajouter`, (v) => v.book === 'livre-de-base', montre(`${adresse}/ch`))
  await choisirAuChamp(`${adresse}/ch`, (v) => v === '64', `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((el) => el.id === '${adresse}/ch')?.valeurs.find((b) => b.presse)?.jeu.args[2] === '64'`)
  await waitFor(session, `(globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((el) => el.id === '${adresse}/parts/ajouter')?.valeurs ?? []).some((b) => b.jeu.args[2]?.kind === 'cellule')`, { timeoutMs: 30000 })
  await choisirAuChamp(`${adresse}/parts/ajouter`, (v) => v.kind === 'cellule', montre(`${adresse}/parts/0/row`))
  e = await editeur()
  const ligneVoulue = inspecte(e, `${adresse}/parts/0/row`).valeurs.find((b) => !b.presse && b.refus === null)
  await choisirAuChamp(`${adresse}/parts/0/row`, (v) => v === ligneVoulue.jeu.args[2], `(${ligneDeLAdresse}).startsWith('Passage : ') && globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((el) => el.id === '${adresse}/parts/0/row')?.valeurs.find((b) => b.presse)?.libelle === ${JSON.stringify(ligneVoulue.libelle)}`)
  e = await editeur()
  assert.ok(!e.zones['editeur.inspecteur'].some((el) => el.id.startsWith(`${adresse}/parts/0/sum`)), 'l’empreinte du fragment n’est jamais offerte')
  noter(`le flux du même déclencheur, un pas d’effet « ${choisi(e, `${pasDOps}/type`)} » : son adresse de prose, livre « ${choisi(e, `${adresse}/book`)} », chapitre « ${choisi(e, `${adresse}/ch`)} » chargé à la demande, une cellule ajoutée, la ligne « ${choisi(e, `${adresse}/parts/0/row`)} » à la colonne « ${choisi(e, `${adresse}/parts/0/col`)} » : ${inspecte(e, `${adresse}/etat`).texte}`)
  await capturer('3606-m2g-1-cellule')
  await annulerJusquAuDeclencheur(carte, declencheur, 7)
}
