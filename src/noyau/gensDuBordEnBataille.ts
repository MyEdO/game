/**
 * LES GENS DU BORD EN BATAILLE : l'équipage embauché et la troupe du groupe défendent le pont du navire de campagne aux côtés
 * des héros, par vagues, joués par l'IA, chacun avec sa fiche (`membreDuBord`), et reviennent à leur registre au terme de la
 * rencontre. MDG 65 l.68 ; #5155
 */
import type { BattleState } from './etatDeBataille';
import { isOutOfAction } from '../engine/poseDesEtats';
import type { Combatant } from '../engine/types';
import { entreeEnPresence, type Applique } from '../engine/faits';
import { entreeDeCompte } from '../engine/journal';
import { regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Jeu, PosteDuBord } from './etat';
import type { Get, Set as SetFn } from './flowTypes';
import { rendreALEquipage } from './effets/equipage';
import { inBattleId } from './monde/combatants';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import { isMerScene, type Scene } from './monde/scene';
import { poserLAltitude } from './monde/shipPostes';
import { placeCombatant } from './monde/spawn';
import { aFuiLeCombat } from './objectifDeBataille';
import { bandeDe } from '../engine/relations';
import { prendrePart } from './summonFlow';
import { SANS_RENFORT, type RenfortsEntres } from './entreeDesHeros';
import { membreDuBord, membresExposes, type EtatDuBord, type MembreEmbarque } from './registresDuBord';
import { sourceDeLaGraine } from './rollSeam';
import { placesSurLePont } from './voyageEnMer/bord';
import { nomDe } from '../engine/nom';
import { exposedCrew } from '../engine/shipCritical';

/** Ceux du bord encore valides hors du combat et qu'aucun dé n'attend (`Jeu.pnjsHeberges`), dans l'ordre où ils y montent : la troupe, puis l'équipage, les rôles les plus
 *  nombreux d'abord, et qui tient seul son poste en dernier. */
function releve(s: EtatDuBord & Pick<Jeu, 'pnjsHeberges'>): MembreEmbarque[] {
  const valides = membresExposes(s).filter(({ id }) => !s.pnjsHeberges.some((h) => h.fiche.id === id));
  const metier = ({ poste }: MembreEmbarque) => ('homme' in poste ? '' : poste.role);
  const comptes = new Map<string, number>();
  for (const m of valides) comptes.set(metier(m), (comptes.get(metier(m)) ?? 0) + 1);
  const rang = (m: MembreEmbarque) => ('homme' in m.poste ? Infinity : comptes.get(metier(m))!);
  return [...valides].sort((a, b) => (rang(a) === rang(b) ? 0 : rang(b) - rang(a)));
}

/** La vague des gens du bord qui monte sur le pont de la `coque` de campagne, posée parmi `enPlace` (`placesSurLePont`) ; elle les compte à son équipage, et ceux qui attendent en bas à sa
 *  réserve (`Combatant.reserveDAbordage`). Rend leurs corps et leurs postes d'entrée. */
export function vagueDuBord(s: Parameters<typeof membreDuBord>[0] & Parameters<typeof releve>[0], scene: Scene, coque: Combatant, enPlace: Pick<BattleState, 'combatants' | 'zones'>, cat: Catalogue): { corps: Combatant[]; postes: Record<string, PosteDuBord> } {
  const valides = releve(s), taille = Math.max(1, Math.round(regle('abordage-taille-de-vague', cat)));
  const vague = valides.slice(0, taille);
  if (isMerScene(scene) || !vague.length) return { corps: [], postes: {} };
  const corps = vague.map(({ id, poste }): Combatant => ({ ...membreDuBord(s, poste, id, sourceDeLaGraine), camp: 'groupe', aiControlled: true }));
  const cases = placesSurLePont(scene, enPlace, coque, corps.length, corps[0], cat);
  const montes = corps.slice(0, cases.length);
  montes.forEach((c, i) => placeCombatant(c, scene, cases[i], cat));
  coque.crewIds = [...(coque.crewIds ?? []), ...montes.map((c) => c.id)];
  coque.reserveDAbordage = { vague: taille, restant: valides.length - montes.length };
  return { corps: montes, postes: Object.fromEntries(montes.map((c, i) => [c.id, vague[i].poste])) };
}

/** La relève des gens du bord : la vague suivante s'inscrit à `battle`, quand tous ceux qui sont montés sont hors de combat et que
 *  la coque tient, sauf si le groupe a fui (`aFuiLeCombat`). Mute EN PLACE, rend les montés et le journal. */
export function releverLesGensDuBord(get: Get, battle: BattleState, scene: Scene): RenfortsEntres {
  const { vessel, catalogue: cat } = get();
  const coque = battle.combatants.find((c) => estLeNavireDeCampagne(c, vessel));
  const montes = Object.keys(battle.gensDuBord ?? {});
  if (!coque || !montes.length || isOutOfAction(coque, cat) || aFuiLeCombat(get(), battle, bandeDe(coque), cat) || !montes.every((id) => { const c = inBattleId(battle, id); return !c || isOutOfAction(c, cat); })) return SANS_RENFORT;
  const { corps, postes } = vagueDuBord({ ...get(), battle }, scene, coque, battle, cat);
  if (!corps.length) return SANS_RENFORT;
  battle.gensDuBord = { ...battle.gensDuBord, ...postes };
  prendrePart(battle, corps);
  poserLAltitude(battle.combatants, coque, coque.altitude ?? 0);
  const navire = { id: coque.id, nom: nomDe(coque) };
  return {
    entrants: corps.map((c) => c.id),
    lignes: [
      ...corps.map((c) => entreeEnPresence(c, 'renfort', { libelle: navire.nom })),
      entreeDeCompte({ flux: 'combat', quoi: 'reserveDAbordage', navire, restant: coque.reserveDAbordage!.restant }),
    ],
  };
}

/** Ceux du bord montés au combat et mis hors d'état : ils manquent à l'effectif. */
export const tombesDuBord = (battle: BattleState | null): number =>
  Object.keys(battle?.gensDuBord ?? {}).filter((id) => { const c = inBattleId(battle, id); return !c || !exposedCrew([c]).length; }).length;

/** Les gens du bord qui se sont battus reviennent à leur registre (`rendreALEquipage`), une fois. */
export function rendreLesGensDuBord(get: Get, set: SetFn): Applique {
  const { battle } = get();
  if (!battle?.gensDuBord) return [];
  const { gensDuBord, ...reste } = battle;
  set({ battle: reste });
  return Object.entries(gensDuBord).flatMap(([id, poste]) => { const c = inBattleId(battle, id); return c ? rendreALEquipage(get, set, structuredClone(c), poste) : []; });
}
