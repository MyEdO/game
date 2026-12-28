// LE MONDE D'UNE RECETTE : attendu posé, regardé sous un regard et un cadrage donnés, le groupe qu'on y mène.
import { auMonde, cliquerCase, ecranPose, fermerLesFenetres } from './gestes.mjs'
import { PUBLICATION_MS, attendreLaVue, ecran, lieu, marquer, noter, nouvelEcran, realKey, session, vue, waitFor } from './seance.mjs'
import assert from 'node:assert/strict'
import { FIL_DE_LA_PAGE_MS } from '../servir.mjs'

/** Le groupe mené à la case `c` par un clic sur elle. */
export async function menerLeGroupe(c) {
  await cliquerCase(c)
  await attendreLaVue(`v.projection.exploration?.groupe.join() === '${c.x},${c.y}'`)
}

/** La caméra posée au cadrage `cadrage` par `wfrpCadrer`, nommé `nom` à son refus : la caméra posée. */
export async function cadrer(cadrage, nom) {
  await marquer()
  const reponse = JSON.parse(await lieu.rappeler(session, 'wfrpCadrer', JSON.stringify(cadrage)))
  assert.equal(reponse.ok, true, `${nom} : ${JSON.stringify(reponse.erreur)}`)
  await nouvelEcran(PUBLICATION_MS)
  return reponse.camera
}

/** Le monde posé : le modèle de chaque coque de la vue (`wfrpEcran.coques`), la base de chaque corps dessiné
 *  (`wfrpEcran.corps`) et les modèles des arêtes (`wfrpEcran.aretes_lues`), que Godot tire en GLB, chacun lu d'un bloc
 *  sur le fil de la page. */
export async function attendreLeMonde() {
  const v = await vue()
  const coques = Object.keys(v.corps.coques)
  const bases = Object.fromEntries(Object.entries(v.corps.combattants).map(([id, c]) => [id, c?.base ?? null]))
  await waitFor(session, `(() => { const e = globalThis.wfrpEcran; return !!e?.coques && e.aretes_lues
    && ${JSON.stringify(coques)}.every((id) => e.coques.includes(id))
    && Object.entries(e.corps).every(([id, c]) => c.base === (${JSON.stringify(bases)}[id] ?? null)) })()`, { timeoutMs: 300000, evaluerMs: FIL_DE_LA_PAGE_MS })
  noter(`monde posé : coques ${coques.join(', ') || 'aucun'}, corps ${Object.keys((await ecran()).corps).join(', ') || 'aucun'}`)
}

/** Le regard `regard` pris à la touche V, regard après regard (`plateau.regardSuivant`). */
export async function prendreLeRegard(regard) {
  for (let v = await vue(); v.plateau.regard !== regard; v = await vue()) {
    const suivant = v.plateau.regardSuivant
    await realKey(session, { key: 'v', code: 'KeyV', windowsVirtualKeyCode: 86 }, { delaiEntreeMs: FIL_DE_LA_PAGE_MS })
    await attendreLaVue(`v.plateau.regard === '${suivant}'`, 300000)
  }
}

/** La ligne d'engagement de la scène `magie` (`src/scenes/test-scenarios/magie.ts`, `engager-le-combat`), sa colonne. */
const LIGNE_D_ENGAGEMENT = 16
/** Le groupe mené au combat de la scène `magie` comme un joueur l'y mène : à chaque pas, un clic sur la case de sa
 *  rangée la plus avancée vers la ligne d'engagement qui montre le monde (`auMonde`), chaque fenêtre fermée à l'Entrée,
 *  jusqu'au combat. */
export async function engagerLeCombat() {
  for (let pas = 0; !(await vue()).projection.combat; pas++) {
    const v = await fermerLesFenetres()
    if (v.projection.combat) return
    assert.ok(pas < 8, `le groupe gagne la ligne d'engagement : groupe en ${v.projection.exploration?.groupe}`)
    const publie = await ecranPose()
    const [gx, gy] = v.projection.exploration.groupe
    const z = v.projection.exploration.etage ?? 0
    const vers = Array.from({ length: LIGNE_D_ENGAGEMENT - gx }, (_, i) => LIGNE_D_ENGAGEMENT - i).find((x) => publie.cases[`${x},${gy},${z}`] && auMonde(publie, publie.cases[`${x},${gy},${z}`]))
    assert.ok(vers, `une case de la rangée ${gy} vers l'est montre le monde, dans le cadre ${publie.cadre} et sous aucun panneau`)
    await cliquerCase({ x: vers, y: gy, z })
    await attendreLaVue(`!!v.projection.fenetre || !!v.projection.combat || v.projection.exploration?.groupe.join() === '${vers},${gy}'`)
  }
}
