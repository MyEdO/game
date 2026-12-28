// LES PARCOURS D'UNE PARTIE, du menu au groupe composé, à la campagne lancée et à la sauvegarde.
import { bouton, capturer, cliquerBouton, element, fermerLesFenetres, presserAuMenu, recharger, trouver, zone } from '../pilotage/gestes.mjs'
import { attendreLaVue, attendreLeMenu, ecran, lieu, lire, marquer, noter, nouvelEcran, o, realKey, session, vue, waitFor } from '../pilotage/seance.mjs'
import { FIL_DE_LA_PAGE_MS } from '../servir.mjs'
import assert from 'node:assert/strict'
import { attendreLeMonde } from '../pilotage/monde.mjs'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { basename, join } from 'node:path'
import { tmpdir } from 'node:os'

/** Le bouton d'id `<prefixe>/…` de l'entité `id` de la zone `z` de la vue `v`. */
const boutonDeLEntite = (v, z, id, prefixe) => element(v, z, id).elements.find((e) => e.type === 'bouton' && e.id.startsWith(`${prefixe}/`))
/** « Jouer » pressé au menu : la partie ouverte au groupe, ses pré-tirés et ses campagnes montrés ; sa vue. */
export async function ouvrirAuGroupe() {
  await cliquerBouton('Jouer')
  await waitFor(session, '!!globalThis.wfrpEcran?.cases && wfrpEcran.boutons.some((b) => b.element?.startsWith("bouton/recruter/"))', { timeoutMs: 120000, evaluerMs: FIL_DE_LA_PAGE_MS })
  return vue()
}
/** Le pré-tiré de rang `rang` de la zone `groupe.pretires` recruté à son bouton, les dés de sa bourse de départ joués ; la
 *  vue d'après, son héros au groupe. */
async function recruterLePretire(rang) {
  const v = await vue()
  const carte = zone(v, 'groupe.pretires')[rang]
  await cliquerBouton(bouton(boutonDeLEntite(v, 'groupe.pretires', carte.id, 'recruter')))
  const apres = await fermerLesFenetres()
  assert.equal(zone(apres, 'groupe.heros').at(-1).nom, carte.nom, `${carte.nom} recruté entre au groupe`)
  assert.ok(boutonDeLEntite(apres, 'groupe.pretires', carte.id, 'recruter').refus, `${carte.nom} au groupe ne se recrute plus`)
  return apres
}
/** L'id de la première campagne que le jeu remet au pont, la première carte de la zone `groupe.campagnes` de la vue
 *  `v`. */
const premiereCampagne = (v) => zone(v, 'groupe.campagnes')[0].id.slice('campagne/'.length)
/** La campagne `id` lancée à son bouton de la zone `groupe.campagnes` ; la vue d'après, sa scène d'entrée posée. */
async function lancerLaCampagne(id) {
  await cliquerBouton(bouton(boutonDeLEntite(await vue(), 'groupe.campagnes', `campagne/${id}`, 'lancer')))
  await attendreLaVue('v.projection.scene && v.plateau')
  await attendreLeMonde()
  return vue()
}
/** Attend que l'écran publie le bouton qui dessine l'élément `element`. */
export const attendreLeBouton = (element) => waitFor(session, `!!globalThis.wfrpEcran && wfrpEcran.boutons.some((b) => b.element === ${JSON.stringify(element)})`, { timeoutMs: 30000, evaluerMs: FIL_DE_LA_PAGE_MS })
/**
 * Le parcours `campagne` (#3009) : « Jouer » ouvre une partie au groupe, sans scène : les pré-tirés à recruter, les campagnes du
 * jeu, dont « Lancer » ne se joue pas groupe vide ; deux pré-tirés recrutés à leur bouton, chacun en carte au pied de
 * l'écran, son recrutement refusé ensuite ; « Lancer » de la campagne (`--campagne <id>`, sinon la première remise au
 * pont) pose sa scène d'entrée, le groupe composé au
 * monde, sa fenêtre d'ouverture en main ; « Sauvegardes » ouvre le panneau des emplacements, l'emplacement 1 écrit à
 * son bouton ; « Quitter la partie » rend le menu, le pont sans partie ; la page rechargée, « Reprendre » montre
 * l'emplacement 1 et l'automatique gardé en quittant, l'emplacement 1 chargé rend la partie, son groupe et sa scène ;
 * quittée, « Jouer » de nouveau, un pré-tiré recruté, la campagne relancée sans recharger la page.
 */
export async function parcoursCampagne() {
  let v = await ouvrirAuGroupe()
  assert.equal(v.projection.scene, null, 'la partie ouverte au groupe n’a pas de scène')
  assert.deepEqual(zone(v, 'groupe.heros'), [], 'ni de héros')
  const campagne = o.campagne ?? premiereCampagne(v)
  const lancer = boutonDeLEntite(v, 'groupe.campagnes', `campagne/${campagne}`, 'lancer')
  assert.ok(lancer.refus, 'groupe vide, la campagne ne se lance pas')
  assert.equal(trouver((await ecran()).boutons, bouton(lancer)), undefined, 'son bouton refusé ne se joue pas')
  noter(`au groupe : ${zone(v, 'groupe.pretires').length} pré-tirés, campagnes ${zone(v, 'groupe.campagnes').map((e) => e.nom).join(' · ')} ; « ${lancer.libelle} » refusé : ${lancer.refus}`)
  await capturer('3009-campagne-1-groupe-vide')
  await recruterLePretire(0)
  v = await recruterLePretire(1)
  const groupe = zone(v, 'groupe.heros').map((e) => e.nom)
  noter(`groupe composé : ${groupe.join(', ')}`)
  await capturer('3009-campagne-2-groupe-compose')
  v = await lancerLaCampagne(campagne)
  assert.equal(v.projection.fenetre?.cle, 'ouverture', 'la campagne s’ouvre sur sa fenêtre d’ouverture')
  assert.deepEqual(zone(v, 'groupe.heros').map((e) => e.nom), groupe, 'le groupe composé entre en scène')
  assert.deepEqual([zone(v, 'groupe.pretires'), zone(v, 'groupe.campagnes')], [[], []], 'la composition se ferme, la partie en cours')
  noter(`campagne lancée : scène ${v.projection.scene.nom}, fenêtre « ${zone(v, 'fenetre.titre')[0].texte} »`)
  await capturer('3009-campagne-3-lancee')
  await presserAuMenu('sauvegardes')
  await attendreLeBouton('bouton/sauvegarder/1')
  await cliquerBouton({ element: 'bouton/sauvegarder/1' })
  await attendreLeBouton('bouton/charger/1')
  await capturer('3009-campagne-4-sauvegardee')
  await cliquerBouton({ element: 'bouton/fermer' })
  await waitFor(session, '!!globalThis.wfrpEcran && !wfrpEcran.boutons.some((b) => b.element === "bouton/fermer")', { timeoutMs: 30000, evaluerMs: FIL_DE_LA_PAGE_MS })
  await presserAuMenu('quitter')
  await attendreLeMenu()
  assert.equal(JSON.parse(await lire(`wfrpPont.appeler('vue')`)).ok, false, 'la partie quittée, le pont n’en tient plus')
  noter('partie écrite à l’emplacement 1 ; « Quitter la partie » rend le menu')
  await recharger()
  await cliquerBouton('Reprendre')
  await attendreLeBouton('bouton/charger/1')
  assert.ok(trouver((await ecran()).boutons, { element: 'bouton/charger/auto' }), 'la partie quittée s’est gardée à l’emplacement automatique')
  await capturer('3009-campagne-5-reprendre')
  await cliquerBouton({ element: 'bouton/charger/1' })
  await attendreLaVue('v.projection.scene && v.plateau', 120000)
  await attendreLeMonde()
  const reprise = await vue()
  assert.deepEqual([reprise.projection.scene.id, zone(reprise, 'groupe.heros').map((e) => e.nom)], [v.projection.scene.id, groupe], 'la partie reprise après le rechargement de la page : sa scène, son groupe')
  noter(`page rechargée, emplacement 1 chargé : scène ${reprise.projection.scene.nom}, groupe ${groupe.join(', ')}`)
  await capturer('3009-campagne-6-reprise')
  await presserAuMenu('quitter')
  await attendreLeMenu()
  v = await ouvrirAuGroupe()
  assert.deepEqual(zone(v, 'groupe.heros'), [], 'la partie suivante s’ouvre sur un groupe vide')
  await recruterLePretire(2)
  v = await lancerLaCampagne(campagne)
  noter(`seconde partie sans recharger : scène ${v.projection.scene.nom}`)
  await capturer('3009-campagne-7-seconde-partie')
}

/**
 * Le parcours `carte` (#5631) : « Jouer », le premier pré-tiré recruté, la campagne (`--campagne <id>`, sinon la première remise au
 * pont) lancée, ses fenêtres fermées à l'Entrée ; « Carte du monde » montre le plan de sa carte, ses lieux, ses routes
 * et son décor, capturé.
 */
export async function parcoursCarte() {
  const v = await ouvrirAuGroupe()
  await recruterLePretire(0)
  await lancerLaCampagne(o.campagne ?? premiereCampagne(v))
  await fermerLesFenetres()
  await cliquerBouton('Carte du monde')
  await attendreLaVue("v.projection.fenetre?.cle === 'carteDuMonde'")
  const plan = zone(await vue(), 'fenetre.corps').find((e) => e.type === 'plan')
  noter(`carte du monde : ${plan.points.length} lieux, ${plan.traits.length} routes, décor de ${plan.decor.fragments.length} fragments et ${plan.decor.poses.length} poses ; ici ${plan.points.filter((p) => p.ton === 'alerte').map((p) => p.nom).join(', ')}`)
  await capturer('carte-du-monde')
}

/** La suite que rend la méthode `methode` du pont, appelée dans la page sans passer par l'écran ; son refus lève. */
async function appelerLePont(methode, entree) {
  const r = JSON.parse(await lire(`wfrpPont.appeler(${JSON.stringify(methode)}${entree === undefined ? '' : `, ${JSON.stringify(JSON.stringify(entree))}`})`))
  assert.ok(r.ok, `${methode} : ${r.erreur?.message}`)
  return r
}

/** Un héros créé et engagé par le pont, sans l'écran, dans une partie ouverte au groupe, sous le cœur de règles `coeur`
 *  (absent : celui du jeu), puis quittée : chaque page
 *  jouée par ses boutons (ses tirages, chaque fenêtre de jet qu'ils ouvrent jouée par son geste au focus, puis chaque
 *  choix ouvert tranché par sa première valeur libre). Rend son nom. */
async function creerUnHerosParLePont(coeur) {
  let v = (await appelerLePont('ouvrir', { graine: Number(o.graine), ...(coeur ? { coeur } : {}) })).vue
  const jouer = async (b) => {
    v = (await appelerLePont('creation', b.jeu)).vue
    while (v.projection.fenetre) v = (await appelerLePont('jouer', zone(v, 'fenetre.gestes').find((g) => g.type === 'bouton' && g.focus).jeu)).vue
  }
  const corps = (id) => element(v, 'creation.corps', id)
  const suivante = () => element(v, 'creation.gestes', 'suivante')
  const ouverts = () => zone(v, 'creation.corps').filter((e) => (e.type === 'choix' || e.type === 'liste') && !e.valeurs.some((b) => b.presse))
  await jouer(element(v, 'groupe.gestes', 'creation'))
  for (let page = 0; suivante(); page++) {
    assert.ok(page < 12, `la création n’atteint pas sa dernière page : ${pageOuverte(v)}`)
    for (const id of ['tirage', 'defaut', 'bourse', 'nom', 'physique']) if (corps(id)?.type === 'bouton' && !corps(id).refus) await jouer(corps(id))
    const augmentation = zone(v, 'creation.corps').find((e) => e.id.startsWith('augmentation/'))
    if (augmentation) await jouer(augmentation.valeurs.find((b) => b.libelle === '5'))
    if (corps('destin')) await jouer(corps('destin').valeurs.at(-1))
    for (let n = 0; suivante().refus; n++) {
      assert.ok(n < 40, `${pageOuverte(v)} ne se solde pas : ${suivante().refus}`)
      await jouer(ouverts()[0]?.valeurs.find((b) => !b.refus) ?? zone(v, 'creation.corps').find((e) => e.type === 'bouton' && !e.presse && !e.refus))
    }
    await jouer(suivante())
  }
  const nom = zone(v, 'creation.corps')[0].libelle
  await jouer(element(v, 'creation.gestes', 'engager'))
  assert.equal(zone(v, 'groupe.heros').at(-1).nom, nom, `${nom} engagé entre au groupe`)
  await appelerLePont('quitter')
  return nom
}

/**
 * Le parcours `roster` (#3009) : un héros créé et engagé par le pont, sans l'écran, la partie quittée ; la page rechargée,
 * « Jouer » le montre au roster ; « Recruter » de sa carte le fait entrer au groupe sous l'id que le roster garde, son
 * recrutement refusé ensuite ; la première campagne remise au pont lancée avec lui, puis quittée, il reste au roster ; « Exporter » en
 * télécharge le fichier ; « Supprimer », puis « Importer un personnage… » sur ce fichier le rend au roster ;
 * « Supprimer » l'en retire, page rechargée comprise.
 */
export async function parcoursRoster() {
  const nom = await creerUnHerosParLePont()
  noter(`${nom} créé et engagé par le pont, la partie quittée`)
  await recharger()
  let v = await ouvrirAuGroupe()
  const carte = zone(v, 'groupe.roster').find((e) => e.nom === nom)
  assert.ok(carte, `page rechargée, ${nom} est au roster : ${zone(v, 'groupe.roster').map((e) => e.nom).join(', ')}`)
  assert.deepEqual(zone(v, 'groupe.heros'), [], 'le groupe de la partie neuve est vide')
  noter(`page rechargée, « Jouer » : le roster montre ${zone(v, 'groupe.roster').map((e) => `${e.nom} (${e.elements[0].texte})`).join(', ')}`)
  await capturer('3009-roster-1-mes-personnages')
  await cliquerBouton(bouton(boutonDeLEntite(v, 'groupe.roster', carte.id, 'recruter')))
  v = await vue()
  assert.deepEqual(zone(v, 'groupe.heros').map((e) => [e.id, e.nom]), [[carte.id.replace('roster/', 'heros/'), nom]], 'recruté, il entre au groupe sous l’id que le roster garde')
  const refus = boutonDeLEntite(v, 'groupe.roster', carte.id, 'recruter').refus
  assert.ok(refus, 'au groupe, il ne se recrute plus')
  assert.equal(trouver((await ecran()).boutons, bouton(boutonDeLEntite(v, 'groupe.roster', carte.id, 'recruter'))), undefined, 'son bouton refusé ne se joue pas')
  noter(`${nom} recruté du roster ; « Recruter » refusé : ${refus}`)
  await capturer('3009-roster-2-recrute')
  v = await lancerLaCampagne(premiereCampagne(v))
  assert.deepEqual([zone(v, 'groupe.heros').map((e) => e.nom), zone(v, 'groupe.roster')], [[nom], []], 'il entre en scène, la composition retirée')
  noter(`campagne lancée avec ${nom} : scène ${v.projection.scene.nom}`)
  await capturer('3009-roster-3-en-scene')
  await presserAuMenu('quitter')
  await attendreLeMenu()
  v = await ouvrirAuGroupe()
  assert.ok(element(v, 'groupe.roster', carte.id), 'la partie quittée, il reste au roster')
  const absent = `!v.zones['groupe.roster'].some((e) => e.id === ${JSON.stringify(carte.id)})`
  const dossier = mkdtempSync(join(tmpdir(), 'recette-roster-'))
  try {
    const fichier = await lieu.recevoirLeFichier(session, dossier, () => cliquerBouton(bouton(boutonDeLEntite(v, 'groupe.roster', carte.id, 'exporter'))))
    const exporte = JSON.parse(readFileSync(fichier, 'utf8'))
    assert.deepEqual([exporte.kind, exporte.hero.label, `roster/${exporte.hero.id}`], ['wfrp4-hero', nom, carte.id], 'le fichier est l’export de ce héros')
    noter(`« Exporter » : ${basename(fichier)} reçu`)
    await cliquerBouton(bouton(boutonDeLEntite(v, 'groupe.roster', carte.id, 'retirer')))
    await attendreLaVue(absent)
    await lieu.choisirLeFichier(session, fichier, async () => cliquerBouton(bouton(element(await vue(), 'groupe.import', 'importer'))))
    await attendreLaVue(`!(${absent})`)
    v = await vue()
    assert.deepEqual(zone(v, 'groupe.avis'), [], 'importé entier, rien à en dire')
    noter(`« Supprimer », puis « Importer un personnage… » sur ce fichier : ${nom} revient au roster`)
    await capturer('3009-roster-4-importe')
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }
  await cliquerBouton(bouton(boutonDeLEntite(v, 'groupe.roster', carte.id, 'retirer')))
  await attendreLaVue(absent)
  await recharger()
  v = await ouvrirAuGroupe()
  assert.equal(element(v, 'groupe.roster', carte.id), undefined, 'supprimé, il a quitté le roster, page rechargée comprise')
  noter(`« Supprimer » : ${nom} a quitté le roster`)
  await capturer('3009-roster-5-supprime')
}

/** La valeur `coeur` du choix des règles (`groupe.coeur`) de la vue `v`. */
const valeurDuCoeur = (v, coeur) => zone(v, 'groupe.coeur')[0]?.valeurs.find((b) => b.id === `coeur/${coeur}`)
/** Les ids des règles optionnelles que les réglages de la partie ouverte offrent, lus au pont (`reglages`). */
async function reglesOffertes() {
  const aplatir = (es) => es.flatMap((e) => (e.type === 'entite' ? [e, ...aplatir(e.elements)] : [e]))
  return aplatir((await appelerLePont('reglages')).zones['reglages.regles']).flatMap((e) => (e.id.startsWith('regle/') ? [e.id.slice('regle/'.length)] : []))
}

export async function parcoursPartie5e() {
  const nom = await creerUnHerosParLePont('5e')
  noter(`${nom} créé sous la 5e et engagé par le pont, la partie quittée`)
  await recharger()
  let v = await ouvrirAuGroupe()
  assert.deepEqual(zone(v, 'groupe.coeur')[0]?.valeurs.map((b) => [b.libelle, b.presse, b.refus]), [['4e', true, null], ['5e', false, null]], 'groupe vide, la partie neuve s’ouvre sous le cœur du jeu, l’autre à choisir')
  await capturer('6167-partie-5e-1-regles')
  await cliquerBouton(bouton(valeurDuCoeur(v, '5e')))
  await attendreLaVue(`v.zones['groupe.coeur'][0]?.valeurs.find((b) => b.id === 'coeur/5e')?.presse`)
  v = await vue()
  assert.deepEqual(zone(v, 'groupe.heros'), [], 'rouverte sous la 5e, la partie neuve a un groupe vide')
  noter('« 5e » pressé : la partie neuve rouverte sous la 5e')
  await capturer('6167-partie-5e-2-cinquieme')
  const carte = zone(v, 'groupe.roster').find((e) => e.nom === nom)
  assert.ok(carte, `${nom} est au roster : ${zone(v, 'groupe.roster').map((e) => e.nom).join(', ')}`)
  await cliquerBouton(bouton(boutonDeLEntite(v, 'groupe.roster', carte.id, 'recruter')))
  await attendreLaVue(`v.zones['groupe.heros'].length === 1`)
  v = await vue()
  const refus = valeurDuCoeur(v, '4e').refus
  assert.ok(refus, 'un héros au groupe, le cœur ne se change plus')
  assert.equal(trouver((await ecran()).boutons, bouton(valeurDuCoeur(v, '4e'))), undefined, 'sa valeur refusée ne se joue pas')
  noter(`${nom} recruté du roster ; « 4e » refusé : ${refus}`)
  await capturer('6167-partie-5e-3-recrute')
  v = await lancerLaCampagne(premiereCampagne(v))
  assert.deepEqual([zone(v, 'groupe.heros').map((e) => e.nom), zone(v, 'groupe.coeur')], [[nom], []], 'il entre en scène, le choix des règles retiré')
  await presserAuMenu('sauvegardes')
  await attendreLeBouton('bouton/sauvegarder/1')
  await cliquerBouton({ element: 'bouton/sauvegarder/1' })
  await attendreLeBouton('bouton/charger/1')
  await cliquerBouton({ element: 'bouton/fermer' })
  await waitFor(session, '!!globalThis.wfrpEcran && !wfrpEcran.boutons.some((b) => b.element === "bouton/fermer")', { timeoutMs: 30000, evaluerMs: FIL_DE_LA_PAGE_MS })
  await presserAuMenu('quitter')
  await attendreLeMenu()
  noter(`campagne lancée sous la 5e avec ${nom}, écrite à l’emplacement 1, quittée`)
  await recharger()
  await cliquerBouton('Reprendre')
  await attendreLeBouton('bouton/charger/1')
  await cliquerBouton({ element: 'bouton/charger/1' })
  await attendreLaVue('v.projection.scene && v.plateau', 120000)
  await attendreLeMonde()
  const reprise = await vue()
  assert.deepEqual(zone(reprise, 'groupe.heros').map((e) => e.nom), [nom], 'la partie reprise après le rechargement de la page, son groupe')
  const offertes = await reglesOffertes()
  assert.ok(offertes.length > 0 && !offertes.includes('creation-5e'), `reprise sous la 5e : la règle « creation-5e » ne s’offre plus (${offertes.join(', ')})`)
  noter(`page rechargée, emplacement 1 chargé : la partie reprise sous la 5e, ${offertes.length} règles offertes sans « creation-5e »`)
  await capturer('6167-partie-5e-4-reprise')
}

/** Le bouton de la vue d'id `id` dans la zone `z` pressé à l'écran, puis la vue que le pont rend. */
async function presser(z, id) {
  const v = await vue()
  const b = element(v, z, id)
  assert.ok(b, `bouton ${id} dans ${z} : ${zone(v, z).map((e) => e.id).join(', ')}`)
  await cliquerBouton(bouton(b))
  return vue()
}

/** La page ouverte de la création : son titre. */
const pageOuverte = (v) => zone(v, 'creation.titre')[0]?.texte

/**
 * Le parcours `creation` (`--scenario marche-equipement`) : l'entrée de la scène poursuivie à l'Entrée, « Nouveau héros », pressé
 * au menu de la partie ouvert par sa pastille comme tout geste du groupe ou de la partie (`presserAuMenu`), ouvre
 * la création sur la race, sans résultat ni suivante avant le d100 ; le d100 tiré, la suivante à l'Entrée ; la
 * carrière tirée, puis les Caractéristiques ; « Nouveau héros » pressé ferme la création sans héros nouveau.
 */
export async function parcoursCreation() {
  await cliquerBouton('Combat')
  await waitFor(session, '!!globalThis.wfrpEcran?.cases && wfrpEcran.boutons.length > 0', { timeoutMs: 120000 })
  let v = await fermerLesFenetres()
  const avant = zone(v, 'groupe.heros').length
  await presserAuMenu('creation')
  v = await vue()
  assert.equal(pageOuverte(v), 'Race · 1/10', '« Nouveau héros » ouvre la création sur sa première page')
  assert.equal(zone(v, 'creation.corps').some((e) => e.type === 'jet'), false, 'avant le d100, aucun résultat')
  assert.equal(trouver((await ecran()).boutons, { element: 'bouton/suivante' }), undefined, 'la suivante refusée ne se joue pas')
  noter(`création ouverte : ${zone(v, 'creation.corps').map((e) => e.libelle).join(' · ')}`)
  await capturer('3328-creation-1-race')
  await presser('creation.corps', 'tirage')
  v = await fermerLesFenetres()
  const d100 = element(v, 'creation.corps', 'tirage')
  assert.equal(d100.type, 'jet', 'le d100 tombé se dit')
  const espece = element(v, 'creation.corps', 'espece').libelle
  noter(`d100 ${d100.resultat} : ${espece}`)
  await capturer('3328-creation-2-race-tiree')
  await marquer()
  await realKey(session, { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
  await nouvelEcran()
  v = await vue()
  assert.equal(pageOuverte(v), 'Carrière · 2/10', 'la race choisie, l’Entrée joue la suivante')
  await presser('creation.corps', 'tirage')
  v = await fermerLesFenetres()
  const carriere = element(v, 'creation.corps', 'tirees').valeurs.find((b) => b.presse).libelle
  noter(`carrière tirée : ${carriere}`)
  await capturer('3328-creation-3-carriere-tiree')
  if (element(v, 'creation.corps', 'variante/0')) {
    noter(`second lancer offert : ${element(v, 'creation.corps', 'variante/0').libelle}`)
    await presser('creation.corps', 'variante/0')
    v = await fermerLesFenetres()
    const tirage = element(v, 'creation.corps', 'tirage').resultat
    assert.match(tirage, /^\d+ → \d+$/, 'le tirage dit le d100 et le second')
    assert.equal(element(v, 'creation.corps', 'variante/0'), undefined, 'fait, le second lancer ne s’offre plus')
    noter(`second lancer ${tirage} : ${element(v, 'creation.corps', 'tirees').valeurs.find((b) => b.presse).libelle}`)
    await capturer('3908-creation-3bis-second-lancer')
  }
  v = await presser('creation.gestes', 'suivante')
  assert.equal(pageOuverte(v), 'Caractéristiques · 3/10')
  await presser('creation.corps', 'tirage')
  v = await fermerLesFenetres()
  const caracs = zone(v, 'creation.corps').filter((e) => e.type === 'puce' && e.id.startsWith('carac/'))
  assert.deepEqual(caracs.map((p) => p.libelle), ['M', 'CC', 'CT', 'F', 'E', 'I', 'Ag', 'Dex', 'Int', 'FM', 'Soc', 'B'], 'le profil dit ses dix Caractéristiques, son Mouvement et ses Blessures')
  assert.ok(caracs.every((p) => /^\d+$/.test(p.valeur)), 'chaque valeur du profil est tirée')
  noter(`Caractéristiques : ${caracs.map((p) => `${p.libelle} ${p.valeur}`).join(' · ')}`)
  await capturer('3328-creation-4-caracteristiques')
  await presserAuMenu('creation')
  v = await vue()
  assert.deepEqual(zone(v, 'creation.titre'), [], '« Nouveau héros » pressé ferme la création')
  assert.equal(zone(v, 'groupe.heros').length, avant, 'fermée, aucun héros ne rejoint le groupe')
}
