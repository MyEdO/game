/**
 * LE DÉPLOIEMENT D'UNE BATAILLE À SCÉNARIO (MyEdO/game#7875) : pendant la pause du premier Round, qui décide des siens les place à leur bord
 * du plateau, à l'œil de tous les camps.
 */
import { catalogueDu } from '../engine/catalogueDu';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { nomDe } from '../engine/nom';
import { isOutOfAction } from '../engine/poseDesEtats';
import { isVehicle } from '../engine/coque';
import { CAMPS_ADVERSES } from '../engine/relations';
import type { Combatant } from '../engine/types';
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
import { placeCombatant } from './monde/spawn';
import { controlsCombatant } from './netOwnership';
import { refuserGeste } from './refusVisible';

type EnJeu = Jeu & Partial<CatalogueDeLaPartie>;

/** Profondeur en cases de la bande où un camp se place à son bord, le sixième d'un plateau de vingt-quatre. Valeur d'adaptation MyEdO/game#7875 */
const PROFONDEUR = 4;

/** Le déploiement est-il ouvert : la pause du premier Round d'une bataille à scénario, avant tout Tir rapide (`payerLeTirRapide`). PUR. LDB 11 l.103 ; CRB 021 l.254 */
const estOuvert = (s: Jeu): boolean => !!s.battle?.scenario && s.battle.round === 1 && !!s.pendingRoundStart && !s.preemptAiming && !s.battle.combatants.some((c) => c.loseNextAction?.cause === 'prise');

/** `c` se place-t-il lui-même : debout sur le plateau, ni en selle, ni monté, ni à son poste sur une pièce ou un véhicule. */
const sePlace = (c: Combatant, tous: readonly Combatant[]): boolean =>
  !!c.pos && c.camp !== 'neutre' && !isOutOfAction(c) && !isVehicle(c) && !c.mountId && !c.riderId && !tous.some((x) => x.crewIds?.includes(c.id));

/** Ceux que le siège qui décide place encore à leur bord ; aucun hors du déploiement. PUR. */
export function combattantsAPlacer(s: Jeu): string[] {
  return estOuvert(s) ? s.battle!.combatants.filter((c) => sePlace(c, s.battle!.combatants) && controlsCombatant(s, c)).map((c) => c.id) : [];
}

/** Où `id` peut se placer : les cases libres des places de son camp (`placesDuCamp`) où tient son corps. PUR. */
export function casesDuDeploiement(s: EnJeu, id: string): Pt[] {
  const { battle, scene } = s;
  const c = inBattleId(battle, id);
  if (!battle || !scene || !c?.pos || !combattantsAPlacer(s).includes(id)) return [];
  const cat = catalogueDu(s), n = coteEntier(c), z = c.pos.z ?? 0;
  const enc = garanti(scene.encounters.find((e) => e.adversaire && e.siege === battle.siege), scene.id, 'rencontre à camps');
  const bandes = placesDuCamp(scene, enc, garanti(CAMPS_ADVERSES.find((camp) => camp === c.camp), id, 'camp du combattant'), campsPresents(battle).length, battle.scenario?.encercle, PROFONDEUR);
  const debout = tientDebout(scene, c.pos, occupied(scene, battle, c, cat), cat);
  return bandes.flatMap((bande) => casesDuRect(bande).map((p) => ({ ...p, z }))
    .filter((p) => footprintTiles(p, n).every((t) => t.x < bande.x + bande.w && t.y < bande.y + bande.h && debout(t.x, t.y, z))));
}

/** Ce qui empêche de placer `id` en `vers` ; `null` : il s'y place. PUR. */
export function refusDePlacer(s: EnJeu, id: string, vers: Pt): RaisonDuRefus | null {
  const c = inBattleId(s.battle, id);
  if (!c || !combattantsAPlacer(s).includes(id)) return { motif: 'deploiementClos' };
  return casesDuDeploiement(s, id).some((p) => p.x === vers.x && p.y === vers.y && p.z === (vers.z ?? 0)) ? null : { motif: 'horsDuDeploiement', qui: nomDe(c) };
}

export function creerActionsDuDeploiement(get: Get, set: SetFn) {
  return {
    poserLeCombattant: (aPlacerId: IdDeCombattantAPlacer, vers: Pt) => {
      const s = get(), refus = refusDePlacer(s, aPlacerId, vers);
      if (refus) return void refuserGeste(get, set, refus);
      const battle = s.battle!;
      set({ battle: { ...battle, combatants: battle.combatants.map((x) => {
        if (x.id !== aPlacerId) return x;
        const place = { ...x };
        placeCombatant(place, s.scene, vers, catalogueDu(s), battle);
        return place;
      }) } });
      get().orienterLesCombattants();
    },
  } satisfies FabriqueDuNoyau;
}
