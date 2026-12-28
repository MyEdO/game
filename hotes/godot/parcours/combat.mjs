// LES PARCOURS DU COMBAT.
import { chargerAssets } from '../asset/charger.mjs'
import assert from 'node:assert/strict'
import { cpSync, mkdirSync, readFileSync } from 'node:fs'
import { DOSSIER_SERVI, attendreLaVue, ecran, marquer, noter, nouvelEcran, o, realKey, session, vue, waitFor } from '../pilotage/seance.mjs'
import { basename, join, resolve } from 'node:path'
import { importer, production } from '../pilotage/atelier.mjs'
import {
  actif,
  bouton,
  capturer,
  caseDeLaCible,
  cliquerBouton,
  cliquerCase,
  corps,
  dans,
  ecranPose,
  element,
  enFocus,
  etape,
  finirLeTour,
  finirLeTourAEspace,
  offre,
  ouverts,
  panneauSur,
  presserLOffre,
  zone,
} from '../pilotage/gestes.mjs'
import { FIL_DE_LA_PAGE_MS } from '../servir.mjs'

/** Le dossier neuf `--modeles` rempli des modèles épinglés du projet (`modelesEpingles`) : le manifeste, la provenance
 *  et les licences de chacun copiés, ses GLB tirés de la Release (`recupererModeles`) ; puis `--element` importé sous le
 *  nom de son dossier de production. L'id de l'élément importé. */
async function preparerLesModeles() {
  const { DOSSIER_DES_MODELES, fichiersDuModele, modelesEpingles, recupererModeles } = await chargerAssets([
    "export { modelesEpingles } from '/hotes/godot/asset/release.ts';",
    "export { fichiersDuModele } from '/hotes/godot/asset/modeles.ts';",
  ])
  const { modeles: epingles, erreurs } = modelesEpingles(DOSSIER_DES_MODELES)
  assert.deepEqual(erreurs, [], 'les modèles du projet sont épinglés')
  mkdirSync(o.modeles, { recursive: true })
  for (const { id, licences } of epingles) {
    const { manifeste, provenance } = fichiersDuModele(id)
    for (const f of [manifeste, provenance, ...licences]) cpSync(join(DOSSIER_DES_MODELES, f), join(o.modeles, f))
  }
  const modeles = await recupererModeles({ dossier: o.modeles, journal: noter })
  const id = basename(resolve(o.element))
  importer(o.element, id)
  noter(`--modeles : ${modeles.length} modèles du projet, puis « ${id} » importé`)
  return id
}

/** Le combat ouvert, chaque corps de la vue posé à l'écran (`wfrpEcran.corps`) sur la base de l'élément `elementId` ;
 *  le combattant dont le corps le monte a monté aussi la tête de sa vue et porte, à la ligne de sa prise `secondaire`, l'emblème
 *  de sa donnée. */
async function prouverLEmbleme(elementId) {
  const base = production(o.element).manifeste.base
  const v = await vue()
  assert.equal(v.corps.refus, null, 'les modèles servis composent les corps')
  const corps = Object.entries(v.corps.combattants).filter(([, c]) => c !== null)
  assert.ok(corps.length > 0 && corps.every(([, c]) => c.base === base), `chaque corps de la vue sur « ${base} » : ${JSON.stringify(corps.map(([id, c]) => [id, c.base]))}`)
  const [id, compose] = corps.find(([, c]) => c.montes.some((m) => m.element === elementId)) ?? []
  assert.ok(id, `un combattant monte « ${elementId} »`)
  const combattant = v.projection.combat.voisins.liste.find((c) => c.id === id)
  const ligne = combattant.portee.portees.find((p) => p.point === 'secondaire')?.point
  const embleme = combattant.portee.embleme?.id
  const tete = compose.montes.find((m) => m.ligne === 'ligne/tete')?.element
  assert.ok(ligne && embleme && tete, `${combattant.nom} tient en main off, sa donnée nomme un emblème et sa tête a un élément : ${JSON.stringify(combattant.portee)}`)
  assert.equal(compose.montes.find((m) => m.ligne === ligne)?.element, elementId, `« ${elementId} » à la ligne « ${ligne} »`)
  const pose = `(() => { const c = globalThis.wfrpEcran?.corps; return !!c && ${JSON.stringify(corps.map(([i]) => i))}.every((i) => c[i]?.base === ${JSON.stringify(base)})
    && c[${JSON.stringify(id)}].elements.includes(${JSON.stringify(elementId)}) && c[${JSON.stringify(id)}].elements.includes(${JSON.stringify(tete)})
    && c[${JSON.stringify(id)}].emblemes[${JSON.stringify(ligne)}] !== undefined })()`
  await waitFor(session, pose, { timeoutMs: 120000 })
  const publie = (await ecran()).corps
  assert.equal(publie[id].emblemes[ligne], embleme, `l’emblème de la donnée de ${combattant.nom} posé à la ligne « ${ligne} »`)
  noter(`corps posés sur « ${base} » : ${corps.map(([i]) => i).join(', ')} ; ${combattant.nom} monte ${publie[id].elements.join(', ')}, emblème « ${publie[id].emblemes[ligne]} » à « ${ligne} »`)
  await capturer('3253-embleme-au-combat')
}

/** Chaque teinte de la vue posée à l'écran (#3456) : pour chaque entrée de `montes` d'un corps qui porte une `palette`,
 *  chaque surface de son élément (manifeste du dossier servi) dont cette palette colore l'emplacement porte sa couleur
 *  (`wfrpEcran.corps[id].couleurs`) ; une vue qui en porte se capture. */
async function prouverLesTeintes() {
  const v = await vue()
  const attendues = Object.entries(v.corps.combattants).flatMap(([id, c]) =>
    (c?.montes ?? []).filter((m) => m.element !== null && m.palette).flatMap((m) =>
      (JSON.parse(readFileSync(join(DOSSIER_SERVI, `${m.element}.manifeste.json`), 'utf8')).surfaces ?? [])
        .filter((s) => m.palette[s.palette] !== undefined)
        .map((s) => ({ id, ligne: m.ligne, nom: s.nom, couleur: m.palette[s.palette] }))))
  if (!attendues.length) return noter('aucune surface teinte dans la vue')
  await waitFor(session, `(() => { const c = globalThis.wfrpEcran?.corps; return !!c && ${JSON.stringify(attendues)}.every((a) => c[a.id]?.couleurs?.[a.ligne]?.[a.nom] === a.couleur) })()`, { timeoutMs: 120000 })
  noter(`teintes posées : ${attendues.map((a) => `${a.id} ${a.ligne} ${a.nom} ${a.couleur}`).join(' ; ')}`)
  await capturer('3456-teinte-au-combat')
}

/**
 * Le parcours `combat` (défaut) : avec `--modeles` et `--element` (#3253), le dossier neuf servi sous `modeles/` reçoit la base et
 * les éléments du projet (manifestes, provenances et licences de `projet/modeles`, GLB tirés de la Release par
 * `recupererModeles`), puis `--element` importé (`importer.mjs --sans-publier`) ; le combat ouvert, chaque combattant
 * à corps de la vue a la base de l'élément, celle que l'écran publie posée (`wfrpEcran.corps`), et le combattant dont
 * le corps monte `--element` a monté aussi la tête de sa vue et porte, à la ligne de sa prise `secondaire`, l'emblème de sa
 * donnée (`portee.embleme`) ; sans ces options, le dossier servi est celui du projet, ou, avec `--statique`, celui que l'export a déposé, en scènes fabriquées (#3946). Puis la fenêtre du round à l'Entrée, l'ordre du tour montré : chaque bouton du cadre publié est sous un panneau publié (`panneaux`), et des cases du cadre aussi ; une charge sur la plus proche des cibles en vue que la charge offre, cliquée à sa case (`casesDesCibles`),
 * la localisation, le jet et sa confirmation dans la fenêtre d'attaque, la fin du tour à Espace ; le héros suivant marche
 * d'une case (aperçu puis déplacement) et finit son tour ; les jetons de l'adversaire repris par les minuteurs de
 * Godot jusqu'à la Défense du héros visé, l'adversaire en vue ou non, jetée et confirmée, puis le round 2. `wfrpPont.appeler('vue')` observe la
 * partie, et chaque bouton se trouve par l'élément de la vue qu'il dessine (`vue.zones`). Le jet tombé, la fenêtre
 * ne redessine ni son geste ni ses réglages d'avant le jet (#2936, `ouvert`).
 */
export async function parcoursCombat() {
  const elementId = o.element ? await preparerLesModeles() : null
  await cliquerBouton('Combat')
  noter('menu : bouton « Combat » cliqué')
  await waitFor(session, '!!globalThis.wfrpEcran?.cases && wfrpEcran.boutons.length > 0', { timeoutMs: 120000 })
  if (elementId) await prouverLEmbleme(elementId)
  await prouverLesTeintes()
  let v = await vue()
  assert.ok(v.projection.fenetre, 'la fenêtre du round tient la main')
  assert.equal(v.projection.combat.round, 1)
  await capturer('2928-6c-1-round')
  await marquer()
  await realKey(session, { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
  await nouvelEcran()
  v = await vue()
  const heros = actif(v)
  assert.equal(v.projection.fenetre, null, 'l’Entrée joue le geste au focus et ferme la fenêtre du round')
  assert.deepEqual(zone(v, 'fenetre.titre'), [], 'sans fenêtre, la zone du titre est vide')
  assert.equal(heros?.camp, 'heros', 'un héros est actif')
  assert.equal(v.projection.combat.barre.forme, 'ouverte')
  assert.ok(zone(v, 'combat.ordre').length > 0, 'l’ordre du tour se montre')
  const ouvert = await ecranPose()
  const auCadre = ([x, y]) => dans(ouvert.cadre, [x, y])
  const nus = ouvert.boutons.filter((b) => auCadre([b.x, b.y]) && !panneauSur(ouvert, [b.x, b.y]))
  assert.deepEqual(nus, [], `chaque bouton du cadre ${ouvert.cadre.map(Math.round)} est sous un panneau publié ${JSON.stringify(ouvert.panneaux)}`)
  const couvertes = Object.keys(ouvert.cases).filter((k) => auCadre(ouvert.cases[k]) && panneauSur(ouvert, ouvert.cases[k]))
  assert.ok(couvertes.length > 0, `une case du cadre est sous un panneau publié ${JSON.stringify(ouvert.panneaux)}`)
  noter(`ordre du tour montré : ${ouvert.boutons.filter((b) => auCadre([b.x, b.y])).length} boutons du cadre, chacun sous l'un des ${ouvert.panneaux.length} panneaux publiés ; ${couvertes.length} cases du cadre sous un panneau`)
  assert.equal(zone(v, 'combat.actif')[0]?.nom, heros.nom, 'le panneau nomme l’actif')
  noter(`Entrée : fenêtre fermée ; actif ${heros.nom}, barre ouverte`)
  const charge = offre(v, 'charge')
  await presserLOffre(charge)
  v = await vue()
  assert.equal(v.projection.combat.intention, 'charge', 'l’offre arme son intention')
  assert.equal(offre(v, 'charge').presse, true, 'l’offre armée est pressée')
  const proche = v.projection.combat.voisins.liste.filter((c) => v.projection.combat.cibles.liste.includes(c.id)).sort((a, b) => a.distance - b.distance)[0]
  assert.ok(proche, `la charge offre une cible en vue, dont les Blessures se lisent ; cibles : ${JSON.stringify(v.projection.combat.cibles.liste)}`)
  noter(`offre ${charge.libelle} : intention charge, ${v.cases.length} cases peintes ; la plus proche des cibles en vue : ${proche.nom}`)
  await cliquerCase(caseDeLaCible(v, proche.id))
  await attendreLaVue("v.projection.fenetre?.etape?.genre === 'jetDAttaque'")
  v = await vue()
  assert.equal(element(v, 'fenetre.corps', 'jet')?.qui, heros.nom, 'la charge ouvre l’attaque du héros')
  assert.ok(element(v, 'fenetre.corps', 'cible')?.texte.includes(proche.nom), 'sur sa cible')
  assert.equal(element(v, 'fenetre.corps', 'jet').verdict, null, 'le jet est à lancer')
  noter(`clic sur ${proche.nom} : jetons repris par les minuteurs, fenêtre « ${zone(v, 'fenetre.titre')[0].texte} » ouverte ; ${corps(v)}`)
  const localiser = element(v, 'fenetre.reglages', 'jetRegler@cascade#localisation')
  const lieu = localiser.valeurs.find((x) => x.jeu.args[2] !== null)
  await cliquerBouton(bouton(lieu))
  v = await vue()
  assert.equal(element(v, 'fenetre.reglages', localiser.id).valeurs.find((x) => x.presse)?.id, lieu.id, 'la Localisation cliquée est retenue')
  noter(`Localisation « ${lieu.libelle} » ; ${element(v, 'fenetre.corps', 'jet').cible}`)
  await capturer('2928-6c-2-attaque-apercu')
  const jetDAttaque = enFocus(v).id
  noter(`gestes dessinés avant le jet : ${ouverts(v).join(', ')}`)
  await cliquerBouton(bouton(enFocus(v)))
  v = await vue()
  assert.ok(element(v, 'fenetre.corps', 'jet').verdict, 'le jet tombe')
  assert.ok(!ouverts(v).includes(jetDAttaque) && !ouverts(v).includes(localiser.id), 'le jet tombé, ni le jet ni la Localisation ne se redessinent (#2936)')
  assert.ok(ouverts(v).includes(enFocus(v).id), 'le jet tombé, sa clôture se dessine')
  noter(`gestes dessinés après le jet : ${ouverts(v).join(', ')}`)
  const issue = element(v, 'fenetre.corps', 'issue')
  assert.ok(issue, 'le jet tombé dit son issue')
  noter(`jet : ${issue.texte}`)
  await capturer('2928-6c-3-attaque-jet')
  const pbAvant = v.projection.combat.voisins.liste.find((c) => c.id === proche.id).pb[0]
  await cliquerBouton(bouton(enFocus(v)))
  v = await vue()
  assert.notEqual(etape(v), 'jetDAttaque', 'confirmée, la fenêtre d’attaque se ferme')
  const pbApres = v.projection.combat.voisins.liste.find((c) => c.id === proche.id).pb[0]
  noter(`confirmée : fenêtre fermée ; ${proche.nom} ${pbAvant} → ${pbApres} Blessures`)
  await finirLeTourAEspace()
  v = await vue()
  const second = actif(v)
  assert.notEqual(second.id, heros.id, 'la fin du tour passe la main')
  assert.equal(second.camp, 'heros')
  const vers = v.cases.find((c) => c.zone === 'marche' && c.cout === 1).case
  noter(`fin du tour de ${heros.nom} à Espace ; actif ${second.nom}`)
  const loin = v.cases.filter((c) => c.zone === 'marche').sort((a, b) => b.cout - a.cout)[0].case
  await cliquerCase(loin)
  v = await vue()
  assert.ok(v.projection.combat.apercu.chemin.length > 1, 'l’aperçu porte chaque case du trajet')
  noter(`trajet vers (${loin.x}, ${loin.y}) : ${v.projection.combat.apercu.chemin.length} cases`)
  await capturer('7491-trajet-apercu')
  await cliquerCase(vers)
  v = await vue()
  assert.deepEqual([v.projection.combat.apercu?.genre, v.projection.combat.apercu?.case], ['deplacement', [vers.x, vers.y, vers.z ?? 0]], 'le premier clic montre l’aperçu')
  const apercu = element(v, 'combat.apercu', 'apercu')
  assert.ok(apercu, 'l’aperçu dit ce qu’il coûte, près de sa case')
  noter(`premier clic sur (${vers.x}, ${vers.y}) : ${apercu.texte}`)
  await capturer('2928-6c-4-deplacement-apercu')
  await cliquerCase(vers)
  v = await vue()
  assert.deepEqual(actif(v).pos, [vers.x, vers.y, vers.z ?? 0], 'le second clic déplace le héros')
  noter(`second clic : ${second.nom} en ${actif(v).pos}`)
  await finirLeTour()
  await attendreLaVue("v.projection.fenetre?.etape?.genre === 'jetDeDefense'", 60000)
  v = await vue()
  const adversaire = actif(v)
  assert.ok(adversaire === null || adversaire.camp === 'ennemi', `les jetons repris, le noyau joue l’adversaire, en vue ou non : ${JSON.stringify(adversaire)}`)
  if (adversaire) assert.ok(element(v, 'fenetre.corps', 'defense/qui')?.texte.includes(adversaire.nom), 'la Défense répond à l’adversaire actif')
  const defenseur = v.projection.fenetre.proprietaire
  assert.equal(defenseur.genre, 'porteur', 'la Défense est à un héros')
  const jetDuDefenseur = zone(v, 'fenetre.corps').find((e) => e.type === 'jet' && e.combattant !== null && e.qui === defenseur.nom)
  assert.ok(jetDuDefenseur, 'le jet de son camp porte le portrait et le nom du héros qui se défend')
  // L'étape ne se dit que sous un titre qui n'est pas le sien, et le héros que son jet nomme n'y est pas redit (`ecran.ts`).
  const lignesDEtape = zone(v, 'fenetre.etape').map((e) => e.texte)
  assert.ok(lignesDEtape.length <= 1 && lignesDEtape.every((texte) => texte === 'Défense'), `l’étape de la Défense, dont le jet nomme le héros, ne redit pas ${defenseur.nom} : ${JSON.stringify(lignesDEtape)}`)
  noter(`Défense ouverte par les minuteurs : ${corps(v)} ; à ${defenseur.nom}`)
  await capturer('2928-6c-5-defense')
  const [jetDeDefense, reagir] = [enFocus(v).id, 'jetRegler@cascade#reaction']
  assert.ok(ouverts(v).includes(reagir), 'avant le jet, la réaction se dessine')
  noter(`gestes dessinés avant la Défense : ${ouverts(v).join(', ')}`)
  await cliquerBouton(bouton(enFocus(v)))
  v = await vue()
  assert.ok(zone(v, 'fenetre.corps').some((e) => e.type === 'jet' && e.verdict), 'le jet de Défense tombe')
  assert.ok([jetDeDefense, reagir].every((id) => !ouverts(v).includes(id)), 'le jet de Défense tombé, ni le jet ni la réaction ne se redessinent (#2936)')
  noter(`gestes dessinés après la Défense : ${ouverts(v).join(', ')}`)
  await capturer('2928-6c-5b-defense-jet')
  await cliquerBouton(bouton(enFocus(v)))
  await attendreLaVue("v.projection.fenetre?.etape?.genre !== 'jetDeDefense' && v.projection.combat.round === 2", 60000)
  v = await vue()
  noter(`Défense confirmée : fenêtre « ${zone(v, 'fenetre.titre')[0]?.texte ?? 'aucune'} », round ${v.projection.combat.round}`)
  await capturer('2928-6c-6-apres-defense')
}
/** Le combat joué en joueur pressé jusqu'à ce que `fini(v)` tienne : chaque fenêtre à l'Entrée, ou par la première
 *  valeur ouverte et non pressée de ses choix, gestes ou réglages, quand aucun n'a le focus, chaque tour une charge
 *  ou une attaque cliquée sur la case de la première cible (`caseDeLaCible`), sinon la fin du tour ; `quoi` nomme ce
 *  qu'on attend. Les publications entre deux gestes ont leur propre borne. */
async function jouerEnJoueurPresse(fini, quoi) {
  await cliquerBouton('Combat')
  await waitFor(session, '!!globalThis.wfrpEcran?.cases && wfrpEcran.boutons.length > 0', { timeoutMs: 120000 })
  let v = await vue()
  let pas = 0
  let publicationsPassives = 0
  while (!fini(v)) {
    const c = v.projection.combat
    assert.ok(c, `${quoi} : le combat n'est plus publié après ${pas} gestes`)
    if (!v.projection.fenetre && !(c.intention && c.cibles.liste.length) && c.barre.forme !== 'ouverte') {
      assert.ok(publicationsPassives < 600, `${quoi} : ${publicationsPassives} publications consécutives sans geste après ${pas} gestes`)
      await marquer()
      await nouvelEcran(FIL_DE_LA_PAGE_MS)
      publicationsPassives++
      v = await vue()
      continue
    }

    assert.ok(pas < 600, `${quoi} : rien après ${pas} gestes, combat ${c.fin ?? 'en cours'}`)
    const offres = zone(v, 'combat.offres').flatMap((e) => e.valeurs).filter((b) => !b.refus)
    const choixDeLaFenetre = [...zone(v, 'fenetre.gestes'), ...zone(v, 'fenetre.reglages')]
    const valeur = choixDeLaFenetre.some((g) => g.focus) ? null : choixDeLaFenetre.flatMap((g) => (g.type === 'choix' ? g.valeurs : [])).find((b) => !b.refus && !b.presse)
    if (v.projection.fenetre && valeur) await cliquerBouton(bouton(valeur))
    else if (v.projection.fenetre) {
      await marquer()
      await realKey(session, { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
      await nouvelEcran()
    } else if (c.intention && c.cibles.liste.length) await cliquerCase(caseDeLaCible(v, c.cibles.liste[0]))
    else await presserLOffre(offres.find((o) => !c.intention && (o.id === 'charge' || o.id === 'attaque')) ?? offres.find((o) => o.id === 'fin-de-tour'))
    pas++
    publicationsPassives = 0
    v = await vue()
  }
  return v
}

/**
 * Le parcours `critique` : la fenêtre du round à l'Entrée, puis le combat joué en joueur pressé (chaque fenêtre à l'Entrée, ou par
 * la première valeur ouverte de ses choix quand aucun geste n'a le focus, chaque tour une charge ou une attaque cliquée
 * sur la case de la première cible, en vue ou non, sinon la fin du tour) jusqu'au premier Coup Critique, dont la fenêtre dit la localisation et
 * les effets.
 */
export async function parcoursCritique() {
  const v = await jouerEnJoueurPresse((x) => etape(x) === 'critique', 'aucun Coup Critique')
  assert.ok(element(v, 'fenetre.corps', 'critique/localisation'), 'la fenêtre dit la localisation du Coup Critique')
  noter(`Coup Critique : ${zone(v, 'fenetre.titre')[0].texte} ; ${zone(v, 'fenetre.corps').map((e) => e.valeur ?? e.texte).join(' / ')}`)
  await capturer('3328-f1-coup-critique')
}

/**
 * Le parcours `fin` : le combat joué de même jusqu'à sa fin, la dernière séquence poursuivie, puis la fenêtre de la fin qui tient
 * la main, sa sortie en focus ; sa sortie à l'Entrée rend la main à la scène.
 */
export async function parcoursFin() {
  let v = await jouerEnJoueurPresse((x) => !!x.projection.combat?.fin && !!x.projection.fenetre && !x.projection.fenetre.etape, 'aucune fin du combat')
  const [titre] = zone(v, 'fenetre.titre')
  const sortie = zone(v, 'fenetre.gestes').find((g) => g.focus)
  assert.ok(titre && sortie, `la fin du combat tient la main, sa sortie en focus : ${JSON.stringify(v.projection.fenetre)}`)
  noter(`Fin du combat : ${titre.texte} ; « ${sortie.libelle} » en focus`)
  await capturer('3328-g1-fin-du-combat')
  await marquer()
  await realKey(session, { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
  await nouvelEcran()
  v = await vue()
  assert.ok(!v.projection.combat, 'la sortie rend la main à la scène')
  noter(`« ${sortie.libelle} » à l’Entrée : la scène reprend${v.projection.fenetre ? `, ${zone(v, 'fenetre.titre')[0]?.texte} tient la main` : ''}`)
  await capturer('3328-g1-apres-la-fin')
}
