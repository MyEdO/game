// LES ÉTAPES DE L'ÉDITEUR SUR UN PERSONNAGE, UN DÉCOR À ACTION ET UN NAVIRE, onglet par onglet de leur inspecteur.
import {
  ajouterLePas,
  caseLibre,
  casesDe,
  choisirALaListe,
  cliquerAuPanneau,
  duCentre,
  ecrireAuFlux,
  editeur,
  idDeLaValeur,
  idDeLaVariante,
  inspecte,
  montre,
  racineDuDepot,
  taper,
} from './panneau.mjs'
import { capturer, cliquerPoint } from '../../pilotage/gestes.mjs'
import { noter, session, waitFor } from '../../pilotage/seance.mjs'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'

/** L'outil Personnage : une fiche posée ; à l'onglet Combat, son rôle, un Facultatif et ses caractéristiques tirées. */
export async function etapeDUnPersonnage({ carte }, [zx, zy]) {
  const { cases } = carte
  await cliquerAuPanneau({ element: 'bouton/outil/personnage' })
  const fiche = 'griffon-zoo-imperial'
  await choisirALaListe('fiches', `personnage/${fiche}`)
  await cliquerPoint(...cases[`${zx},${zy}`])
  await waitFor(session, montre('valeur/combat/ajouter'))
  await cliquerAuPanneau('Combat')
  await cliquerAuPanneau({ element: 'bouton/valeur/combat/ajouter' })
  await waitFor(session, montre('valeur/combat/optionals/ajouter'))
  await cliquerAuPanneau({ element: 'bouton/valeur/combat/optionals/ajouter' })
  await waitFor(session, montre('valeur/combat/optionals/0/id'))
  let e = await editeur()
  const facultatifs = JSON.parse(readFileSync(join(racineDuDepot, 'src/data/creatures.json'), 'utf8')).find((c) => c.id === fiche).optionals.flatMap((o) => (o.id ? [o.id] : []))
  const premierTrait = inspecte(e, 'valeur/combat/optionals/0/id').valeurs[0]
  assert.ok(facultatifs.includes(premierTrait.jeu.args[2]), `le premier Trait offert, ${premierTrait.libelle}, est un Facultatif de la fiche : ${facultatifs.join(', ')}`)
  const tirees = idDeLaValeur(e, 'valeur/combat/randomChars', true)
  await cliquerAuPanneau({ element: `bouton/${tirees}` })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((el) => el.id === 'valeur/combat/randomChars')?.valeurs.find((b) => b.id === '${tirees}')?.presse === true`)
  e = await editeur()
  noter(`outil Personnage, ${e.zones['editeur.pointee'].find((l) => l.id === 'entite').texte} ; onglet Combat, « Ajouter : rôle au combat », « Ajouter : options » : premier Trait offert « ${premierTrait.libelle} » ; « ${inspecte(e, 'valeur/combat/randomChars').libelle} » : ${inspecte(e, 'valeur/combat/randomChars').valeurs.find((b) => b.presse).libelle}`)
  await capturer('3606-m1a-1-combat')
}

/** L'onglet Combat du personnage choisi : un profil neuf, ses Caractéristiques à écrire. */
export async function etapeDuProfil() {
  let e = await editeur()
  const ajoutDuProfil = inspecte(e, 'valeur/statblock/ajouter')
  const profilNeuf = ajoutDuProfil.valeurs[0]
  await cliquerAuPanneau({ element: `bouton/${profilNeuf.id}` })
  await waitFor(session, montre('valeur/statblock/char/force'))
  e = await editeur()
  noter(`onglet Combat, « ${ajoutDuProfil.libelle} », « ${profilNeuf.libelle} » : ${e.zones['editeur.inspecteur'].filter((l) => l.id.startsWith('valeur/statblock/char/') && l.type === 'formulaire').length} Caractéristiques à écrire`)
  await capturer('3606-m1b-1-profil')
}

/** L'onglet Apparence du personnage choisi : une peau, le sexe. */
export async function etapeDeLApparence() {
  await cliquerAuPanneau('Apparence')
  await cliquerAuPanneau({ element: 'bouton/valeur/appearance/ajouter' })
  await waitFor(session, montre('valeur/appearance/couleurs/ajouter'))
  await cliquerAuPanneau({ element: 'bouton/valeur/appearance/couleurs/ajouter' })
  await waitFor(session, montre('valeur/appearance/couleurs/peau/ajouter'))
  await cliquerAuPanneau({ element: 'bouton/valeur/appearance/couleurs/peau/ajouter' })
  await waitFor(session, montre('valeur/appearance/couleurs/peau/id'))
  let e = await editeur()
  const feminin = idDeLaValeur(e, 'valeur/appearance/sex', 'F')
  await cliquerAuPanneau({ element: `bouton/${feminin}` })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((el) => el.id === 'valeur/appearance/sex')?.valeurs.find((b) => b.id === '${feminin}')?.presse === true`)
  e = await editeur()
  noter(`onglet Apparence, « Ajouter : apparence », « Ajouter : couleurs », « Ajouter : Peau » : ${inspecte(e, 'valeur/appearance/couleurs/peau/id').valeurs.find((b) => b.presse).libelle} ; sexe ${inspecte(e, 'valeur/appearance/sex').valeurs.find((b) => b.presse).libelle}`)
  await capturer('3606-m1c-1-apparence')
}

/** L'onglet Rôles du personnage choisi : marchand, joueur de taverne, veilleur de malades. */
export async function etapeDesRoles() {
  await cliquerAuPanneau('Rôles')
  await cliquerAuPanneau({ element: 'bouton/valeur/merchant/ajouter' })
  await waitFor(session, montre('valeur/merchant/settlement'))
  let e = await editeur()
  const cite = idDeLaValeur(e, 'valeur/merchant/settlement', 'cite')
  await cliquerAuPanneau({ element: `bouton/${cite}` })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((el) => el.id === 'valeur/merchant/settlement')?.valeurs.find((b) => b.id === '${cite}')?.presse === true`)
  await cliquerAuPanneau({ element: 'bouton/valeur/tavernGame/ajouter' })
  await waitFor(session, montre('valeur/tavernGame/stakeBrass'))
  await cliquerAuPanneau({ element: 'bouton/valeur/veilleLesMalades/true' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((el) => el.id === 'valeur/veilleLesMalades')?.valeurs.find((b) => b.id === 'valeur/veilleLesMalades/true')?.presse === true`)
  e = await editeur()
  const presse = (id) => inspecte(e, id).valeurs.find((b) => b.presse).libelle
  assert.equal(presse('valeur/merchant/settlement'), 'cité', 'la localité choisie se lit par son nom, pas par sa valeur « cite »')
  noter(`onglet Rôles, « Ajouter : marchand », localité « ${presse('valeur/merchant/settlement')} » : archétype « ${presse('valeur/merchant/merchantArchetype/id')} » ; « Ajouter : jeu de taverne » : « ${presse('valeur/tavernGame/id')} » ; veille les malades : « ${presse('valeur/veilleLesMalades')} »`)
  await capturer('3606-m1d-1-marchand')
  await cliquerAuPanneau({ element: 'bouton/valeur/veilleLesMalades/aucune' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((el) => el.id === 'valeur/veilleLesMalades/aucune')?.presse === true`)
  await cliquerAuPanneau('Identité')
}

/** L'onglet Rôles d'un décor : une action ajoutée, identifiée, libellée, consommée. Son rang. */
export async function etapeDUneAction({ carte }, [dx, dy]) {
  const { cases } = carte
  await cliquerAuPanneau({ element: 'bouton/outil/select' })
  await cliquerPoint(...cases[`${dx},${dy}`])
  await waitFor(session, `${montre('valeur/usable/ajouter')} || ${montre('valeur/usable/actions/ajouter')}`)
  await cliquerAuPanneau('Rôles')
  let e = await editeur()
  const rang = e.zones['editeur.inspecteur'].filter((el) => el.id.startsWith('identifier/action/')).length
  const [actionNeuve] = (inspecte(e, 'valeur/usable/ajouter') ?? inspecte(e, 'valeur/usable/actions/ajouter')).valeurs
  await cliquerAuPanneau({ element: `bouton/${actionNeuve.id}` })
  await waitFor(session, montre(`identifier/action/${actionNeuve.libelle}`))
  await taper(`saisieTexte/identifier/action/${actionNeuve.libelle}/id`, 'coffre')
  await cliquerAuPanneau({ element: `formulaire/identifier/action/${actionNeuve.libelle}` })
  await waitFor(session, montre('identifier/action/coffre'))
  await taper(`saisieTexte/valeur/usable/actions/${rang}/label/valeur`, 'Ouvrir')
  await cliquerAuPanneau({ element: `formulaire/valeur/usable/actions/${rang}/label` })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((el) => el.id === 'valeur/usable/actions/${rang}/label')?.champs[2].valeur === 'Ouvrir'`)
  e = await editeur()
  const consommer = idDeLaValeur(e, `valeur/usable/actions/${rang}/consume`, true)
  await cliquerAuPanneau({ element: `bouton/${consommer}` })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((el) => el.id === 'valeur/usable/actions/${rang}/consume')?.valeurs.find((b) => b.id === '${consommer}')?.presse === true`)
  noter(`un clic sur le décor « Comptoir », onglet Rôles, « Ajouter » : l’action « ${actionNeuve.libelle} », identifiée « coffre », libellée « Ouvrir », consommée`)
  await capturer('3606-m1e-1-actions')
  return rang
}

/** L'outil Navire : une barge posée, un poste, sa pièce et ses munitions, puis retirée. */
export async function etapeDUnNavire({ carte }) {
  const { cases } = carte
  await cliquerAuPanneau('Identité')
  await cliquerAuPanneau({ element: 'bouton/outil/navire' })
  await choisirALaListe('navires', 'navire/barge-fluviale')
  const [qx, qy] = casesDe(carte).filter(caseLibre(carte, await editeur())).sort(duCentre(carte))[0]
  await cliquerPoint(...cases[`${qx},${qy}`])
  await waitFor(session, montre('valeur/postes/ajouter'))
  await cliquerAuPanneau('Combat')
  let e = await editeur()
  const [premierEngin] = inspecte(e, 'valeur/postes/ajouter').valeurs
  await choisirALaListe('valeur/postes/ajouter', premierEngin.id, 'editeur.inspecteur', montre('valeur/postes/0/engin/id'))
  e = await editeur()
  const piece = inspecte(e, 'valeur/postes/0/engin/id').valeurs.find((b) => b.jeu.args[2] === 'canon-moyen')
  await choisirALaListe('valeur/postes/0/engin/id', piece.id, 'editeur.inspecteur')
  await waitFor(session, montre('valeur/postes/0/munitions/ajouter'))
  e = await editeur()
  const pieceChoisie = inspecte(e, 'valeur/postes/0/engin/id').valeurs.find((b) => b.presse).libelle
  const ajouterAuCoffre = inspecte(e, 'valeur/postes/0/munitions/ajouter').libelle
  await cliquerAuPanneau({ element: 'bouton/valeur/postes/0/munitions/ajouter' })
  await waitFor(session, montre('valeur/postes/0/munitions/boulet-et-poudre'))
  await cliquerAuPanneau({ element: 'formulaire/valeur/postes/0/munitions/boulet-et-poudre' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((el) => el.id === 'valeur/postes/0/munitions/boulet-et-poudre')?.champs[2].valeur === 1`)
  e = await editeur()
  noter(`outil Navire, la barge posée sur la case ${qx}, ${qy} ; onglet Combat, « ${inspecte(e, 'valeur/postes/ajouter').libelle} » : « ${premierEngin.libelle} », puis la pièce « ${pieceChoisie} » ; « ${ajouterAuCoffre} », une munition « ${inspecte(e, 'valeur/postes/0/munitions/boulet-et-poudre').champs[2].libelle} » au coffre, quantité ${inspecte(e, 'valeur/postes/0/munitions/boulet-et-poudre').champs[2].valeur}`)
  await capturer('3606-m1f-1-postes')
  await cliquerAuPanneau('Identité')
  await cliquerAuPanneau({ element: 'bouton/entite/supprimer' })
  await waitFor(session, '!(globalThis.wfrpEcran?.editeur?.surcouche.reperes ?? []).some((r) => r.choisi)')
}

/** Le flux de l'action `rang` d'un décor : un pas d'effet, puis un pas sous condition. */
export async function etapeDUnFlux({ carte }, [dx, dy], rang) {
  const { cases } = carte
  await cliquerAuPanneau({ element: 'bouton/outil/select' })
  await cliquerPoint(...cases[`${dx},${dy}`])
  const flux = `valeur/usable/actions/${rang}/flow`
  await waitFor(session, montre(`${flux}/kind`))
  await cliquerAuPanneau('Rôles')
  await ajouterLePas(flux, 0, 'effet', `${flux}/etapes/0/effet/flag`)
  await ecrireAuFlux(flux, 'etapes/0/effet/flag', 'coffre')
  await ajouterLePas(flux, 1, 'si', `${flux}/etapes/1/condition/kind`)
  let e = await editeur()
  await choisirALaListe(`${flux}/etapes/1/condition/kind`, idDeLaVariante(e, `${flux}/etapes/1/condition/kind`, 'flag'), 'editeur.inspecteur', montre(`${flux}/etapes/1/condition/expr`))
  await ecrireAuFlux(flux, 'etapes/1/condition/expr', 'coffre')
  e = await editeur()
  const branche = (id) => inspecte(e, id).valeurs.find((b) => b.presse).libelle
  noter(`un clic sur le décor « Comptoir », onglet Rôles, le flux de l’action « coffre » : « ${branche(`${flux}/kind`)} » ; « ${inspecte(e, `${flux}/etapes/ajouter`).libelle} » : un pas « ${branche(`${flux}/etapes/0/kind`)} », effet « ${branche(`${flux}/etapes/0/effet/type`)} » sur l’indicateur « coffre », puis un pas « ${branche(`${flux}/etapes/1/kind`)} », condition « ${branche(`${flux}/etapes/1/condition/kind`)} » « coffre »`)
  await capturer('3606-m2b-1-flux')
}

/** L'onglet Identité du personnage : une entrée de fiche couverte ; le personnage retiré. */
export async function etapeDeLIdentite({ carte }, [zx, zy]) {
  const { cases } = carte
  await cliquerPoint(...cases[`${zx},${zy}`])
  await waitFor(session, montre('valeur/merchant/settlement'))
  const e = await editeur()
  await cliquerAuPanneau('Identité')
  const entree = inspecte(e, 'entite/couvre/ajouter').valeurs[0]
  await choisirALaListe('entite/couvre/ajouter', entree.id, 'editeur.inspecteur', montre(`entite/couvre/${entree.jeu.edition.patch.couvre[0]}`))
  noter(`onglet Identité, « Couvrir une entrée de fiche » : ${(await editeur()).zones['editeur.inspecteur'].find((l) => l.id === `entite/couvre/${entree.jeu.edition.patch.couvre[0]}`).texte}`)
  await capturer('3606-m1a-2-identite')
  await cliquerAuPanneau({ element: 'bouton/entite/supprimer' })
  await waitFor(session, '!(globalThis.wfrpEcran?.editeur?.surcouche.reperes ?? []).some((r) => r.choisi)')
}
