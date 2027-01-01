/**
 * L'ENTRÉE DES HÉROS EN BATAILLE : un camp formé depuis son départ, ses machines, ses montures et ses bêtes, et ses armes. À
 * l'ouverture du combat (`lancerLeCombat`), puis pour la réserve d'un camp en cours de bataille (`faireEntrerLaReserve`).
 * MyEdO/game#5215
 */
import { campDesigne } from './blocs';
import { isOutOfAction } from '../engine/poseDesEtats';
import type { Applique } from '../engine/faits';
import { chargerLesArmesDuCombattant, recomputeLoadout } from '../engine/items/armesDuPorteur';
import { entreeDeJalon, entreeDeRefus, type EntreeDuJournal } from '../engine/journal';
import { compagnonsDuHeros, heroCombatMount } from '../engine/mountTravel';
import { nomDe } from '../engine/nom';
import { entreeEnRencontre } from '../engine/persistence';
import type { Combatant } from '../engine/types';
import type { Dir8 } from '../geometry/dir8';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { effectifDeLaCompagnie, type AdversaireDuCombat, type EtatDesCompagnies } from './compagnies';
import type { BattleState } from './etatDeBataille';
import type { Get } from './flowTypes';
import type { JeuDuNoyau } from './machinerieDuNoyau';
import type { DepartDeCamp } from './monde/bordsDuPlateau';
import { capDeLaFormation, formationDeCombat } from './monde/combatGeometry';
import { capDuGroupe } from './monde/combatants';
import { footprintN, footprintTiles } from './monde/footprint';
import { mettreEnBatterie, type MachineDeSiege, type MiseEnBatterie } from './monde/machinesDeSiege';
import { tileKey } from './monde/path';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { placeCombatant, projeterLaBete } from './monde/spawn';
import { mountUp } from './mount';
import { reserveDuCamp } from './objectifDeBataille';
import { freeTilesNear, prendrePart } from './summonFlow';

/** Les héros engagés des compagnies `liste`, pris à leur effectif (`effectifDeLaCompagnie`, `party` compris pour la
 *  compagnie du groupe) (#5252, D3 de #5199 ; MyEdO/game#5753 ; MyEdO/game#5221). */
export const membresEngages = (s: EtatDesCompagnies, liste: readonly AdversaireDuCombat[]): Combatant[] => liste.flatMap(({ compagnie, membres }) => {
  const effectif = effectifDeLaCompagnie(s, compagnie);
  return membres.map((id) => garanti(effectif.find((h) => h.id === id), id, 'membre engagé'));
});

/** Une machine de siège en batterie, dans son camp et tournée vers `facing`. */
export interface Batterie { camp: Combatant['camp']; facing: Dir8; mise: MiseEnBatterie }

/** Un camp : les vivants de `heros` (couture d'ENTRÉE `entreeEnRencontre`, #2312 ; ni morts ni éjectés), du camp `camp`,
 *  formés depuis leur départ (`DepartDeCamp`), hors des cases `prises` (`formationDeCombat`), qu'ils prennent à leur tour, et
 *  derrière les `machines` de siège qu'ils mettent d'abord en batterie (`mettreEnBatterie`, MyEdO/game#7632) ; qui n'a pas de
 *  case reste hors de la rencontre, et le journal le dit, sauf si une coque l'embarque (MyEdO/game#6102).
 *  Leurs armes ACTIVES se re-dérivent de leurs objets : usée ou détruite au combat précédent, une arme le reste. LDB 62 l.133 */
export function formerLesHeros(s: JeuDuNoyau, heros: readonly Combatant[], camp: Combatant['camp'], { depart, cibles, serre, embarque }: DepartDeCamp, prises: Set<string>, sortie: Applique, machines: readonly MachineDeSiege[] = []): { heros: Combatant[]; batteries: Batterie[] } {
  const scene = garanti(s.scene, 'scene', 'scène du combat');
  const vivants = heros.filter((h) => !h.dead && !h.outOfRencontre);
  const facing = capDeLaFormation(depart, cibles, capDuGroupe(s) ?? 'S');
  const { mises, arriere } = mettreEnBatterie(scene, depart, vivants, machines, facing, prises, s.catalogue);
  const places = new Map(mises.flatMap((m) => [...m.places]));
  const reste = vivants.filter((h) => !places.has(h.id));
  formationDeCombat(scene, arriere, reste, prises, facing, s.catalogue, serre).forEach((p, i) => {
    if (p) prises.add(tileKey(p.x, p.y, p.z ?? 0));
    if (p || embarque) places.set(reste[i].id, p ?? depart);
  });
  const entres = vivants.flatMap((h) => {
    const pos = places.get(h.id);
    if (!pos) return [];
    const c: Combatant = { ...entreeEnRencontre(h, sortie, s.catalogue), camp, pos };
    if (c.items?.length) recomputeLoadout(c, s.catalogue);
    return [c];
  });
  const dehors = vivants.filter((h) => !places.has(h.id));
  if (dehors.length) sortie.push(entreeDeRefus({ motif: 'combattantsSansPlace', qui: dehors.map(nomDe) }));
  return { heros: entres, batteries: mises.map((mise) => ({ camp, facing, mise })) };
}

/** Les bêtes des héros `heros` entrés en bataille parmi `enBataille`, chacune projetée par `projeterLaBete` puis entrée
 *  comme un héros (`entreeEnRencontre`, #6143 ; writeback #618 dans `finalizeBattle`) : leurs montures (#621), chacune
 *  sous son cavalier, sauf celle d'un des `aPied`, qui sert une machine, puis leurs bêtes-compagnons (#4804), voisines de leur maître, à leur propre tour.
 *  LDB 14 l.177 ; LDB 75 l.11 ; LDB 13 l.14 */
export function betesDesHeros(s: JeuDuNoyau, heros: readonly Combatant[], enBataille: Pick<BattleState, 'combatants' | 'zones'>, sortie: Applique, aPied: ReadonlySet<string> = new Set()): { montures: Combatant[]; compagnons: Combatant[] } {
  const { possessions, catalogue: cat } = s;
  const scene = garanti(s.scene, 'scene', 'scène du combat');
  const montures = heros.flatMap((hero) => {
    const bete = heroCombatMount(hero, possessions, cat);
    if (!bete || aPied.has(hero.id)) return [];
    const monture = entreeEnRencontre(projeterLaBete(bete, hero.pos ? { ...hero.pos } : { x: 0, y: 0 }, cat), sortie, cat);
    monture.mountable = true;
    mountUp(hero, monture, []);
    return [monture];
  });
  const compagnons: Combatant[] = [];
  for (const hero of heros) {
    if (!hero.pos) continue;
    for (const { bete, montable } of compagnonsDuHeros(hero, possessions, cat)) {
      const compagnon = entreeEnRencontre(projeterLaBete(bete, undefined, cat), sortie, cat);
      const pos = freeTilesNear(scene, { ...enBataille, combatants: [...enBataille.combatants, ...montures, ...compagnons] }, hero.pos, 1, compagnon, cat)[0];
      if (!pos) continue;
      placeCombatant(compagnon, scene, pos, cat);
      if (montable) compagnon.mountable = true;
      compagnons.push(compagnon);
    }
  }
  return { montures, compagnons };
}

/** Les DR en Commandement d'un chef là où il a déjà défendu. Valeur d'adaptation MyEdO/game#5215 */
export const DR_DU_CHEF_AGUERRI = 1;

/** Ceux des combattants `entres` qui ont déjà défendu le lieu de la bataille (`ScenarioEnBataille.aguerris`) y commandent mieux. Mute les combattants. */
export function aguerrirLesChefs({ scenario }: BattleState, entres: readonly Combatant[]): void {
  for (const c of entres) if (scenario?.aguerris?.includes(c.id)) c.activeEffects = [...(c.activeEffects ?? []), {
    label: t('tour.defense.aguerri'), bonus: 0, duration: { scale: 'permanent' }, finDeRencontre: true, passive: [{ op: 'skillDRBonus', skill: { id: 'commandement' }, bonus: DR_DU_CHEF_AGUERRI }],
  }];
}

/** Les renforts qu'un balayage inscrit à la bataille (`prendrePart`), et ce qu'en dit le journal. */
export interface RenfortsEntres { readonly entrants: readonly string[]; readonly lignes: readonly EntreeDuJournal[] }
export const SANS_RENFORT: RenfortsEntres = { entrants: [], lignes: [] };

/** Fait entrer la réserve du camp qui l'attend encore (`reserveDuCamp`), par son départ :
 *  formée comme à l'ouverture du combat hors de toute empreinte en bataille, avec les bêtes d'une réserve du groupe,
 *  inscrite à la bataille (`prendrePart`), ses chefs aguerris (`aguerrirLesChefs`). Mute `battle`, rend les entrants et le journal. Valeur d'adaptation MyEdO/game#5215 */
export function faireEntrerLaReserve(get: Get, battle: BattleState): RenfortsEntres {
  const s = get();
  const { scene, catalogue: cat } = s;
  const camp = battle.scenario?.reserve?.camp;
  const reserve = camp && reserveDuCamp(s, battle, camp, cat);
  if (!scene || !reserve) return SANS_RENFORT;
  const sortie: Applique = [];
  const prises = new Set(battle.combatants.flatMap((c) => (c.pos && !isOutOfAction(c, cat) ? footprintTiles(c.pos, footprintN(c, cat)).map((p) => tileKey(p.x, p.y, c.pos!.z ?? 0)) : [])));
  const { heros } = formerLesHeros(s, membresEngages(s, reserve.compagnies), camp, { depart: reserve.depart, cibles: [reserve.cible] }, prises, sortie);
  const { montures, compagnons } = camp === 'groupe'
    ? betesDesHeros(s, heros, { combatants: [...battle.combatants, ...heros], zones: battle.zones }, sortie)
    : { montures: [], compagnons: [] };
  const resoudre = objetDuNarratif(s.campaignNarratif, cat);
  const entrants = [...heros, ...montures, ...compagnons];
  for (const c of entrants) {
    chargerLesArmesDuCombattant(resoudre, c, cat);
    if (c.pos) placeCombatant(c, scene, c.pos, cat, battle);
  }
  aguerrirLesChefs(battle, heros);
  prendrePart(battle, entrants);
  battle.scenario = { ...battle.scenario!, reserve: undefined, renforce: camp };
  for (const c of heros) if (c.pos) s.orienterSelonLeChemin(c.id, [c.pos, reserve.cible]);
  return {
    entrants: entrants.map((c) => c.id),
    lignes: [...sortie, entreeDeJalon({ flux: 'combat', moment: 'reserve', camp: campDesigne(battle, reserve.camp), membres: heros.map((c) => ({ id: c.id, nom: nomDe(c) })) })],
  };
}
