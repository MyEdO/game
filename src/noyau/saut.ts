/**
 * LE SAUT EN COMBAT — ce que l'actif peut franchir d'un saut de sa case, et ce qui le lui refuse (`sautsDuTour`,
 * `refusDeSaut`), lus par l'offre de la barre, la zone peinte, le clic et l'IA. Purs : le geste se joue au clic
 * (`jouerLeSaut`, `combat/gestes/champ.ts`). LDB 15 l.76 ; CRB 032 l.21-23, l.39
 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { chebyshev } from '../engine/grid';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { mouvementDeSaut, porteesDuSaut } from '../engine/movement';
import { nomDe } from '../engine/nom';
import { campOf } from '../engine/relations';
import type { Combatant } from '../engine/types';
import { echelleDe } from '../geometry/grid';
import type { BattleState } from './etatDeBataille';
import { arriveeOccupee, moveEnv } from './monde/combatGeometry';
import { corpsDuCouple } from './monde/combatants';
import {
  auContact,
  footprintTiles,
} from './monde/footprint';
import { planJump, rattrapeurDuSaut, type JumpPlan } from './monde/jumpMove';
import {
  atterrissagesDeSaut,
  traverseeDuSaut,
  type Pt,
  coteEn,
} from './monde/path';
import { poseEn } from './monde/poseDuCorps';
import type { Scene } from './monde/scene';
import { casesParcourues, fuitSonAdversaire, mountOf, movementRemaining, refusEnVol } from './mount';
import { coutDeLAction, refusActionIndisponible, refusCoque, refusDeMarcher, refusEngage, refusPriereImposee, refusRampe } from './refusDuTour';
import { isOutOfAction } from '../engine/poseDesEtats';

/** Un saut de l'actif : sa case d'arrivée, les cases qu'il dépense, son plan (`planJump`), ce que son Test prend au Tour,
 *  et ce qui le refuse. */
export interface SautDuTour {
  arrivee: Pt;
  cases: number;
  plan: Exclude<JumpPlan, { kind: 'none' }>;
  prendLAction: boolean;
  refus: RaisonDuRefus | null;
}

/** L'élan de l'actif `c` vers `arrivee`, en cases : le Mouvement de ce Tour, quand il est tout entier une ligne droite qui
 *  mène à sa case dans la direction du saut. LDB 15 l.76 */
function elanDuSaut(battle: BattleState, c: Combatant, arrivee: Pt): number {
  const depart = battle.moveSnapshot?.pos[c.id];
  if (!depart || !c.pos) return 0;
  const [dx, dy] = [c.pos.x - depart.x, c.pos.y - depart.y];
  const droit = Math.sign(dx) === Math.sign(arrivee.x - c.pos.x) && Math.sign(dy) === Math.sign(arrivee.y - c.pos.y);
  return droit && Math.abs(dx) + Math.abs(dy) === casesParcourues(battle) ? casesParcourues(battle) : 0;
}

/** Les sauts de `c` depuis sa case, sur la géométrie de sa monture s'il est monté, chacun avec son refus ; un saut dont
 *  l'échec ne tomberait sur rien (`planJump`) n'en est pas un. LDB 14 l.177 ; LDB 15 l.76 ; CRB 032 l.21 ; CRB 034 l.17 ; CRB 036 l.239 ; CRB 115 l.37 */
export function sautsDuTour(scene: Scene | null, battle: BattleState, c: Combatant, cat: Catalogue): SautDuTour[] {
  if (!scene || !c.pos) return [];
  const corps = mountOf(battle, c) ?? c;
  const echelle = echelleDe(scene);
  const mouvement = mouvementDeSaut(corps, cat);
  const jump = porteesDuSaut(mouvement, echelle, cat).max;
  const env = { ...moveEnv(scene, battle, corps, cat), traverse: traverseeDuSaut(corps, cat), blocked: new Set<string>(), jump }, { foot, footSerre } = env;
  const appuiAdmissible = (appui: Pt) => !arriveeOccupee(scene, battle, corps, appui, cat);
  const sauteur = { foot, footSerre, tombants: corpsDuCouple(battle, c).map((k) => k.id), appuiAdmissible };
  const def = entreeDe('actions', 'saut', cat);
  return atterrissagesDeSaut(scene, c.pos, env, cat).flatMap((arrivee): SautDuTour[] => {
    // CRB 032 l.21
    const aPortee = battle.combatants.filter((x) => campOf(x) === campOf(c) && x.pos && !isOutOfAction(x, cat) && !sauteur.tombants.includes(x.id)
      && [arrivee, c.pos!].some((p) => auContact(scene, x, poseEn(scene, corps, p, cat), cat)));
    const plan = planJump(scene, c.pos!, arrivee, mouvement, elanDuSaut(battle, c, arrivee), cat, sauteur, rattrapeurDuSaut(aPortee, cat));
    if (plan.kind === 'none') return [];
    const cases = chebyshev(arrivee, c.pos!);
    const prendLAction = plan.kind === 'test' && !!def && coutDeLAction(def, c) === 'action';
    const refus: RaisonDuRefus | null = !footprintTiles(arrivee, coteEn(scene, arrivee, env, cat)).every((p) => appuiAdmissible({ ...p, z: arrivee.z })) ? { motif: 'arriveeOccupee', qui: nomDe(c) }
      : cases > movementRemaining(battle, c, echelle, cat, fuitSonAdversaire(battle, c, arrivee, echelle)) ? { motif: 'mouvementInsuffisant', qui: nomDe(c), cout: cases, geste: 'franchirLeGouffre' }
        : prendLAction ? refusDuTestDeSaut(battle, c, cat) : null;
    return [{ arrivee, cases, plan, prendLAction, refus }];
  });
}

/** Le Test de saut qui prend l'Action est refusé quand elle n'est pas à prendre, ou due à une Prière. LDB 13 l.86-88 ;
 *  LDB 40 l.71 ; CRB 034 l.17 */
function refusDuTestDeSaut(battle: BattleState, c: Combatant, cat: Catalogue): RaisonDuRefus | null {
  if (battle.acted) return { motif: 'testSansAction', qui: nomDe(c), test: 'saut' };
  return refusActionIndisponible(battle, c, cat) ?? refusPriereImposee(c);
}

/** Verdict du saut, lu par le gate `saut-possible` et `sautsOuverts` : ce qui retient le corps sur sa case, puis le refus
 *  du plus court de ses sauts quand tous sont refusés. LDB 15 l.45, l.76 ; LDB 16 l.35 ; LDB 85 l.435 */
export function refusDeSaut(scene: Scene | null, battle: BattleState, c: Combatant, cat: Catalogue): RaisonDuRefus | null {
  const retenu = refusEnVol(battle, c) ?? refusCoque(c) ?? refusEngage(battle.combatants, c, cat) ?? refusRampe(c, cat) ?? refusDeMarcher(scene, battle, c, cat);
  if (retenu) return retenu;
  const sauts = sautsDuTour(scene, battle, c, cat);
  if (!sauts.length) return { motif: 'aucunGouffre' };
  return sauts.some((s) => !s.refus) ? null : sauts.reduce((a, b) => (b.cases < a.cases ? b : a)).refus;
}
