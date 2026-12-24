/**
 * LA SORTIE D'UN COMBAT PAR LA FUITE (MyEdO/game#7448) : un combattant libre de tout Engagement quitte la rencontre depuis
 * une issue du plateau, pour son Mouvement. Le livre fait finir un combat à la fuite d'un camp sans dire où elle s'achève :
 * l'issue et son coût sont une valeur maison (`actions.json`, `sortie-du-combat`). Purs, ces prédicats ne lisent que le
 * porteur, son combat, sa scène et le catalogue. LDB 13 l.19 ; LDB 15 l.61 ; CRB 032 l.122 ; CRB 033 l.19 ; CRB 035 l.55
 */
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { distanceEntre } from '../../engine/grid';
import { echelleDe } from '../../geometry/grid';
import type { RaisonDuRefus } from '../../engine/journal';
import { nomDe } from '../../engine/nom';
import { isFrenzied } from '../../engine/psychology';
import type { Combatant } from '../../engine/types';
import type { BattleState } from '../etat';
import { refusDuMouvement } from '../mount';
import { memeNiveau } from '../monde/espaceDeLaScene';
import { footprintN, footprintTiles, porteeDuContact } from '../monde/footprint';
import { isMerScene, rectJouable, type Scene } from '../monde/scene';
import { refusDeFuirSousEffet, refusDeLaMontureEmportee, refusDuBinome } from '../refusDuTour';
import { adversairesEngages } from './surnombre';

/** Le plateau se quitte-t-il à pied ? La mer n'a pas d'issue. */
export const plateauAQuitter = (scene: Scene | null): scene is Scene => !!scene && !isMerScene(scene);

/** `c` se tient-il sur une issue du plateau : au bord de sa zone jouable, ou sur un de ses points d'entrée, hors
 *  l'ancre d'un adversaire (`EncounterDef.adversaire`) ? Au déplacement libre, à la portée du contact (`porteeDuContact`)
 *  de ce bord, ou au-delà, ou d'un de ces points. */
export function surUneIssue(scene: Scene, c: Combatant, cat: Catalogue): boolean {
  const { pos } = c;
  if (!pos) return false;
  const r = rectJouable(scene);
  const ancres = new Set(scene.encounters.map((e) => e.adversaire?.id));
  const entrees = Object.entries(scene.entryPoints ?? {}).flatMap(([id, e]) => (!ancres.has(id) && memeNiveau(scene, e, pos, cat) ? [e] : []));
  if (scene.deplacement === 'libre') {
    const portee = porteeDuContact(scene), auBord = (v: number, debut: number, cote: number) => Math.min(v - debut, debut + cote - v) <= portee;
    return auBord(pos.x + 0.5, r.x, r.w) || auBord(pos.y + 0.5, r.y, r.h) || entrees.some((e) => distanceEntre(echelleDe(scene), pos, e) <= portee);
  }
  return footprintTiles(pos, footprintN(c, cat)).some(({ x, y }) =>
    x === r.x || y === r.y || x === r.x + r.w - 1 || y === r.y + r.h - 1 || entrees.some((e) => e.x === x && e.y === y));
}

/** Le refus de quitter le combat à `active`, `null` s'il le peut. */
export function refusDeQuitterLeCombat({ scene, battle, active }: { scene: Scene | null; battle: BattleState; active: Combatant }, cat: Catalogue): RaisonDuRefus | null {
  if (isFrenzied(active)) return { motif: 'frenzyOnly' };
  if (battle.occasion?.proie === active.id || (battle.accules?.ids.includes(active.id) && battle.round <= battle.accules.jusqua)) return { motif: 'accule' };
  if (adversairesEngages({ battle, active }, cat).length) return { motif: 'alreadyEngaged' };
  if (!plateauAQuitter(scene) || !surUneIssue(scene, active, cat)) return { motif: 'horsDIssue' };
  const mouvement = refusDuMouvement(battle, active, echelleDe(scene), cat);
  return refusDeFuirSousEffet(active) ?? refusDuBinome(scene, battle, active, cat) ?? refusDeLaMontureEmportee(battle, active, cat) ?? (mouvement && { motif: mouvement, qui: nomDe(active) });
}
