/** La porte commune des gestes du combat : la barre, l'entrée d'action et son refus. */
import type { Combatant, ShipPoste } from '../../../engine/types';
import type { Effect, Flow } from '../../../data/schemas/defs-scenes/effets';
import type { BattleState } from '../../etatDeBataille';
import type { Jeu } from '../../etat';
import { type ContexteDOffre } from '../../gestesOfferts';
import { type EtatDeLaBarre, actionGate, etatDeLaBarre } from '../../actionRegistry';
import { incantationEnCours } from '../../etapeDIncantation';
import type { RaisonDuRefus } from '../../../engine/raisonsDuRefus';
import type { Get, Set } from '../../flowTypes';
import type { CatalogueDeLaPartie } from '../../machinerieDuNoyau';
import { catalogueDu } from '../../../engine/catalogueDu';
import { refusHorsDAction } from '../../refusDuTour';
import { controlsCombatant } from '../../netOwnership';
import { refuserGesteDuSiege } from '../../refusVisible';
import type { GesteRetenu } from '../../pendings/cloture';
import { embarqueSurLEau, type PieceEchangee, piecesDeLEchange, type sautEnMarche } from '../../stationABord';
import { franchirLEntree, refusDEntrer } from '../../entree';
import { type LaissezPasser, portDe } from '../../../engine/actesReconnus';
import { franchirLaConscience, franchirLaPorte, refuseParSonDieu } from '../../infraction';
import type { Pt } from '../../monde/path';
import { sealApproachMoves } from '../tourPilote';
import { garanti } from '../../../lib/garanti';
import { openSkillTest } from '../../effets/testDuFlux';
import { derivedStake } from '../../../data/schemas/catalogue/enjeuDeCascade';
import { combatConditionCtx } from '../flowEval';
import { EMPTY_FLOW, flowFromEffects } from '../../../engine/flowCore';

/** La feuille qui lie `commande` à `chef` par un Test de Commandement de combat réussi (op `teamCommander`).
 *  AA 86 l.29-35 ; CRB 021 l.720 */
export function lierAuChef(commande: Combatant, chef: Combatant): Flow {
  return { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: commande.id, ops: [{ op: 'teamCommander', commanderId: chef.id }] } };
}

/** La barre d'un geste de combat hors des verbes de la barre (#3700) : son verdict (`etatDeLaBarre`), et un Sort qui
 *  désigne ses cibles ou pose sa zone (`incantationEnCours`), qu'elle ne compte pas, tient la main. */
export function barreDuGeste(s: Jeu): EtatDeLaBarre {
  const barre = etatDeLaBarre(s);
  return barre.forme === 'ouverte' && incantationEnCours(s) ? { forme: 'tenue', raison: { motif: 'mainTenue' } } : barre;
}

/** Le refus du geste de combat de l'acteur `acteurId` (#3700) : la barre (`barreDuGeste`), l'actif, dit par
 *  `horsDuTour`, puis l'actif hors de combat (`refusHorsDAction`). `null` = admis. LDB 16 l.113 ; CRB 042 l.131 */
export function refusDuTourDe(s: Jeu & Partial<CatalogueDeLaPartie>, acteurId: string, horsDuTour: RaisonDuRefus): RaisonDuRefus | null {
  const barre = barreDuGeste(s);
  return barre.forme !== 'ouverte' ? barre.raison : barre.active.id !== acteurId ? horsDuTour : refusHorsDAction(barre.active, catalogueDu(s));
}

/** Le verdict de l'ENTRÉE du registre (`actionGate`) que ce commit exécute, lu au commit comme à l'offre.
 *  Quand l'acteur est piloté (`controlsCombatant`), `refuserGesteDuSiege` dit le refus au siège qui a agi.
 *  `true` = refusé. */
export function refuseParSonEntree(get: Get, set: Set, entree: string, active: Combatant, battle: BattleState, args?: ContexteDOffre): boolean {
  const verdict = actionGate(entree, { active, battle, scene: get().scene, netMode: get().net.mode, gameTime: get().gameTime, state: get(), catalogue: get().catalogue, campaignNarratif: get().campaignNarratif, args });
  if (verdict.ok) return false;
  if (controlsCombatant(get(), active)) refuserGesteDuSiege(get, set, verdict.reason!);
  return true;
}

/** Les pièces qu'une prise de place à bord de `vehicule` met en main, chacune admise : à `c`, celles de `postes` et celle de l'allié
 *  `avec` ; à l'allié, celle de `c` (`piecesDeLEchange`). `null` si l'un d'eux est retenu, ou si `c` n'ose embarquer.
 *  EW 16 l.31 ; LDB 40 l.25-31 ; LDB 41 l.76 ; VDM 61 l.21 */
export function franchirLEchange(get: Get, set: Set, c: Combatant, vehicule: Combatant, avec: Combatant | undefined, postes: readonly ShipPoste[], reprise: GesteRetenu): { pieces: (PieceEchangee & { passe: LaissezPasser })[] } | null {
  if (embarqueSurLEau(c, vehicule, get().catalogue)) {
    const refus = refusDEntrer(get(), 'eaux', [c]);
    if (refus) refuserGesteDuSiege(get, set, refus);
    if (refus || !franchirLEntree(get, set, 'eaux', reprise, [c])) return null;
  }
  const echange = avec ? piecesDeLEchange(vehicule, c, avec) : [];
  const siennes = [...new Set([...postes, ...echange.flatMap((p) => (p.servant === c ? [p.poste] : []))])];
  const cedees = echange.filter((p) => p.servant !== c);
  const faits = cedees.length ? [portDe(cedees.map((p) => p.poste.item))] : [];
  const passe = franchirLaPorte(get, set, c, siennes.length ? [portDe(siennes.map((p) => p.item))] : [], reprise);
  if (!passe) return null;
  const deLAllie = !avec || !cedees.length || refuseParSonDieu(get, set, avec, faits) ? null : franchirLaConscience(get, set, avec, faits);
  if (cedees.length && !deLAllie) return null;
  return { pieces: [...siennes.map((poste) => ({ servant: c, poste, passe })), ...(deLAllie ? cedees.map((p) => ({ ...p, passe: deLAllie })) : [])] };
}

/** Le Test du `saut` de l'actif `c`, sa place prise ou quittée d'avance : manqué, il en tombe, en `vers` si la case est dite.
 *  EDOC 047 l.17-21 ; EW 19 l.13 */
export function sauterEnMarche(get: Get, set: Set, c: Combatant, { regle, test, chute }: ReturnType<typeof sautEnMarche>, vers?: Pt): void {
  const cat = get().catalogue;
  sealApproachMoves(get, set, c);
  set({ battle: { ...garanti(get().battle, c.id, 'combat du saut en marche'), moveSnapshot: null } });
  openSkillTest(get, set, { ...test, stake: derivedStake({ kind: 'regle', id: regle }, cat) }, combatConditionCtx(c, {}), EMPTY_FLOW,
    flowFromEffects<Effect>([{ type: 'fall', target: 'heros', heroId: c.id, metres: chute, ...(vers ? { to: vers } : {}) }]), { actorId: c.id });
}
