/**
 * LE DÉPLOIEMENT D'UNE BATAILLE À SCÉNARIO (MyEdO/game#7875) : pendant la pause du premier Round, qui décide des siens les place à leur bord
 * du plateau, à l'œil de tous les camps, et qui s'infiltre (`distanceDInfiltration`) hors de vue, où il veut ; les camps que le jeu mène ont déjà pris leur place.
 */
import { catalogueDu } from '../engine/catalogueDu';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { distanceDInfiltration } from '../engine/combatFeatures/dispatch';
import { distanceEntre } from '../engine/grid';
import { nomDe } from '../engine/nom';
import { isOutOfAction } from '../engine/poseDesEtats';
import { isVehicle } from '../engine/coque';
import { maxBy } from '../engine/pick';
import { CAMPS_ADVERSES, campOf, type Camp } from '../engine/relations';
import type { Combatant } from '../engine/types';
import { echelleDe, sceneMetresPerTile } from '../geometry/grid';
import { garanti } from '../lib/garanti';
import { campsPresents } from './blocs';
import type { IdDeCombattantAPlacer } from './designations';
import type { Jeu } from './etat';
import type { Get, Set as SetFn } from './flowTypes';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import { placesDuCamp } from './monde/bordsDuPlateau';
import { casesDuRect, occupied, tientDebout } from './monde/combatGeometry';
import { inBattleId } from './monde/combatants';
import { coteEntier, footprintTiles } from './monde/footprint';
import type { Pt } from './monde/path';
import { pointDeVueDe, tileSeenByFoe } from './monde/lineOfSight';
import { rectJouable } from './monde/scene';
import { placeCombatant } from './monde/spawn';
import { voileDuLieu } from './meteoDuLieu';
import { aiDriven, controlsCombatant } from './netOwnership';
import { refuserGeste } from './refusVisible';
import type { GestesDe } from './classesDesActions';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

type EnJeu = Jeu & Partial<CatalogueDeLaPartie>;

/** Profondeur en cases de la bande où un camp se place à son bord, le sixième d'un plateau de vingt-quatre. Valeur d'adaptation MyEdO/game#7875 */
export const PROFONDEUR = 4;

/** Le déploiement est-il ouvert : la pause du premier Round d'une bataille à scénario, avant tout Tir rapide (`payerLeTirRapide`). PUR. LDB 11 l.103 ; CRB 021 l.254 */
export const estOuvert = (s: Jeu): boolean => !!s.battle?.scenario && s.battle.round === 1 && !!s.pendingRoundStart && !s.preemptAiming && !s.battle.combatants.some((c) => c.loseNextAction?.cause === 'prise');

/** `c` se place-t-il lui-même : debout sur le plateau, ni en selle, ni monté, ni à son poste sur une pièce ou un véhicule. */
export const sePlace = (c: Combatant, tous: readonly Combatant[], cat: Catalogue = catalogueDuProcessus()): boolean =>
  !!c.pos && c.camp !== 'neutre' && !isOutOfAction(c, cat) && !isVehicle(c) && !c.mountId && !c.riderId && !tous.some((x) => x.crewIds?.includes(c.id));

/** Ceux que le siège qui décide place encore à leur bord ; aucun hors du déploiement. PUR. */
export function combattantsAPlacer(s: Jeu, cat: Catalogue = catalogueDuProcessus()): string[] {
  return estOuvert(s) ? s.battle!.combatants.filter((c) => sePlace(c, s.battle!.combatants, cat) && controlsCombatant(s, c)).map((c) => c.id) : [];
}

/** Les cases libres du plateau où `c`, qui s'infiltre, tient hors de vue de tout adversaire et à plus de sa distance (`distanceDInfiltration`), avec leur écart au plus proche ; aucune
 *  pour qui ne s'infiltre pas. PUR. MyEdO/game#5215 */
function casesDInfiltration(s: EnJeu, c: Combatant): { p: Pt; ecart: number }[] {
  const { battle, scene } = s, cat = catalogueDu(s), distanceM = distanceDInfiltration(c, cat);
  if (!battle || !scene || !c.pos || distanceM === undefined) return [];
  const z = c.pos.z ?? 0, n = coteEntier(c, cat), debout = tientDebout(scene, c.pos, occupied(scene, battle, c, cat), cat), echelle = echelleDe(scene);
  const adversaires = battle.combatants.filter((x) => x.pos && campOf(x) !== campOf(c) && !isOutOfAction(x, cat));
  if (!adversaires.length) return [];
  return casesDuRect(rectJouable(scene)).flatMap((q) => {
    const p = { ...q, z }, ecart = Math.min(...adversaires.map((x) => distanceEntre(echelle, p, x.pos!)));
    return ecart * sceneMetresPerTile(scene) > distanceM && footprintTiles(p, n).every((t) => debout(t.x, t.y, z)) && !tileSeenByFoe(scene, adversaires, pointDeVueDe(c, p), (x) => voileDuLieu(s, x), cat) ? [{ p, ecart }] : [];
  });
}

/** Où `id` peut se placer : les cases libres des places de son camp (`placesDuCamp`) où tient son corps, et celles où il s'infiltre (`casesDInfiltration`). PUR. */
export function casesDuDeploiement(s: EnJeu, id: string): Pt[] {
  const { battle, scene } = s;
  const c = inBattleId(battle, id);
  if (!battle || !scene || !c?.pos || !combattantsAPlacer(s, catalogueDu(s)).includes(id)) return [];
  const cat = catalogueDu(s), n = coteEntier(c, cat), z = c.pos.z ?? 0;
  const enc = garanti(scene.encounters.find((e) => e.adversaire && e.siege === battle.siege), scene.id, 'rencontre à camps');
  const bandes = placesDuCamp(scene, enc, garanti(CAMPS_ADVERSES.find((camp) => camp === c.camp), id, 'camp du combattant'), campsPresents(battle).length, battle.scenario?.encercle, PROFONDEUR);
  const debout = tientDebout(scene, c.pos, occupied(scene, battle, c, cat), cat);
  const aSonBord = bandes.flatMap((bande) => casesDuRect(bande).map((p) => ({ ...p, z }))
    .filter((p) => footprintTiles(p, n).every((t) => t.x < bande.x + bande.w && t.y < bande.y + bande.h && debout(t.x, t.y, z))));
  return [...new Map([...aSonBord, ...casesDInfiltration(s, c).map(({ p }) => p)].map((p) => [`${p.x},${p.y}`, p])).values()];
}

/** `c` posé en `vers` dans la bataille en cours. */
function poserEn(get: Get, set: SetFn, id: string, vers: Pt): void {
  const s = get(), battle = s.battle!;
  set({ battle: { ...battle, combatants: battle.combatants.map((x) => {
    if (x.id !== id) return x;
    const place = { ...x };
    placeCombatant(place, s.scene, vers, catalogueDu(s), battle);
    return place;
  }) } });
}

/** À l'ouverture d'une bataille à scénario, les combattants que le jeu mène et qui s'infiltrent se placent ensemble (`casesDInfiltration`) : le premier de chaque camp au plus près d'un adversaire, les autres au plus près de lui. MyEdO/game#5215 */
export function infiltrerSansSiege(get: Get, set: SetFn): void {
  const tetes = new Map<Camp, Pt>();
  for (const { id } of get().battle?.combatants.filter((c) => sePlace(c, get().battle!.combatants, get().catalogue) && aiDriven(get(), c)) ?? []) {
    const c = garanti(inBattleId(get().battle, id), id, 'combattant'), tete = tetes.get(campOf(c)), echelle = echelleDe(garanti(get().scene, id, 'scène'));
    const place = maxBy(casesDInfiltration(get(), c), ({ p, ecart }) => -(tete ? distanceEntre(echelle, p, tete) : ecart))?.item.p;
    if (!place) continue;
    tetes.set(campOf(c), tete ?? place);
    poserEn(get, set, id, place);
  }
}

/** Ce qui empêche de placer `id` en `vers` ; `null` : il s'y place. PUR. */
export function refusDePlacer(s: EnJeu, id: string, vers: Pt): RaisonDuRefus | null {
  const c = inBattleId(s.battle, id);
  if (!c || !combattantsAPlacer(s, catalogueDu(s)).includes(id)) return { motif: 'deploiementClos' };
  return casesDuDeploiement(s, id).some((p) => p.x === vers.x && p.y === vers.y && p.z === (vers.z ?? 0)) ? null : { motif: 'horsDuDeploiement', qui: nomDe(c) };
}

/** Les actions que `creerActionsDuDeploiement` joue. */
export interface ActionsDuDeploiement {
  /** Place un combattant à son bord pendant la pause du premier Round d'une bataille à scénario ; refusé et dit par `refusDePlacer`
   *  (`noyau/deploiement.ts`). MyEdO/game#7875 */
  poserLeCombattant: (aPlacerId: IdDeCombattantAPlacer, vers: Pt) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  poserLeCombattant: { classe: 'invité', qui: 'arg0' },
} as const satisfies GestesDe<ActionsDuDeploiement>;

export function creerActionsDuDeploiement(get: Get, set: SetFn) {
  return {
    poserLeCombattant: (aPlacerId: IdDeCombattantAPlacer, vers: Pt) => {
      const s = get(), refus = refusDePlacer(s, aPlacerId, vers);
      if (refus) return void refuserGeste(get, set, refus);
      poserEn(get, set, aPlacerId, vers);
      get().orienterLesCombattants();
    },
  } satisfies FabriqueDuNoyau;
}
