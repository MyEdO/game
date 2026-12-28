/**
 * LA BORDÉE D'UN NAVIRE en étape de la cascade : le Test d'équipage de ses Artilleurs, dont le DR partagé vaut le jet de chaque
 * pièce du bord qui porte. MDG 14 l.39, l.128
 */
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { portDe, type FaitAccompli, type LaissezPasser } from '../../engine/actesReconnus';
import { estNavire } from '../../engine/coque';
import { difficulteDuRole } from '../../engine/crewMorale';
import { unloadWeapon } from '../../engine/items/munitions';
import { nomDe } from '../../engine/nom';
import { ligneAuDR, ligneDeRegle } from '../../engine/reglesChiffrees';
import type { Combatant, FireArc, LigneDeDR } from '../../engine/types';
import { resolveVolley } from '../../engine/volley';
import { sceneMetresPerTile } from '../../geometry/grid';
import { t as tr } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { rangeesDEquipage } from '../bandeDEquipage';
import { bus, EVT } from '../bus';
import { entiteDAction, evDuGeste, journaliser } from '../combatLog';
import type { BattleState } from '../etat';
import type { Get, Set as SetFn } from '../flowTypes';
import { agressionDe, franchirLaConscience, franchirLaPorte, refuseParSonDieu } from '../infraction';
import { inBattleId } from '../monde/combatants';
import { targetArc } from '../monde/fireArc';
import { corpsDe, directionDesCorps } from '../monde/footprint';
import { distanceDeCombat } from '../monde/lineOfSight';
import { isMerScene } from '../monde/scene';
import { piecesDuBord } from '../monde/shipBattery';
import { piloteIAAgit } from '../netOwnership';
import type { CascadeStep } from '../pendings/cascade';
import { capEnCombat } from '../planDeNavire';
import { refuserGeste } from '../refusVisible';
import { idDansLaSequence, openBand } from '../rollSeam';
import { crewTestContributors, navigationDuNavire, shipCrewAssignments, withCrewActed } from '../shipCrew';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';
import { batteryBlock } from '../targetingModes';
import { gacherLaVisee } from '../visee';
import { atteintsDuCoup } from './critique';
import { jouerLesTirsDeBordee } from './enchainement';
import { modificateursDeVisibiliteDuTir } from './environnement';
import { checkBattleOver } from './finDeCombat';

const BORDEE_KIND = 'tirDeBatterie';

/** Les lignes de DR que les circonstances du tir posent au Test d'équipage d'une bordée : la visibilité, sous le regard du
 *  chef de batterie, et le tir en vol. MDG 14 l.128 ; LDB 85 l.439 ; CRB 115 l.110 */
function circonstancesDeLaBordee(get: Get, ship: Combatant, target: Combatant): LigneDeDR[] {
  const { scene, battle, catalogue } = get();
  const chef = battle && chefDeBatterie(get, ship, battle);
  const enVol = (ship.altitude ?? 0) > 0 ? ligneDeRegle('tir-en-vol', 'tir-en-vol', undefined, catalogue) : null;
  return [...modificateursDeVisibiliteDuTir(get, chef ?? ship, distanceDeCombat(scene, ship, target, catalogue) * sceneMetresPerTile(scene)), ...(enVol ? [ligneAuDR(enVol)] : [])];
}

/** Le membre du groupe qui tient le rôle essentiel de la batterie de `ship` et la dirige. MDG 14 l.9, l.39 */
function chefDeBatterie(get: Get, ship: Combatant, battle: BattleState): Combatant | undefined {
  const { party, catalogue } = get();
  const duGroupe = new Set(party.map((h) => h.id));
  const dirige = entreeDe('crewTestTypes', 'batterie', catalogue)?.essential.id;
  return shipCrewAssignments(ship, battle.combatants, 'batterie', navigationDuNavire(get, ship), catalogue)
    .find((a) => a.roleId === dirige && duGroupe.has(a.crew.id))?.crew;
}

/** Le laissez-passer de la bordée de `ship` sur `target` : `franchir` juge chaque servant qui tire une pièce du bord `side`
 *  sur ceux que son coup atteint et sur les pièces qu'il prend en main (`changerDePiece`) ; `null` dès qu'un seul est retenu, ou sans pièce servie. LDB 40 l.25-31 ; MDG 14 l.39, l.128 */
function franchirLaBordee(get: Get, ship: Combatant, target: Combatant, side: FireArc, franchir: (tireur: Combatant, faits: FaitAccompli[]) => LaissezPasser | null): LaissezPasser | null {
  const visee = batteryBlock(get, ship, target, side);
  const pieces = 'refus' in visee ? [] : piecesDuBord(get().scene, get().battle, ship, visee.postes, get().catalogue);
  let passe: LaissezPasser | null = null;
  for (const tireur of new Set(pieces.map((p) => p.tireur))) {
    const siennes = pieces.filter((p) => p.tireur === tireur);
    const atteints = new Set(siennes.flatMap((p) => atteintsDuCoup(get, tireur, target, p.weapon)));
    const prises = (ship.postes ?? []).filter((poste) => poste !== tireur.mannedPoste && poste.crewIds?.[0] === tireur.id && siennes.some((p) => p.posteUid === poste.item.uid));
    passe = franchir(tireur, [...[...atteints].map(agressionDe), ...(prises.length ? [portDe(prises.map((poste) => poste.item))] : [])]);
    if (!passe) return null;
  }
  return passe;
}

/** Lâche la volée d'une bordée au DR partagé `dr` : chaque pièce du bord qui voit la cible à sa portée (`batteryBlock`) a fait feu et
 *  se décharge ; chaque tir, touché ou raté, passe par la couture du coup (`jouerLesTirsDeBordee`). Rend `true` quand un tir a
 *  suspendu la volée. MDG 14 l.128 ; LDB 62 l.335 */
function lacherLaBordee(get: Get, set: SetFn, ship: Combatant, target: Combatant, side: FireArc, dr: number, success: boolean, passe: LaissezPasser): boolean {
  const battle = get().battle;
  if (!battle) return false;
  const crew = (ship.crewIds ?? []).map((id) => inBattleId(battle, id)).filter((c): c is Combatant => !!c);
  const visee = batteryBlock(get, ship, target, side);
  const shots = resolveVolley(ship, 'postes' in visee ? visee.postes : [], dr, success, crew, { merScale: isMerScene(get().scene) }, get().catalogue);
  for (const s of shots) { // la PIÈCE a fait feu (l.128), touchée ou non
    const poste = ship.postes?.find((pp) => pp.item.uid === s.posteUid);
    if (poste) unloadWeapon(undefined, undefined, poste);
  }
  const chef = chefDeBatterie(get, ship, battle);
  journaliser(get, set, [], 'tir', { extra: [evDuGeste('tir', { id: ship.id, nom: nomDe(ship) }, {
    verbe: 'lacherLaBordee', bord: side, cible: { id: target.id, nom: nomDe(target) }, pieces: shots.length,
    ...(chef ? { chef: { id: chef.id, nom: nomDe(chef) } } : {}),
  }, entiteDAction('bordee'))] });
  return jouerLesTirsDeBordee(get, set, { passe, targetId: target.id, actedAvant: get().battle!.acted, tirs: shots.map((s) => ({ tireurId: s.tireur.id, weapon: s.weapon, issue: s.issue })) });
}

/** Ouvre la bordée de `shipId` sur `targetId`, dont le bord se lit de la cible (`targetArc`) ; sans humain à ses pièces, elle part
 *  sur place. Rend `false` quand elle est refusée ou retenue. Sous le pilote de l'IA, un servant que son dieu ou sa Conscience
 *  retient la tait. MDG 14 l.39, l.128 ; LDB 40 l.25-31 ; LDB 41 l.76 */
export function ouvrirLaBordee(get: Get, set: SetFn, shipId: string, targetId: string): boolean {
  const { battle, scene, party, catalogue } = get();
  const ship = inBattleId(battle, shipId);
  const target = inBattleId(battle, targetId);
  if (!battle || !ship?.pos || !target?.pos) return false;
  const refuser = (raison: Parameters<typeof refuserGeste>[2]): false => { refuserGeste(get, set, raison); return false; };
  if (!estNavire(ship, catalogue)) return refuser({ motif: 'bordeeSansNavire', navire: nomDe(ship) });
  const visee = batteryBlock(get, ship, target);
  if ('refus' in visee) return refuser(visee.refus);
  const side = targetArc(capEnCombat(get(), ship.id) ?? 'N', directionDesCorps(scene, corpsDe(ship)!, corpsDe(target)!, catalogue));
  const passe = franchirLaBordee(get, ship, target, side, piloteIAAgit()
    ? (tireur, faits) => (refuseParSonDieu(get, set, tireur, faits) ? null : franchirLaConscience(get, set, tireur, faits) || null)
    : (tireur, faits) => franchirLaPorte(get, set, tireur, faits, { verbe: 'ouvrirLaBordee', args: [shipId, targetId] }) || null);
  if (!passe) return false;
  const titulaires = crewTestContributors(ship, battle.combatants, 'batterie', new Set(party.map((h) => h.id)), navigationDuNavire(get, ship), undefined, catalogue);
  if (!titulaires.length) return refuser({ motif: 'bordeeSansServant', navire: nomDe(ship) });
  const { rows, meta } = rangeesDEquipage(get, ship, {
    type: 'batterie', titulaires, aBord: battle.combatants, avaries: ship, pont: (marin) => marin.envPrecipitation,
    difficulte: (marin) => difficulteDuRole(!!battle.crewActed?.[ship.id]?.includes(marin.id)),
  });
  const circonstances = circonstancesDeLaBordee(get, ship, target);
  set({ battle: { ...garanti(get().battle, ship.id, 'combat de la bordée'), action: null, preview: null } });
  openBand(get, set, {
    id: idDansLaSequence(get, BORDEE_KIND, 'combat'), kind: BORDEE_KIND, title: tr('fenetre.tirDeBatterie'), label: refLabel('crewTestTypes', { id: 'batterie' }, undefined, catalogue),
    icon: 'action/attaquer', purpose: 'combat', aggregate: 'summed-dr', rows, annulable: { par: ship.id }, aLaMain: true,
    stake: stakeRef('flux', 'equipage-test', { entryId: 'batterie' }, catalogue),
    meta: { ...meta, passe, tirDeBatterie: { targetId: target.id, side }, ...(circonstances.length ? { aggregateDRMods: circonstances } : {}) },
  });
  return true;
}

/** Joue la bordée jetée `step` : son DR part au journal, la volée part (`lacherLaBordee`), ses servants sont engagés pour le Round.
 *  Annulée, elle ne coûte rien. MDG 14 l.53, l.128 */
function jouerLaBordee(get: Get, set: SetFn, step: CascadeStep): void {
  const ship = inBattleId(get().battle, step.meta?.hullId);
  const { result, participants = [], meta } = step;
  if (!ship || step.committed || !result) return;
  const { catalogue } = get();
  const { targetId, side } = garanti(meta?.tirDeBatterie, step.id, 'cible de la bordée');
  const target = garanti(inBattleId(get().battle, targetId), targetId, 'cible de la bordée');
  journaliser(get, set, [{ sorte: 'testDEquipage', libelle: refLabel('crewTestTypes', { id: 'batterie' }, undefined, catalogue), dr: result.sl, reussi: result.success }], 'information', { actorId: ship.id });
  const suspendu = lacherLaBordee(get, set, ship, target, side, result.sl, result.success, garanti(meta?.passe, step.id, 'laissez-passer de la bordée'));
  const engages = participants.map(({ id }) => id);
  set((s) => ({ battle: s.battle && { ...s.battle, action: null, preview: null, crewActed: withCrewActed(s.battle.crewActed, ship.id, engages) } }));
  for (const id of engages) gacherLaVisee(get().battle, inBattleId(get().battle, id), 'action', catalogue);
  if (!suspendu) checkBattleOver(get, set);
  bus.emit(EVT.SCENE_DIRTY);
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [BORDEE_KIND] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [BORDEE_KIND]: (get, set, step) => {
      jouerLaBordee(get, set, step);
      return {};
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
