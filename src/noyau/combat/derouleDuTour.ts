import type { Get } from '../flowTypes';
import type { Combatant } from '../../engine/types';
import { refusDIncantationLibre } from '../refusDuTour';
import { barriereFranchie, zonesEnJeu, poseurDeLaZone } from '../monde/zones';
import { cheminsDepuis } from '../monde/path';
import type { Pt } from '../monde/path';
import { chooseEnemyAction } from '../monde/ai';
import { nouveauMemoDeLaDecision } from '../monde/ai/contrat';
import type { EnemyAction, EnemyTurnInput } from '../monde/ai/contrat';
import { moveEnv } from '../monde/combatGeometry';

/** L'incantation que l'IA joue en Action gratuite avant l'`action` décidée : la meilleure de celles que le verdict du joueur
 *  ouvre (`refusDIncantationLibre`), sauf quand son Action est elle-même une magie que la gratuite lui fermerait, ou une prière qu'elle romprait ; `null`
 *  sans elle. Politique maison. CRB 021 l.728 */
export function incantationLibreVoulue(get: Get, enemy: Combatant, input: EnemyTurnInput, action: EnemyAction): Extract<EnemyAction, { kind: 'incantation' | 'incantationDeZone' }> | null {
  const { catalogue: cat } = get();
  const battle = get().battle!;
  const spells = input.spells.filter((sp) => sp.supportUid === undefined && !refusDIncantationLibre(battle, enemy, sp.data, cat));
  if (!spells.length) return null;
  if (action.kind === 'focalisation' || action.kind === 'prier' || ((action.kind === 'incantation' || action.kind === 'incantationDeZone') && !spells.some((sp) => sp.id === action.spell))) return null;
  const voulue = chooseEnemyAction({ ...input, spells, sansAction: false, incantationSeule: true, memoDeLaDecision: nouveauMemoDeLaDecision() });
  return voulue.kind === 'incantation' || voulue.kind === 'incantationDeZone' ? voulue : null;
}

/** Le point le plus loin de `chemin` où le geste de déplacement du joueur mène `c`, au corps `geom`, sans éprouver une barrière. VDM 27 l.122-129 */
export function etapeSansBarriere(get: Get, c: Combatant, geom: Combatant, chemin: readonly Pt[]): Pt | undefined {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !scene) return undefined;
  const chemins = cheminsDepuis(scene, chemin[0], moveEnv(scene, battle, geom, cat), cat);
  return chemin.slice(1).reverse().find((p) => {
    const trajet = chemins.vers(p);
    return !!trajet && !eprouveUneBarriere(get, c, geom, trajet);
  });
}

/** `c`, au corps `geom`, doit-il sur `trajet` le Test d'une barrière ? VDM 27 l.122-129 */
export const eprouveUneBarriere = (get: Get, c: Combatant, geom: Combatant, trajet: readonly Pt[]): boolean => {
  const { battle, scene, catalogue: cat } = get();
  return !!battle && zonesEnJeu({ battle }, cat).some((z) => barriereFranchie(z, c, trajet, poseurDeLaZone(z, battle.combatants), scene, cat, { ...geom, pos: c.pos }));
};
