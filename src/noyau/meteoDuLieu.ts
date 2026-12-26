/**
 * LA MÉTÉO DU LIEU (#5493) : le temps qu'il fait là où se tient le groupe et sa visibilité, que lisent le combat,
 * l'Exposition, le repos et le rendu. Chaque axe se replie seul : le temps est celui du jour de voyage terrestre actif, ou
 * de l'Étape de la compagnie du groupe au tour de campagne, sinon celui de la scène ; la visibilité celle du facteur
 * environnemental d'une bataille de masse, sinon du jour de mer actif, sinon de la scène. Un intérieur n'en a
 * aucun. #2533 c.6071899887 ; EDOC 08 l.82 ; ADE II 08 l.317
 */
import type { BattleState, Jeu } from './etat';
import type { TravelRecapDay } from './travelFlow';
import { tempsPenalise, weatherVisibiliteM, type Weather } from '../engine/travelStages';
import { abriTrouve } from '../engine/activities';
import type { Combatant } from '../engine/types';
import { vapeursPercees } from '../engine/perception';
import { catalogueDu } from '../engine/catalogueDu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { VoileDeVue } from './monde/lineOfSight';
import type { CirconstancesDeLaMagie } from '../engine/magieDesObjets';
import { isIndoor } from './monde/scene';
import { losBlockingTiles, zonesEnJeu } from './monde/zones';
import type { IdDeCompagnie } from './designations';
import { aleaQuiPese } from './aleaDeBataille';
import { compagnieDeLaPlace, placeDuPorteur, type EtatDesPlaces } from './compagnies';

/** Le temps (`weather.json › conditions`), celui dont le groupe subit les pénalités aux Tests (`subi` : le même, à son
 *  créneau, `tempsPenalise`, sinon à toute heure de l'Étape, et sans son abri, `abriTrouve`), et la visibilité
 *  (`sea-weather.json › visibilites`) du lieu, chacun absent quand rien ne le pose. Lustria 83 l.48, l.72 */
export interface MeteoDuLieu {
  temps?: Weather;
  subi?: Weather;
  visibilite?: string;
  /** La portée (m) où ce temps borne la vue (`weatherVisibiliteM`), à son créneau ou à toute heure de l'Étape, abri compris.
   *  EDOC 08 l.76, l.82 ; Lustria 83 l.48, l.52, l.56 */
  visibiliteM?: number;
}

/** Le jour de voyage EN COURS de `plan` (`plan.recap`, interruption comprise : l'embuscade se joue sous sa météo), ou
 *  clos, le dernier de `plan.log` : `ouvrirLeRepos` à la halte, `reprendreLeVoyage` à la reprise (#2533). */
export function jourDeVoyageActif(plan: Jeu['travelPlan']): TravelRecapDay | undefined {
  if (!plan) return undefined;
  return plan.recap ? plan.recap.days[plan.recap.days.length - 1] : plan.log?.[plan.log.length - 1];
}

/** Le temps du JOUR de voyage actif (EDOC 08 l.52-59), `undefined` hors voyage terrestre ou règle Étapes éteinte. */
export function activeDayWeather(etat: Pick<Jeu, 'travelPlan'>): Weather | undefined {
  return jourDeVoyageActif(etat.travelPlan)?.weather?.id;
}

/** Ce que lit `meteoDuLieu`. */
export type EtatDeLaMeteo = Pick<Jeu, 'scene' | 'travelPlan' | 'gameTime'> & Partial<Pick<Jeu, 'tourDeCampagne' | 'compagnieDuGroupe' | 'massBattle'>> & Partial<CatalogueDeLaPartie>;

/** La météo du lieu où se tient la compagnie `compagnie`, celle du groupe par défaut, repliée axe par axe ; vide en
 *  intérieur. Une autre compagnie n'a que le temps de son Étape au tour de campagne. MyEdO/game#7127 */
export function meteoDuLieu(etat: EtatDeLaMeteo, compagnie: IdDeCompagnie | undefined = etat.compagnieDuGroupe): MeteoDuLieu {
  const { scene, travelPlan }: Partial<Pick<Jeu, 'scene' | 'travelPlan'>> = compagnie === etat.compagnieDuGroupe ? etat : {};
  if (scene && isIndoor(scene)) return {};
  const etape = travelPlan?.stage ?? (compagnie === undefined ? undefined : etat.tourDeCampagne?.trajets[compagnie]?.stage);
  const enRoute = travelPlan ? activeDayWeather({ travelPlan }) : etape?.weather;
  const temps = enRoute ?? scene?.weather?.id;
  const cat = catalogueDu(etat);
  const aLEtape = enRoute === undefined ? undefined : etape;
  const tient = temps !== undefined && (aLEtape !== undefined || tempsPenalise(temps, etat.gameTime, cat));
  const penalise = tient && (!aLEtape || !!aLEtape.close || !abriTrouve(aLEtape.results));
  const visibiliteM = tient ? weatherVisibiliteM(temps, cat) : undefined;
  const deLAlea = compagnie === etat.compagnieDuGroupe ? aleaQuiPese(etat)?.rangee.visibilite : undefined;
  const visibilite = deLAlea?.id ?? travelPlan?.sea?.weather?.visibilite ?? scene?.visibilite?.id;
  return { ...(temps && { temps }), ...(temps && penalise && { subi: temps }), ...(visibilite && { visibilite }), ...(visibiliteM !== undefined && { visibiliteM }) };
}

/** Le temps que subit le porteur `id`, héros ou bête (`placeDuPorteur`), là où se tient sa compagnie (`compagnieDeLaPlace`,
 *  `meteoDuLieu`), celui du groupe pour qui n'a pas de place ; aucun dans une geôle. EDOC 08 l.82 ; Lustria 83 l.56 */
export function tempsSubiPar(etat: EtatDeLaMeteo & EtatDesPlaces & Pick<Jeu, 'compagnieDuGroupe' | 'possessions'>, id: string): Weather | undefined {
  const place = placeDuPorteur(etat, id);
  if (place?.ou === 'geole' || place?.ou === 'horsDuMonde') return undefined;
  return meteoDuLieu(etat, place && compagnieDeLaPlace(etat, place)).subi;
}

/** Le voile de la vue de `regard` au lieu : ce que lui bloquent les zones en jeu (`zonesEnJeu`), hors les vapeurs qu'il perce (de
 *  personne, toutes), et la portée où le temps la borne. SOURCE UNIQUE de l'exploration et du combat. EDOC 08 l.76, l.82 ;
 *  Lustria 83 l.48, l.56 ; MDG 06 l.261 ; DPG 34 l.183 */
export function voileDuLieu(etat: EtatDeLaMeteo & { battle: Pick<BattleState, 'zones'> | null }, regard: Combatant | null): VoileDeVue {
  const zones = zonesEnJeu(etat);
  const percees = regard && zones?.some((z) => z.vapeur) ? vapeursPercees(regard, catalogueDu(etat)) : null;
  return { fumee: losBlockingTiles(zones, percees), porteeM: meteoDuLieu(etat).visibiliteM };
}

/** L'heure, et si le groupe est en plein air : en voyage hors d'un combat, ou là où aucune scène n'est un intérieur. ADE II 04 l.167 */
export const circonstancesDuGroupe = (s: Pick<Jeu, 'gameTime' | 'travelPlan' | 'battle' | 'scene'>): CirconstancesDeLaMagie =>
  ({ gameTime: s.gameTime, pleinAir: (s.travelPlan !== null && !s.battle) || !s.scene || !isIndoor(s.scene) });
