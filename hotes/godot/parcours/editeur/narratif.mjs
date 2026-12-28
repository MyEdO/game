// LES ÉTAPES DE L'ÉDITEUR SUR LE NARRATIF : ses dialogues, ses rencontres, ses affaires, ses objets. #3606
import { boutonDeLEditeur, choisirALaListe, choisirAuChamp, cliquerAuPanneau, editeur, inspecte, montre, taper } from './panneau.mjs'
import { noter, session, waitFor } from '../../pilotage/seance.mjs'
import assert from 'node:assert/strict'
import { capturer } from '../../pilotage/gestes.mjs'

/** Les identifiants que la zone Logique de l'éditeur publié `ed` liste pour la sorte `sorte`. */
const listeDe = (ed, sorte) => (ed.zones['editeur.logique'].find((el) => el.id === `logique/${sorte}/liste`)?.valeurs ?? []).map((b) => b.id.slice(`logique/${sorte}/`.length))
/** L'expression de la page vraie quand la zone Logique liste `n` porteurs de la sorte `sorte`. */
const listeLongue = (sorte, n) => `(globalThis.wfrpEcran?.editeur?.zones['editeur.logique'].find((el) => el.id === 'logique/${sorte}/liste')?.valeurs ?? []).length === ${n}`
/** Le narratif tel que l'auteur le voit sans sélection : les comptes de la zone Logique et le titre de l'ouverture. */
const narratifVu = (ed) => JSON.stringify([ed.zones['editeur.logique'].filter((el) => el.type === 'ligne').map((el) => el.texte), inspecte(ed, 'valeur/ouverture/titre')?.champs.map((c) => c.valeur) ?? null])
/** Le narratif (#3606 M6) : ouvert au menu Fichier, son ouverture à l'inspecteur ; « Ajouter un indice » refusé
 *  sans affaire, dit ; une affaire ajoutée, son titre écrit ; un indice, un stade ajouté, identifié, le premier retiré,
 *  le dernier refusé, dit ; un état, sa forme changée ; un écart par la liste des entrées libres, son motif vide relevé
 *  par la validation, dont « Y aller », depuis la scène, rouvre le narratif sur lui ; « Annuler » jusqu'au narratif
 *  d'avant ; la scène rendue. L'ouverture, retirée puis ajoutée, d'abord : son bouton s'amène par la molette par-dessus
 *  le pitch de l'ouverture. */
export async function etapeDuNarratif() {
  const titre = (await editeur()).zones['editeur.titre'][0].texte
  await cliquerAuPanneau({ element: 'bouton/document/narratif' })
  await waitFor(session, `(globalThis.wfrpEcran?.editeur?.zones['editeur.logique'] ?? []).some((el) => el.id === 'logique/affaires') && ${montre('valeur/ouverture/retirer')}`)
  let ed = await editeur()
  const avant = narratifVu(ed)
  noter(`menu Fichier, « ${boutonDeLEditeur(ed, 'document/narratif').libelle} » : ${ed.zones['editeur.logique'].filter((el) => el.type === 'ligne').map((el) => el.texte).join(', ')}`)
  await cliquerAuPanneau({ element: 'bouton/valeur/ouverture/retirer' })
  await waitFor(session, `!${montre('valeur/ouverture/retirer')} && ${montre('valeur/ouverture/ajouter')}`)
  await cliquerAuPanneau({ element: 'bouton/valeur/ouverture/ajouter' })
  await waitFor(session, montre('valeur/ouverture/retirer'))
  noter(`« ${boutonDeLEditeur(ed, 'valeur/ouverture/retirer').libelle} », amené par la molette par-dessus le pitch de l’ouverture, puis « Ajouter » : l’ouverture neuve`)
  const affaires = listeDe(ed, 'affaires')
  const refusDeLIndice = boutonDeLEditeur(ed, 'logique/indices/ajouter').refus
  assert.equal(refusDeLIndice, affaires.length ? null : 'Créez d’abord une affaire.', `« Ajouter un indice » refusé sans affaire, et seulement sans elle (${affaires.length} affaire(s)) : ${refusDeLIndice}`)
  await cliquerAuPanneau({ element: 'bouton/logique/affaires/ajouter' })
  await waitFor(session, listeLongue('affaires', affaires.length + 1))
  ed = await editeur()
  const affaire = listeDe(ed, 'affaires').find((id) => !affaires.includes(id))
  assert.equal(inspecte(ed, 'nommer')?.champs[0].valeur, affaire, `l’affaire ajoutée est choisie, à son nom : ${affaire}`)
  await taper('saisieTexte/valeur/titre/valeur', 'Heritage')
  await cliquerAuPanneau({ element: 'formulaire/valeur/titre' })
  await waitFor(session, `(globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((el) => el.id === 'valeur/titre')?.champs ?? []).some((c) => c.valeur === 'Heritage')`)
  ed = await editeur()
  assert.equal(boutonDeLEditeur(ed, 'logique/indices/ajouter').refus, null, '« Ajouter un indice » offert, une affaire au narratif')
  noter(`« Ajouter un indice » sans affaire : ${refusDeLIndice ?? `offert, ${affaires.length} affaire(s) au narratif`} ; « ${boutonDeLEditeur(ed, 'logique/affaires/ajouter').libelle} » : ${affaire}, son titre écrit : « Heritage »`)
  await capturer('3606-m6-2-affaire')
  const indices = listeDe(ed, 'indices')
  await cliquerAuPanneau({ element: 'bouton/logique/indices/ajouter' })
  await waitFor(session, `${listeLongue('indices', indices.length + 1)} && ${montre('valeur/stades/ajouter')}`)
  await cliquerAuPanneau({ element: 'bouton/valeur/stades/ajouter' })
  await waitFor(session, montre('identifier/stade/stade-2'))
  await taper('saisieTexte/identifier/stade/stade-2/id', 'releve')
  await cliquerAuPanneau({ element: 'formulaire/identifier/stade/stade-2' })
  await waitFor(session, `${montre('identifier/stade/releve')} && !${montre('identifier/stade/stade-2')}`)
  await cliquerAuPanneau({ element: 'bouton/stade/stade-1/supprimer' })
  await waitFor(session, `!${montre('identifier/stade/stade-1')}`)
  ed = await editeur()
  const dernier = boutonDeLEditeur(ed, 'stade/releve/supprimer')?.refus
  assert.equal(dernier, 'Un indice garde au moins un stade.', `le dernier stade ne se retire pas, dit : ${dernier}`)
  noter(`« Ajouter un indice » : ${listeDe(ed, 'indices').find((id) => !indices.includes(id))} ; « ${boutonDeLEditeur(ed, 'valeur/stades/ajouter').libelle} » : stade-2, identifié « releve » ; « Supprimer le stade » stade-1 ; le dernier refusé : ${dernier}`)
  await capturer('3606-m6-3-stades')
  await cliquerAuPanneau({ element: 'bouton/logique/etats/ajouter' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((el) => el.id === 'etat/forme')?.valeurs.find((b) => b.presse)?.id === 'etat/forme/heros'`)
  await cliquerAuPanneau({ element: 'bouton/etat/forme/enum' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((el) => el.id === 'etat/forme')?.valeurs.find((b) => b.presse)?.id === 'etat/forme/enum' && ${montre('identifier/valeur/valeur-1')}`)
  ed = await editeur()
  noter(`« ${boutonDeLEditeur(ed, 'logique/etats/ajouter').libelle} » : forme « ${boutonDeLEditeur(ed, 'etat/forme/heros').libelle} » ; « ${boutonDeLEditeur(ed, 'etat/forme/enum').libelle} » pressé : sa valeur neuve valeur-1 à l’inspecteur`)
  await capturer('3606-m6-4-forme')
  const ecarts = listeDe(ed, 'ecart')
  const [entree] = ed.zones['editeur.logique'].find((el) => el.id === 'logique/ecart/ajouter').valeurs
  await choisirALaListe('logique/ecart/ajouter', entree.id, 'editeur.logique', listeLongue('ecart', ecarts.length + 1))
  ed = await editeur()
  const ecarte = listeDe(ed, 'ecart').find((id) => !ecarts.includes(id))
  assert.ok(ecarte === entree.id.slice('logique/ecart/ajouter/'.length) && boutonDeLEditeur(ed, `logique/ecart/${ecarte}`)?.presse && !boutonDeLEditeur(ed, entree.id), `l’entrée choisie à la liste est écartée, choisie, et ne s’offre plus : ${ecarte}`)
  noter(`« ${ed.zones['editeur.logique'].find((el) => el.id === 'logique/ecart/ajouter')?.libelle} », « ${entree.libelle} » choisie à la liste : ${ed.zones['editeur.logique'].find((el) => el.id === 'logique/ecart').texte}`)
  await capturer('3606-m6-5-ecart')
  const releves = ed.zones['editeur.validation'].filter((el) => el.type === 'ligne' && /^validation\/\d+$/.test(el.id))
  const fauteDeLEcart = releves.find((l) => l.texte.includes(ecarte) && l.texte.includes('motif vide'))
  assert.ok(fauteDeLEcart && boutonDeLEditeur(ed, `${fauteDeLEcart.id}/aller`), `l’écart au motif vide relevé par la validation avant l’enregistrement, « Y aller » offert : ${JSON.stringify(releves.map((l) => l.texte))}`)
  await cliquerAuPanneau({ element: 'bouton/document/scene' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.titre'][0]?.texte === ${JSON.stringify(titre)}`)
  await cliquerAuPanneau({ element: `bouton/${fauteDeLEcart.id}/aller` })
  await waitFor(session, `${listeLongue('ecart', ecarts.length + 1)} && (globalThis.wfrpEcran?.editeur?.zones['editeur.logique'].find((el) => el.id === 'logique/ecart/liste')?.valeurs ?? []).some((b) => b.id === ${JSON.stringify(`logique/ecart/${ecarte}`)} && b.presse)`)
  ed = await editeur()
  assert.equal(boutonDeLEditeur(ed, 'document/narratif')?.presse, true, '« Y aller » ouvre le narratif')
  noter(`validation : « ${fauteDeLEcart.texte} » ; menu Fichier, « Scène », puis « Y aller » : le narratif ouvert, l’écart ${ecarte} choisi`)
  await capturer('3606-m6-6-faute')
  let annulations = 0
  for (ed = await editeur(); narratifVu(ed) !== avant; ed = await editeur()) {
    assert.ok(annulations < 20, `« Annuler » rend le narratif d’avant en moins de 20 fois : ${narratifVu(ed)}`)
    await cliquerAuPanneau({ element: 'bouton/annuler' })
    annulations++
  }
  noter(`« Annuler » ${annulations} fois : ${ed.zones['editeur.logique'].filter((el) => el.type === 'ligne').map((el) => el.texte).join(', ')}`)
  await cliquerAuPanneau({ element: 'bouton/document/scene' })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.titre'][0]?.texte === ${JSON.stringify(titre)}`)
  noter(`menu Fichier, « ${boutonDeLEditeur(await editeur(), 'document/scene').libelle} » : ${titre}`)
}
/** Un objet du narratif (#4171) : ajouté, son libellé et sa catégorie écrits, renommé ; choisi parmi les objets
 *  qu'offre le don d'un Effet « Donner un objet » du déclencheur de la scène, renommé encore, le don le suit ;
 *  « Supprimer » refusé, la scène dite ; le don rendu à une séquence, l'objet retiré, une annulation le rend ;
 *  « Annuler » jusqu'au narratif d'avant ; la scène rendue. */
export async function etapeDeLObjet() {
  const titre = (await editeur()).zones['editeur.titre'][0].texte
  const ouvrirLeNarratif = async () => {
    await cliquerAuPanneau({ element: 'bouton/document/narratif' })
    await waitFor(session, `(globalThis.wfrpEcran?.editeur?.zones['editeur.logique'] ?? []).some((el) => el.id === 'logique/objets')`)
  }
  const revenirALaSceneEditee = async () => {
    await cliquerAuPanneau({ element: 'bouton/document/scene' })
    await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.titre'][0]?.texte === ${JSON.stringify(titre)} && !(globalThis.wfrpEcran.editeur.zones['editeur.logique'] ?? []).some((el) => el.id === 'logique/objets')`)
  }
  /** L'objet `id` choisi à la zone Logique du narratif, à son inspecteur. */
  const choisirLObjet = async (id) => {
    await choisirALaListe('logique/objets/liste', `logique/objets/${id}`, 'editeur.logique')
    await waitFor(session, `${montre('valeur/categorie')} && globalThis.wfrpEcran.editeur.zones['editeur.inspecteur'].find((el) => el.id === 'nommer')?.champs[0].valeur === '${id}'`)
  }
  /** Le déclencheur `id` choisi à la zone Logique de la scène, à son inspecteur. */
  const choisirLeDeclencheur = async (id) => {
    await choisirALaListe('logique/declencheur/liste', id, 'editeur.logique')
    await waitFor(session, montre('valeur/flow/kind'))
  }
  const compte = (ed) => ed.zones['editeur.logique'].find((el) => el.id === 'logique/objets').texte
  /** L'expression de la page vraie quand la zone Logique liste l'objet `id`. */
  const objetALaListe = (id) => `(globalThis.wfrpEcran?.editeur?.zones['editeur.logique'].find((el) => el.id === 'logique/objets/liste')?.valeurs ?? []).some((b) => b.id === 'logique/objets/${id}')`
  /** L'expression de la page de l'objet que donne l'Effet inspecté. */
  const objetDuDon = 'valeur/flow/effet/objet/id'
  const donne = `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((el) => el.id === '${objetDuDon}')?.valeurs.find((b) => b.presse)?.jeu.args[2]`
  const renommer = async (de, vers) => {
    await taper('saisieTexte/nommer/nom', vers)
    await cliquerAuPanneau({ element: 'formulaire/nommer' })
    await waitFor(session, `${objetALaListe(vers)} && !${objetALaListe(de)}`)
  }
  await ouvrirLeNarratif()
  let ed = await editeur()
  const avant = narratifVu(ed)
  const objets = listeDe(ed, 'objets')
  await cliquerAuPanneau({ element: 'bouton/logique/objets/ajouter' })
  await waitFor(session, `${listeLongue('objets', objets.length + 1)} && ${montre('valeur/categorie')}`)
  ed = await editeur()
  const objet = listeDe(ed, 'objets').find((id) => !objets.includes(id))
  assert.ok(compte(ed) === `Objets (${objets.length + 1})` && boutonDeLEditeur(ed, `logique/objets/${objet}`)?.presse && inspecte(ed, 'nommer')?.champs[0].valeur === objet, `« Ajouter un objet » : l’objet neuf compté, choisi, à son inspecteur : ${compte(ed)}, ${objet}`)
  await taper('saisieTexte/valeur/label/valeur', 'Lanterne')
  await cliquerAuPanneau({ element: 'formulaire/valeur/label' })
  await waitFor(session, `(globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((el) => el.id === 'valeur/label')?.champs ?? []).some((c) => c.valeur === 'Lanterne')`)
  await choisirAuChamp('valeur/categorie', (v) => v === 'ammunition', `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((el) => el.id === 'valeur/categorie')?.valeurs.find((b) => b.presse)?.jeu.args[2] === 'ammunition'`)
  await renommer(objet, 'lumignon')
  ed = await editeur()
  noter(`menu Fichier, « Narratif », « ${boutonDeLEditeur(ed, 'logique/objets/ajouter').libelle} » : ${objet}, ${compte(ed)} ; son libellé écrit : « Lanterne », sa catégorie : « ${inspecte(ed, 'valeur/categorie').valeurs.find((b) => b.presse).libelle} », renommé « lumignon »`)
  await capturer('4171-l4-1-objet')
  await revenirALaSceneEditee()
  ed = await editeur()
  const [declencheur] = ed.zones['editeur.logique'].find((el) => el.id === 'logique/declencheur/liste').valeurs
  await choisirLeDeclencheur(declencheur.id)
  await choisirAuChamp('valeur/flow/kind', (v) => v?.kind === 'effet', montre('valeur/flow/effet/type'))
  const ajoutDuDon = 'valeur/flow/effet/objet/ajouter'
  await choisirAuChamp('valeur/flow/effet/type', (v) => v?.type === 'giveTrapping', montre(ajoutDuDon))
  await cliquerAuPanneau({ element: `bouton/${ajoutDuDon}` })
  await waitFor(session, montre(objetDuDon))
  ed = await editeur()
  const objetsOfferts = inspecte(ed, objetDuDon).valeurs
  const offert = objetsOfferts.find((b) => b.jeu.args[2] === 'lumignon')
  assert.ok(offert, `le don de l’Effet « Donner un objet » offre l’objet de campagne : ${objetsOfferts.slice(-3).map((b) => b.libelle).join(', ')}`)
  await choisirAuChamp(objetDuDon, (v) => v === 'lumignon', `${donne} === 'lumignon'`)
  noter(`menu Fichier, « Scène », le déclencheur ${declencheur.libelle} choisi à la zone Logique, son flux « Effet », « ${inspecte(ed, 'valeur/flow/effet/type').valeurs.find((b) => b.presse).libelle} », l’objet « ${offert.libelle} » choisi parmi ${objetsOfferts.length} offerts`)
  await ouvrirLeNarratif()
  await choisirLObjet('lumignon')
  await renommer('lumignon', 'falot')
  ed = await editeur()
  const refus = boutonDeLEditeur(ed, 'objets/supprimer')?.refus
  assert.ok(refus?.includes(`scène « ${titre} »`), `« Supprimer » refusé tant que le don du déclencheur désigne l’objet, la scène dite : ${refus}`)
  noter(`menu Fichier, « Narratif », « lumignon » renommé « falot » ; « Supprimer » refusé : ${refus}`)
  await revenirALaSceneEditee()
  await choisirLeDeclencheur(declencheur.id)
  await waitFor(session, `${donne} === 'falot'`)
  await choisirAuChamp('valeur/flow/kind', (v) => v?.kind === 'sequence', `!${montre(objetDuDon)}`)
  noter(`menu Fichier, « Scène », le déclencheur ${declencheur.libelle} : son don désigne « falot » ; son flux rendu à « ${inspecte(await editeur(), 'valeur/flow/kind').valeurs.find((b) => b.presse).libelle} »`)
  await ouvrirLeNarratif()
  await choisirLObjet('falot')
  assert.equal(boutonDeLEditeur(await editeur(), 'objets/supprimer')?.refus, null, '« Supprimer » offert, l’objet sans référence')
  await cliquerAuPanneau({ element: 'bouton/objets/supprimer' })
  await waitFor(session, `${listeLongue('objets', objets.length)} && !${objetALaListe('falot')}`)
  const retire = compte(await editeur())
  await cliquerAuPanneau({ element: 'bouton/annuler' })
  await waitFor(session, objetALaListe('falot'))
  ed = await editeur()
  assert.equal(compte(ed), `Objets (${objets.length + 1})`, '« Annuler » rend l’objet retiré')
  noter(`« Supprimer » : ${retire} ; « Annuler » : ${compte(ed)}, « falot » rendu`)
  let annulations = 0
  for (; narratifVu(ed) !== avant; ed = await editeur()) {
    assert.ok(annulations < 20, `« Annuler » rend le narratif d’avant en moins de 20 fois : ${narratifVu(ed)}`)
    await cliquerAuPanneau({ element: 'bouton/annuler' })
    annulations++
  }
  noter(`« Annuler » ${annulations} fois : ${compte(ed)}`)
  await revenirALaSceneEditee()
  noter(`menu Fichier, « ${boutonDeLEditeur(await editeur(), 'document/scene').libelle} » : ${titre}`)
}

/** Un dialogue ajouté à la zone Logique, son nœud de départ choisi et identifié, puis supprimé. */
export async function etapeDUnDialogue() {
  await cliquerAuPanneau({ element: 'bouton/logique/dialogue/ajouter' })
  await waitFor(session, montre('dialogue/noeud/n1'))
  let e = await editeur()
  const dialogue = inspecte(e, 'nommer').champs[0].valeur
  assert.equal(boutonDeLEditeur(e, `logique/dialogue/${dialogue}`)?.presse, true, '« Ajouter un dialogue » : le dialogue neuf, pressé à la zone Logique, à l’inspecteur')
  await choisirAuChamp('valeur/nodes/ajouter', (v) => v?.id === 'n2', montre('dialogue/noeud/n2'))
  const ligneDuNoeud = (id) => `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((el) => el.id === 'dialogue/noeud/${id}')?.texte`
  await choisirAuChamp('valeur/start/id', (v) => v === 'n2', `${ligneDuNoeud('n2')} === '▶ n2'`)
  await taper('saisieTexte/identifier/noeud/n2/id', 'accueil')
  await cliquerAuPanneau({ element: 'formulaire/identifier/noeud/n2' })
  await waitFor(session, `${ligneDuNoeud('accueil')} === '▶ accueil'`)
  e = await editeur()
  noter(`« Ajouter un dialogue » : « ${dialogue} », ${e.zones['editeur.logique'].find((el) => el.id === 'logique/dialogue').texte} ; un nœud ajouté, choisi au départ, identifié « accueil » : ${inspecte(e, 'dialogue/noeud/accueil').texte}`)
  await capturer('3606-m3b2-1-dialogue')
  await cliquerAuPanneau({ element: 'bouton/dialogue/supprimer' })
  await waitFor(session, `!(globalThis.wfrpEcran?.editeur?.zones['editeur.logique'] ?? []).some((el) => (el.valeurs ?? []).some((b) => b.id === 'logique/dialogue/${dialogue}'))`)
  noter(`« Supprimer » : ${(await editeur()).zones['editeur.logique'].find((el) => el.id === 'logique/dialogue').texte}`)
}

/** Une rencontre ajoutée à la zone Logique, son objectif changé, puis supprimée. */
export async function etapeDUneRencontre() {
  await cliquerAuPanneau({ element: 'bouton/logique/rencontre/ajouter' })
  await waitFor(session, montre('rencontre/membres'))
  let e = await editeur()
  const rencontre = inspecte(e, 'nommer').champs[0].valeur
  assert.equal(boutonDeLEditeur(e, `logique/rencontre/${rencontre}`)?.presse, true, '« Ajouter une rencontre » : la rencontre neuve, pressée à la zone Logique, à l’inspecteur')
  const objectif = `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((el) => el.id === 'valeur/victoryCondition/type')?.valeurs.find((b) => b.presse)?.jeu.args[2]?.type`
  await choisirAuChamp('valeur/victoryCondition/type', (v) => v?.type === 'surviveRounds', `${objectif} === 'surviveRounds'`)
  e = await editeur()
  noter(`« Ajouter une rencontre » : « ${rencontre} », ${e.zones['editeur.logique'].find((el) => el.id === 'logique/rencontre').texte} ; ${inspecte(e, 'rencontre/membres').texte} ; objectif « ${inspecte(e, 'valeur/victoryCondition/type').valeurs.find((b) => b.presse).libelle} »`)
  await capturer('3606-m4c-1-rencontre')
  await cliquerAuPanneau({ element: 'bouton/rencontre/supprimer' })
  await waitFor(session, `!(globalThis.wfrpEcran?.editeur?.zones['editeur.logique'] ?? []).some((el) => (el.valeurs ?? []).some((b) => b.id === 'logique/rencontre/${rencontre}'))`)
  noter(`« Supprimer » : ${(await editeur()).zones['editeur.logique'].find((el) => el.id === 'logique/rencontre').texte}`)
}
