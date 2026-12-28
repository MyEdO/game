// LES PARCOURS DE L'EXPLORATION.
import { actif, bouton, capturer, cliquerBouton, cliquerCase, ecranPose, etape, fermerLesFenetres, tenirJusqua, zone } from '../pilotage/gestes.mjs'
import { attendreLaVue, ecran, evaluate, noter, realKey, session, surLaVue, vue, waitFor } from '../pilotage/seance.mjs'
import assert from 'node:assert/strict'

/**
 * Le parcours `exploration` (`--scenario porte-close`) : l'entrée de la scène poursuivie à l'Entrée, le groupe à sa case, la porte
 * ouverte par le bouton de son geste d'exploration, puis un clic sur une case du réduit qui y mène le groupe.
 */
export async function parcoursExploration() {
  await cliquerBouton('Combat')
  await waitFor(session, '!!globalThis.wfrpEcran?.cases && wfrpEcran.boutons.length > 0', { timeoutMs: 120000 })
  let v = await vue()
  assert.equal(etape(v), 'entreeEnScene', 'l’entrée de la scène tient la main')
  assert.deepEqual(zone(v, 'exploration.gestes'), [], 'une fenêtre tient la main : aucun geste d’exploration')
  await capturer('3328-e1-1-entree')
  v = await fermerLesFenetres()
  const x = v.projection.exploration
  assert.ok(x, 'hors combat, la vue est celle de l’exploration')
  assert.deepEqual(x.heros.map((h) => h.pos), x.heros.map(() => [...x.groupe, x.etage ?? 0]), 'chaque héros se tient à la case du groupe')
  noter(`Entrée : l’entrée de la scène poursuivie ; groupe en ${x.groupe}, gestes ${zone(v, 'exploration.gestes').map((b) => b.libelle).join(' | ')}`)
  await capturer('3328-e1-2-exploration')
  const porte = zone(v, 'exploration.gestes').find((b) => b.jeu.suite?.some((a) => a.type === 'actionnerLaPorte'))
  assert.ok(porte, 'la porte fermée s’ouvre par un bouton')
  await cliquerBouton(bouton(porte))
  noter(`bouton « ${porte.libelle} » cliqué`)
  const reduit = { x: 4, y: 1 }
  await cliquerCase(reduit)
  await attendreLaVue(`v.projection.exploration?.groupe.join() === '${reduit.x},${reduit.y}'`)
  noter(`clic sur la case ${reduit.x},${reduit.y} : le groupe y marche`)
  await capturer('3328-e1-3-reduit')
}

/**
 * Le parcours `relief` (`--scenario grimpant`, #3476) : la fenêtre du round à l'Entrée, le chasseur sur son plateau de 4 m ; un
 * clic sur une case du plateau à une case de lui, au bord de la falaise, en montre l'aperçu : la case cliquée est
 * celle de la surface sous le pointeur, à sa hauteur.
 */
export async function parcoursRelief() {
  await cliquerBouton('Combat')
  await waitFor(session, '!!globalThis.wfrpEcran?.cases && wfrpEcran.boutons.length > 0', { timeoutMs: 120000 })
  await capturer('3476-r1-round')
  let v = await fermerLesFenetres()
  const heros = actif(v)
  assert.equal(heros?.camp, 'heros', 'un héros est actif')
  const plateau = v.cases.filter((c) => c.zone === 'marche' && c.cout === 1 && c.case.y === 2)
  assert.ok(plateau.length > 0, `une case du bord du plateau à une case de ${heros.nom} en ${heros.pos}`)
  const vers = plateau[0].case
  await cliquerCase(vers)
  v = await vue()
  assert.deepEqual([v.projection.combat.apercu?.genre, v.projection.combat.apercu?.case], ['deplacement', [vers.x, vers.y, vers.z ?? 0]], 'la case cliquée est celle du plateau sous le pointeur')
  noter(`clic sur (${vers.x}, ${vers.y}), au bord du plateau de 4 m : son aperçu`)
  await capturer('3476-r2-plateau')
}

/** Une case du couloir de l'étage du relais (`fenetre-ecuries`), que le groupe atteint depuis sa case de départ. */
const COULOIR_DE_L_ETAGE = { x: 5, y: 4, z: 1 }
/**
 * Le parcours `etage` (`--scenario fenetre-ecuries`, #3476) : l'entrée de la scène poursuivie à l'Entrée, le groupe à l'étage du
 * relais ; un clic sur une case du couloir de l'étage y mène le groupe : la case cliquée est celle du plancher sous le
 * pointeur, à sa couche, pas celle de la salle basse dessous.
 */
export async function parcoursEtage() {
  await cliquerBouton('Combat')
  await waitFor(session, '!!globalThis.wfrpEcran?.cases && wfrpEcran.boutons.length > 0', { timeoutMs: 120000 })
  const v = await fermerLesFenetres()
  assert.equal(v.projection.exploration?.etage, 1, 'le groupe se tient à l’étage du relais')
  await capturer('3476-c4-1-etage')
  const couloir = COULOIR_DE_L_ETAGE
  await cliquerCase(couloir)
  await attendreLaVue(`v.projection.exploration?.groupe.join() === '${couloir.x},${couloir.y}' && v.projection.exploration.etage === ${couloir.z}`)
  noter(`clic sur la case ${couloir.x},${couloir.y} du couloir de l’étage : le groupe y marche, à l’étage`)
  await capturer('3476-c4-2-couloir')
}

/**
 * Le parcours `regards` (`--scenario fenetre-ecuries`, #3476) : l'entrée de la scène poursuivie à l'Entrée, le groupe à l'étage du
 * relais ; en tactique, D tenue fait glisser la caméra, Origine la ramène au groupe ; la touche V passe du regard
 * tactique au plateau, où un clic au point publié d'une case du couloir, sans autre geste, y mène le groupe
 * (#4031), puis à l'immersion ; en immersion, une touche de marche
 * tenue (Z, Q, S ou D) mène le groupe à une case voisine, que le noyau a jouée ; V rend la tactique.
 */
export async function parcoursRegards() {
  await cliquerBouton('Combat')
  await waitFor(session, '!!globalThis.wfrpEcran?.cases && wfrpEcran.boutons.length > 0', { timeoutMs: 120000 })
  const v = await fermerLesFenetres()
  assert.equal(v.plateau.regard, 'tactique', 'la partie commence en tactique')
  await capturer('3476-v1-tactique')
  const x0 = v.projection.exploration
  const cle = `${x0.groupe[0]},${x0.groupe[1]},${x0.etage ?? 0}`
  const [px] = (await ecranPose()).cases[cle]
  const D = { key: 'd', code: 'KeyD', windowsVirtualKeyCode: 68 }
  assert.ok(await tenirJusqua(D, `wfrpEcran.cases['${cle}'][0] < ${px - 20}`), `D tenue en tactique, la case du groupe glisse de plus de 20 px à gauche de ${px}`)
  noter(`D tenue en tactique : la caméra glisse, la case du groupe de ${Math.round(px)} à ${Math.round((await ecran()).cases[cle][0])} px`)
  await realKey(session, { key: 'Home', code: 'Home', windowsVirtualKeyCode: 36 })
  await waitFor(session, `Math.abs(wfrpEcran.cases['${cle}'][0] - ${px}) < 2`)
  noter('Origine : la caméra revient au groupe')
  const V = { key: 'v', code: 'KeyV', windowsVirtualKeyCode: 86 }
  const regarder = async (regard) => {
    await realKey(session, V)
    await attendreLaVue(`v.plateau.regard === '${regard}'`)
    noter(`V : le regard ${regard}`)
    await capturer(`3476-v2-${regard}`)
  }
  await regarder('plateau')
  const couloir = COULOIR_DE_L_ETAGE
  await cliquerCase(couloir)
  await attendreLaVue(`v.projection.exploration?.groupe.join() === '${couloir.x},${couloir.y}' && v.projection.exploration.etage === ${couloir.z}`)
  noter(`au plateau, sans autre geste après le regard, un clic au point publié de la case ${couloir.x},${couloir.y} du couloir y mène le groupe`)
  await regarder('immersion')
  const depart = (await vue()).projection.exploration
  const marches = [['z', 'KeyW', 87], ['q', 'KeyA', 65], ['s', 'KeyS', 83], ['d', 'KeyD', 68]]
  let arrivee = null
  for (const [key, code, windowsVirtualKeyCode] of marches) {
    const marche = `v.projection.exploration.groupe.join() !== '${depart.groupe.join()}' || v.projection.exploration.etage !== ${depart.etage}`
    if (await tenirJusqua({ key, code, windowsVirtualKeyCode }, surLaVue(marche))) {
      const x = (await vue()).projection.exploration
      arrivee = x
      noter(`${key.toUpperCase()} tenue : le groupe marche de ${depart.groupe} à ${x.groupe}, à l’étage ${x.etage}`)
      break
    }
  }
  assert.ok(arrivee, 'une touche de marche tenue mène le groupe à une case voisine')
  await capturer('3476-v3-immersion-marche')
  await realKey(session, V)
  await attendreLaVue("v.plateau.regard === 'tactique'")
  noter('V : la tactique, à la suite du groupe')
  await capturer('3476-v4-tactique-suivie')
}

/**
 * Le parcours `meteo` (`--scenario voyage`, #3625) : le village sous la pluie ; en tactique, des averses tombent dans le monde ; au
 * plateau, rien ne tombe ; en immersion, la pluie tombe autour de l'œil.
 */
export async function parcoursMeteo() {
  await cliquerBouton('Combat')
  await waitFor(session, '!!globalThis.wfrpEcran?.cases && wfrpEcran.boutons.length > 0', { timeoutMs: 120000 })
  await fermerLesFenetres()
  const meteo = async () => JSON.parse(await evaluate(session, "wfrpPont.appeler('monde')")).meteo
  const particules = (m) => (m?.pluie?.averses ?? []).reduce((n, a) => n + a.nombre, 0)
  let m = await meteo()
  assert.ok(particules(m) > 0, `en tactique, la pluie tombe : ${JSON.stringify(m)?.slice(0, 200)}`)
  noter(`tactique : ${m.pluie.averses.length} averses, ${particules(m)} particules`)
  await capturer('3625-m1-tactique-pluie')
  const V = { key: 'v', code: 'KeyV', windowsVirtualKeyCode: 86 }
  await realKey(session, V)
  await attendreLaVue("v.plateau.regard === 'plateau'")
  m = await meteo()
  assert.equal(m.pluie, null, 'au plateau, rien ne tombe')
  noter('plateau : rien ne tombe')
  await realKey(session, V)
  await attendreLaVue("v.plateau.regard === 'immersion'")
  assert.ok(particules(await meteo()) > 0, 'en immersion, la pluie tombe')
  await capturer('3625-m2-immersion-pluie')
  noter('immersion : la pluie tombe autour de l’œil')
}

/**
 * Le parcours `brume` (`--scenario brouillard`, #3625) : la clairière sous le brouillard ; en tactique, les nappes de la donnée ;
 * en immersion, aucune nappe et la brume de profondeur part de l'œil, plus serrée.
 */
export async function parcoursBrume() {
  await cliquerBouton('Combat')
  await waitFor(session, '!!globalThis.wfrpEcran?.cases && wfrpEcran.boutons.length > 0', { timeoutMs: 120000 })
  let v = await fermerLesFenetres()
  const meteo = async () => JSON.parse(await evaluate(session, "wfrpPont.appeler('monde')")).meteo
  let m = await meteo()
  assert.ok(m.nappes.length > 0 && m.pluie === null, `en tactique, les nappes du brouillard, rien ne tombe : ${JSON.stringify(m)?.slice(0, 200)}`)
  const loin = v.lumiere.brume.finCases
  noter(`tactique : ${m.nappes.length} nappes (${m.nappes.map((n) => n.alpha).join(', ')}), brume de profondeur à ${loin} cases du point visé`)
  await capturer('3625-b1-tactique-nappes')
  const V = { key: 'v', code: 'KeyV', windowsVirtualKeyCode: 86 }
  for (const regard of ['plateau', 'immersion']) {
    await realKey(session, V)
    await attendreLaVue(`v.plateau.regard === '${regard}'`)
  }
  v = await vue()
  m = await meteo()
  assert.equal(m.nappes.length, 0, 'en immersion, aucune nappe')
  assert.ok(v.lumiere.brume.depuisLOeil && v.lumiere.brume.finCases < loin, `en immersion, la brume part de l’œil, plus serrée : ${JSON.stringify(v.lumiere.brume)}`)
  noter(`immersion : brume depuis l’œil, de ${v.lumiere.brume.debutCases} à ${v.lumiere.brume.finCases} cases`)
  await capturer('3625-b2-immersion-brume')
}

/**
 * Le parcours `dialogue` (`--scenario dialogue-multi`) : l'entrée de la scène poursuivie à l'Entrée, un clic sur une case à côté de
 * Gustav, son offre « Parler » cliquée parmi les gestes d'exploration, la conversation dessinée, puis la première
 * réponse cliquée : l'interlocuteur suivant prend la parole.
 */
export async function parcoursDialogue() {
  await cliquerBouton('Combat')
  await waitFor(session, '!!globalThis.wfrpEcran?.cases', { timeoutMs: 120000 })
  await fermerLesFenetres()
  const pres = { x: 5, y: 4 }
  await cliquerCase(pres)
  await attendreLaVue(`v.projection.exploration?.groupe.join() === '${pres.x},${pres.y}'`)
  let v = await vue()
  const parler = zone(v, 'exploration.gestes').find((b) => b.jeu.suite?.some((a) => a.args?.[1] === 'parler'))
  assert.ok(parler, `à portée de Gustav, son offre « Parler » est un bouton : ${zone(v, 'exploration.gestes').map((b) => b.libelle).join(' | ')}`)
  noter(`clic sur la case ${pres.x},${pres.y} ; bouton « ${parler.libelle} »`)
  await capturer('3328-h1-1-a-portee')
  await cliquerBouton(bouton(parler))
  await attendreLaVue("v.zones['dialogue.reponses'].length > 0")
  v = await vue()
  noter(`${zone(v, 'dialogue.orateur')[0]?.texte} : ${zone(v, 'dialogue.replique')[0]?.texte} ; réponses ${zone(v, 'dialogue.reponses').map((b) => b.libelle).join(' | ')}`)
  await capturer('3328-h1-2-conversation')
  const orateur = zone(v, 'dialogue.orateur')[0]?.texte
  await cliquerBouton(bouton(zone(v, 'dialogue.reponses')[0]))
  await attendreLaVue(`v.zones['dialogue.orateur'][0]?.texte !== ${JSON.stringify(orateur)}`)
  v = await vue()
  noter(`réponse cliquée : ${zone(v, 'dialogue.orateur')[0]?.texte} prend la parole`)
  await capturer('3328-h1-3-interlocuteur-suivant')
}

/**
 * Le parcours `document` (`--scenario liasse-de-documents`) : l'entrée de la scène poursuivie à l'Entrée, le groupe à côté de la
 * liasse, son offre cliquée, « Chapitre 1 » puis « Lire » : le document se lit au centre ; « Refermer » rend la
 * conversation à la liasse.
 */
export async function parcoursDocument() {
  await cliquerBouton('Combat')
  await waitFor(session, '!!globalThis.wfrpEcran?.cases', { timeoutMs: 120000 })
  await fermerLesFenetres()
  const pres = { x: 2, y: 2 }
  await cliquerCase(pres)
  await attendreLaVue(`v.projection.exploration?.groupe.join() === '${pres.x},${pres.y}'`)
  let v = await vue()
  const parcourir = zone(v, 'exploration.gestes').find((b) => b.jeu.suite?.some((a) => a.args?.[1] === 'lire'))
  assert.ok(parcourir, `à portée de la liasse, son offre est un bouton : ${zone(v, 'exploration.gestes').map((b) => b.libelle).join(' | ')}`)
  await cliquerBouton(bouton(parcourir))
  for (const debut of ['Chapitre 1', 'Lire']) {
    await attendreLaVue(`v.zones['dialogue.reponses'].some((b) => b.libelle.startsWith('${debut}'))`)
    v = await vue()
    const reponse = zone(v, 'dialogue.reponses').find((b) => b.libelle.startsWith(debut))
    assert.ok(reponse, `la réponse « ${debut} » est un bouton : ${zone(v, 'dialogue.reponses').map((b) => b.libelle).join(' | ')}`)
    await cliquerBouton(bouton(reponse))
  }
  await attendreLaVue("v.zones['fenetre.corps'][0]?.id === 'lecture'")
  v = await vue()
  noter(`document « ${zone(v, 'fenetre.titre')[0]?.texte} » : ${zone(v, 'fenetre.corps')[0]?.texte.length} caractères`)
  await capturer('3328-i1-1-document')
  const refermer = zone(v, 'fenetre.gestes').find((b) => b.type === 'bouton')
  await cliquerBouton(bouton(refermer))
  await attendreLaVue("v.zones['dialogue.reponses'].length > 0 && !v.projection.fenetre")
  noter(`« ${refermer.libelle} » : la conversation revient à la liasse`)
  await capturer('3328-i1-2-referme')
}
