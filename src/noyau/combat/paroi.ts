/**
 * Le grimpeur sur sa paroi ou son échelle, d'un Tour à l'autre (fiche `escalade`) : ses mains, les mètres qu'il gagne, et ce
 * qui lui fait lâcher prise. LDB 15 l.55-57 ; CRB 032 l.13-15
 */
import type { Combatant, EffectSource } from '../../engine/types';
import { flowFromEffects } from '../../engine/flowCore';
import { activeLoadout, deuxMainsUtilisables, loadoutVide } from '../../engine/items/lots';
import { setCompatibleAvecSangle } from '../../engine/items/armesDuPorteur';
import { effectiveMovement } from '../../engine/encumbrance';
import { nomDe } from '../../engine/nom';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Effect } from '../../data/schemas/defs-scenes/effets';
import { bus, EVT } from '../bus';
import { evDuGeste, prolonger } from '../combatLog';
import { tenirLaPanoplie } from './pieces';
import { touchActors } from '../combatOrParty';
import { libelleDeLEntite } from '../codex/mots/noms';
import type { Get, Set } from '../flowTypes';
import { sansChoix } from '../infraction';
import { applyZoneCrossings } from '../combatPlacement';
import { appuiSousLaParoi } from '../monde/climbMove';
import { arriveeOccupee } from '../monde/combatGeometry';
import { inBattleId } from '../monde/combatants';
import type { Pt } from '../monde/path';
import { metresDEscalade } from '../monde/escalade';
import { placeCombatant } from '../monde/spawn';
import { refusSetDejaChange } from '../refusDuTour';
import { runCombatFlow } from './triggeredTest';

const FICHE = 'escalade';
const SOURCE: EffectSource = { kind: 'regle', id: FICHE };

/** `c` libère ses deux mains pour grimper : il range ce qu'il tient par le changement de set du Tour. Rend `false` s'il ne le
 *  peut pas. LDB 15 l.57 ; LDB 13 l.106 ; CRB 032 l.15 */
export function libererLesMains(get: Get, set: Set, c: Combatant): boolean {
  const { battle, catalogue: cat } = get();
  if (!deuxMainsUtilisables(c, cat)) return false;
  const tenu = activeLoadout(c);
  if (!tenu?.main && !tenu?.secondaire) return true;
  if (!battle || refusSetDejaChange(battle)) return false;
  const vide = loadoutVide(c);
  if (!setCompatibleAvecSangle(c, vide, cat)) return false;
  tenirLaPanoplie(get, set, sansChoix('mainsVidees'), c, vide.id);
  return true;
}

/** Les mètres qu'une réussite à 0 DR gagne à `c` dans le Tour : la moitié de son Mouvement sur une paroi, tout son Mouvement de
 *  plus sur une échelle. LDB 15 l.55-57 ; CRB 032 l.13-15 */
export const metresDuTourDEscalade = (get: Get, c: Combatant, echelle: boolean): number =>
  effectiveMovement(c, get().catalogue) / (echelle ? 1 : 2);

/** `c` gagne `metres` vers `arrivee`, ou vers sa case de départ en `retour` : au bout, il quitte la paroi et traverse les zones
 *  de l'arrivée ; sinon il y reste jusqu'à son prochain geste. LDB 15 l.55-57 ; CRB 032 l.13-15 */
export function gravir(get: Get, set: Set, c: Combatant, arrivee: Pt, metres: number, retour = false): void {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !scene || !c.pos) return;
  const depart = { ...c.pos };
  const total = metresDEscalade(scene, depart, arrivee), avant = c.escalade?.gravis ?? 0;
  const gravis = Math.min(total, Math.max(0, avant + (retour ? -metres : metres)));
  const franchie = gravis === total && !retour && !arriveeOccupee(scene, battle, c, arrivee, cat);
  if (franchie) placeCombatant(c, scene, arrivee, cat, battle);
  if (franchie || gravis === 0) c.escalade = undefined;
  else c.escalade = { arrivee: { ...arrivee }, gravis };
  const fait = evDuGeste('deplacement', { id: c.id, nom: nomDe(c) }, { verbe: 'grimper', metres: Math.abs(gravis - avant), reste: retour ? gravis : total - gravis });
  set((s) => (s.battle ? { battle: { ...s.battle, moveSnapshot: null, log: prolonger(s, s.battle.log, [fait]) } } : {}));
  set(touchActors(get()));
  bus.emit(EVT.SCENE_DIRTY);
  if (franchie) applyZoneCrossings(get, set, c, depart, [{ ...arrivee }]);
}

/** `c`, sur sa paroi, lâche prise et tombe de la hauteur où il est : sous l'État `etat` de la fiche `escalade`, ou mort.
 *  LDB 15 l.80-84 */
export function lacherPrise(get: Get, set: Set, c: Combatant, etat?: string): void {
  const { battle, scene, catalogue: cat } = get();
  const { escalade } = c;
  if (!battle || !scene || !escalade || !c.pos || inBattleId(battle, c.id) !== c) return;
  if (etat !== undefined && !entreeDe('regles', FICHE, cat)?.lachePrise?.some((id) => id === etat)) return;
  const appui = appuiSousLaParoi(scene, c.pos, escalade.arrivee, escalade.gravis, (p) => !arriveeOccupee(scene, battle, c, p, cat), cat);
  c.escalade = undefined;
  if (appui) placeCombatant(c, scene, appui.to, cat, battle);
  bus.emit(EVT.SCENE_DIRTY);
  if (!appui || c.dead) return;
  runCombatFlow({ get, set, target: c, caster: c, label: libelleDeLEntite(SOURCE, cat), opsCtx: { source: SOURCE, auteurId: null } },
    flowFromEffects<Effect>([{ type: 'ops', on: 'target', ops: [{ op: 'fall', hauteur: { metres: appui.metres } }] }]));
}
