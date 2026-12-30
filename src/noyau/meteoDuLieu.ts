/**
 * LA MÉTÉO DU LIEU (#5493) : le temps qu'il fait là où se tient le groupe et sa visibilité, que lisent le combat,
 * l'Exposition, le repos et le rendu. Chaque axe se replie seul, après celui qu'un Sort impose (`meteosDuCiel`) : le temps est celui du jour de voyage terrestre actif, ou
 * de l'Étape de la compagnie du groupe au tour de campagne, sinon celui de la scène ; la visibilité celle du facteur
 * environnemental d'une bataille de masse, sinon du jour de mer actif, sinon de la scène. Un intérieur n'en a
 * aucun. #2533 c.6071899887 ; EDOC 08 l.82 ; ADE II 08 l.317
 */
import type { BattleState, Jeu, EtatObserve } from './etat';
import type { TravelRecapDay } from './travelFlow';
import { tempsPenalise, weatherVisibiliteM, type Weather } from '../engine/travelStages';
import { abriTrouve } from '../engine/activities';
import type { Combatant } from '../engine/types';
import { vapeursPercees } from '../engine/perception';
import { catalogueDu } from '../engine/catalogueDu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { VoileDeVue } from './monde/lineOfSight';
import type { CirconstancesDeLaMagie } from '../engine/magieDesObjets';
import { axesImposes, meteoDeMer, windForces, type SeaWeather } from '../engine/seaWeather';
import { meteosActives, type MeteoImposeeDuNavire } from '../engine/seaVoyage';
import { resoudreLeChoixDOp, type ChoixDOp } from '../engine/opAChoix';
import type { OpsCtx } from '../engine/ops/contexte';
import { nomDeSource } from '../engine/faits';
import type { AxeDuCiel } from '../data/schemas/grammaire/valeurs/meteo';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import type { FaitRevele } from '../engine/journal';
import type { Get, Set } from './flowTypes';
import { isIndoor } from './monde/scene';
import { corpsDe, distanceAuSol } from './monde/footprint';
import {
  losBlockingTiles,
  zonesEnJeu,
  semisDeLaPart,
} from './monde/zones';
import { casesDansLaPortee } from '../engine/grid';
import { echelleDe } from '../geometry/grid';
import type { IdDeCompagnie } from './designations';
import { aleaQuiPese } from './aleaDeBataille';
import { compagnieDeLaPlace, placeDuPorteur, type EtatDesPlaces } from './compagnies';
import { voyageursDuHeros } from './voyageursDuTrajet';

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

/** Une météo imposée au ciel de la compagnie `compagnie` (`EtatDeJeu.meteosDuCiel`) : `temps`, celui qu'il fait à terre ; `avant`, la météo du jour de mer
 *  qu'elle recouvre. TOS 28 l.164 */
export interface MeteoDuCiel extends Pick<MeteoImposeeDuNavire, 'label' | 'jusqua' | 'meteo'> {
  compagnie: IdDeCompagnie;
  /** Un Sort qui se dissipe la tient (`SpellData.indissipable`). HEPG 46 l.111, l.121 */
  magique?: true;
  temps?: Weather;
  avant?: SeaWeather;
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

/** Les météos du ciel de la compagnie `compagnie` qui valent encore. TOS 28 l.164 */
const cielDe = ({ meteosDuCiel, gameTime }: Pick<Jeu, 'gameTime'> & Partial<Pick<Jeu, 'meteosDuCiel'>>, compagnie: IdDeCompagnie | undefined): MeteoDuCiel[] =>
  meteosActives(meteosDuCiel?.filter((m) => m.compagnie === compagnie), gameTime);

/** Ce que lit `meteoDuLieu`. */
export type EtatDeLaMeteo = Pick<Jeu, 'scene' | 'travelPlan' | 'gameTime'> & Partial<Pick<EtatObserve, 'tourDeCampagne' | 'compagnieDuGroupe' | 'meteosDuCiel' | 'massBattle'>> & Partial<CatalogueDeLaPartie>;

/** La météo du lieu où se tient la compagnie `compagnie`, celle du groupe par défaut, repliée axe par axe ; vide en
 *  intérieur. Une autre compagnie n'a que son ciel et le temps de son Étape au tour de campagne. MyEdO/game#7127 ; TOS 28 l.164 */
export function meteoDuLieu(etat: EtatDeLaMeteo, compagnie: IdDeCompagnie | undefined = etat.compagnieDuGroupe): MeteoDuLieu {
  const { scene, travelPlan }: Partial<Pick<Jeu, 'scene' | 'travelPlan'>> = compagnie === etat.compagnieDuGroupe ? etat : {};
  if (scene && isIndoor(scene)) return {};
  const etape = travelPlan?.stage ?? (compagnie === undefined ? undefined : etat.tourDeCampagne?.trajets[compagnie]?.stage);
  const enRoute = travelPlan ? activeDayWeather({ travelPlan }) : etape?.weather;
  const duCiel = cielDe(etat, compagnie);
  const impose = duCiel.filter((m) => m.temps).pop()?.temps;
  const temps = impose ?? enRoute ?? scene?.weather?.id;
  const cat = catalogueDu(etat);
  const aLEtape = impose !== undefined || enRoute === undefined ? undefined : etape;
  const tient = temps !== undefined && (aLEtape !== undefined || tempsPenalise(temps, etat.gameTime, cat));
  const penalise = tient && (!aLEtape || !!aLEtape.close || !abriTrouve(aLEtape.results));
  const visibiliteM = tient ? weatherVisibiliteM(temps, cat) : undefined;
  const deLAlea = compagnie === etat.compagnieDuGroupe ? aleaQuiPese(etat)?.rangee.visibilite : undefined;
  const visibilite = duCiel.filter((m) => m.meteo?.visibilite).pop()?.meteo?.visibilite?.id ?? deLAlea?.id ?? travelPlan?.sea?.weather?.visibilite ?? scene?.visibilite?.id;
  return { ...(temps && { temps }), ...(temps && penalise && { subi: temps }), ...(visibilite && { visibilite }), ...(visibiliteM !== undefined && { visibiliteM }) };
}

/** Le temps que subit le porteur `id`, héros ou bête (`placeDuPorteur`), là où se tient sa compagnie (`compagnieDeLaPlace`,
 *  `meteoDuLieu`), celui du groupe pour qui n'a pas de place ; aucun dans une geôle. EDOC 08 l.82 ; Lustria 83 l.56 */
export function tempsSubiPar(etat: EtatDeLaMeteo & EtatDesPlaces & Pick<Jeu, 'compagnieDuGroupe' | 'possessions'>, id: string): Weather | undefined {
  const place = placeDuPorteur(etat, id);
  if (place?.ou === 'geole' || place?.ou === 'horsDuMonde') return undefined;
  return meteoDuLieu(etat, place && compagnieDeLaPlace(etat, place)).subi;
}

/** Le degré `id` de `axe` tel qu'il est où se tient `c` : décalé du plus fort des crans des zones du combat qui l'ont à leur portée
 *  (`BattleZone.cielAlentour`), sans sortir de l'échelle. MDG 13 l.226-247 ; HEPG 46 l.135 */
export function cielAlentour<T extends string | undefined>(etat: Partial<Pick<Jeu, 'battle' | 'scene'>> & Partial<CatalogueDeLaPartie>, c: Combatant, axe: 'visibilite' | 'vent', id: T): T | string {
  const { battle, scene = null } = etat;
  const corps = corpsDe(c);
  if (id === undefined || !corps) return id;
  const cat = catalogueDu(etat);
  const crans = (battle?.zones ?? []).flatMap(({ tiles, cielAlentour: ciel }) => {
    if (!ciel?.[axe]) return [];
    const portee = casesDansLaPortee(ciel.metres, echelleDe(scene));
    return tiles.flatMap(semisDeLaPart).some((pos) => distanceAuSol(scene, corps, { pos }, cat) <= portee) ? [ciel[axe]] : [];
  });
  if (!crans.length) return id;
  const plusFort = crans.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a));
  const echelle = axe === 'vent' ? windForces(cat) : meteoDeMer(cat).visibilites.map((v) => v.id).reverse();
  return echelle[Math.min(echelle.length - 1, Math.max(0, echelle.indexOf(id) + plusFort))];
}

/** Le temps ou la visibilité du lieu de `compagnie` baignent-ils `c` de brume ou de vapeurs ? VDM 08 l.141 */
export function dansLaBrumeDuTemps(etat: EtatDeLaMeteo & Partial<Pick<Jeu, 'battle'>>, c: Combatant, compagnie: IdDeCompagnie | undefined): boolean {
  const cat = catalogueDu(etat), { temps, visibilite } = meteoDuLieu(etat, compagnie);
  const degre = cielAlentour(etat, c, 'visibilite', visibilite);
  return !!entreeDe('weatherConditions', temps, cat)?.brume || !!meteoDeMer(cat).visibilites.find((v) => v.id === degre)?.drPenalty;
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

/** Les météos imposées au jour de mer : celles du navire, puis celles du ciel. MDG 15 l.247 ; TOS 28 l.164 */
export const meteosDuJourDeMer = (s: Pick<Jeu, 'vessel' | 'meteosDuCiel' | 'compagnieDuGroupe' | 'gameTime'>): MeteoImposeeDuNavire[] =>
  [...meteosActives(s.vessel?.meteosImposees, s.gameTime), ...cielDe(s, s.compagnieDuGroupe)];

/** Les axes que compose une météo au choix : en mer ceux de sa météo, à terre le temps et la visibilité. TOS 28 l.164 */
const AXES_EN_MER: readonly AxeDuCiel[] = ['precipitations', 'temperature', 'visibilite', 'vent'];
const AXES_A_TERRE: readonly AxeDuCiel[] = ['temps', 'visibilite'];

/** Les valeurs offertes pour `axe` : à terre, les temps que tirent les saisons. EDOC 08 l.52-59 ; MDG 13 l.187-299 */
function valeursDeLAxe(axe: AxeDuCiel, cat: Catalogue): ChoixDOp[] {
  const mer = meteoDeMer(cat);
  const fiches: readonly { id: string; label: string }[] = axe === 'precipitations' ? mer.precipitations
    : axe === 'visibilite' ? mer.visibilites
      : axe === 'vent' ? mer.vents
        : axe === 'temperature' ? cat['weather.json'].temperatures
          : [...new Set(collectionDuCatalogue('weather', cat).flatMap((s) => (s.debut ? s.entries.map((e) => e.weather.id) : [])))].flatMap((id) => entreeDe('weatherConditions', id, cat) ?? []);
  return fiches.map((f) => ({ key: f.id, label: dataLabel(f.label) }));
}

/** Branche la météo du ciel (`OpsCtx.onMeteo`) : chaque axe au choix du lieu se demande à l'auteur, le premier de ses valeurs valant pour
 *  qui n'est tenu par personne ; composée, elle recouvre le temps du lieu jusqu'à son échéance. TOS 28 l.164 */
export function crochetDuCiel(get: Get, set: Set): Required<Pick<OpsCtx, 'onMeteo'>> {
  const onMeteo: NonNullable<OpsCtx['onMeteo']> = (cible, o, minutes, ctx) => {
    const { travelPlan, catalogue: cat, gameTime, meteosDuCiel, compagnieDuGroupe } = get();
    const voyageurs = voyageursDuHeros(get(), cible.id);
    const compagnie = voyageurs === 'groupe' ? compagnieDuGroupe : voyageurs.compagnie;
    const sea = travelPlan?.sea;
    const [axe, ...suivants] = (o.auChoix ?? []).filter((a) => (sea ? AXES_EN_MER : AXES_A_TERRE).includes(a));
    if (axe) {
      const op = { ...o, auChoix: [axe, ...suivants] };
      const valeurs = valeursDeLAxe(axe, cat);
      if (ctx.onChoixDOp?.(cible, op, valeurs, ctx)) return false;
      const tranchee = resoudreLeChoixDOp(op, valeurs[0].key, cat);
      return tranchee.op === 'meteoImposee' && onMeteo(cible, tranchee, minutes, ctx);
    }
    const { weather } = sea ?? {};
    set({
      meteosDuCiel: [...meteosActives(meteosDuCiel, gameTime), {
        compagnie, label: nomDeSource(ctx), jusqua: gameTime + minutes, ...(ctx.source?.kind === 'sort' && !entreeDe('spells', ctx.source.id, cat)?.indissipable ? { magique: true as const } : {}), ...(o.temps ? { temps: o.temps.id } : {}), ...(o.meteo ? { meteo: o.meteo } : {}),
        ...(weather && !cielDe(get(), compagnie).some((m) => m.avant) ? { avant: weather } : {}),
      }],
      ...(travelPlan && sea && weather && o.meteo ? { travelPlan: { ...travelPlan, sea: { ...sea, weather: { ...weather, ...axesImposes(o.meteo) } } } } : {}),
    });
    return true;
  };
  return { onMeteo };
}

/** Ce que dit le lieu du groupe à la minute `a` : le temps à terre, le vent en mer, la force du vent qu'on lui connaît (-1, aucune), et la météo du ciel qui les impose. */
function cielA(s: EtatDeLaMeteo, a: number): { ciel: { temps?: string; vent?: string }; force: number; impose?: MeteoDuCiel } {
  const duCiel = cielDe({ ...s, gameTime: a }, s.compagnieDuGroupe), sea = s.travelPlan?.sea;
  const impose = duCiel.filter((m) => (sea ? m.meteo?.vent : m.temps)).pop();
  const naturel = duCiel.length || !s.meteosDuCiel?.some((m) => m.avant) ? sea?.weather : s.meteosDuCiel.find((m) => m.avant)?.avant;
  const vent = impose?.meteo?.vent?.id ?? naturel?.vent;
  return { ciel: sea ? { vent } : { temps: meteoDuLieu({ ...s, gameTime: a }).temps }, force: windForces(catalogueDu(s)).indexOf(vent ?? ''), impose };
}

/** La tempête qu'il fait où se tient le groupe et celles qui la suivent sous le même Sort, `undefined` : aucune. HEPG 46 l.111 */
export function tempeteDuLieu(s: EtatDeLaMeteo): Omit<Extract<FaitRevele, { quoi: 'tempete' }>, 'quoi'> | undefined {
  const cat = catalogueDu(s), { ciel, force, impose } = cielA(s, s.gameTime);
  const forte = ({ temps, vent }: typeof ciel): boolean => !!entreeDe('weatherConditions', temps, cat)?.tempete || !!meteoDeMer(cat).vents.find((v) => v.id === vent)?.tempete;
  if (!forte(ciel)) return undefined;
  if (!impose) return { ...ciel, jusquA: (dayIndex(s.gameTime) + 1) * MINUTES_PER_DAY };
  const suite = cielA(s, impose.jusqua);
  const evolution = !forte(suite.ciel) || suite.force < force ? 'faiblit' as const : suite.force > force ? 'forcit' as const : undefined;
  return { ...ciel, jusquA: impose.jusqua, ...(evolution ? { evolution } : {}), ...(impose.magique ? { magique: true as const } : {}) };
}

/** L'aube a tiré la météo du jour de mer sous celles du ciel : aucune ne recouvre plus la veille. */
export function figerLeCielDuJour(get: Get, set: Set): void {
  const { meteosDuCiel, compagnieDuGroupe } = get();
  const recouvre = (m: MeteoDuCiel) => !!m.avant && m.compagnie === compagnieDuGroupe;
  if (meteosDuCiel.some(recouvre)) set({ meteosDuCiel: meteosDuCiel.map((m) => (recouvre(m) ? { ...m, avant: undefined } : m)) });
}

/** Retire les météos du ciel échues et rend au jour de mer celle qu'elles recouvraient. TOS 28 l.164 */
export function rendreLeCiel(get: Get, set: Set): void {
  const { meteosDuCiel, gameTime, travelPlan, compagnieDuGroupe } = get();
  const restent = meteosActives<MeteoDuCiel>(meteosDuCiel, gameTime);
  if (restent.length === meteosDuCiel.length) return;
  const avant = meteosDuCiel.find((m) => m.avant && m.compagnie === compagnieDuGroupe)?.avant;
  const duGroupe = restent.filter((m) => m.compagnie === compagnieDuGroupe);
  const sea = travelPlan?.sea;
  set({
    meteosDuCiel: restent.map((m) => (m === duGroupe[0] && avant ? { ...m, avant } : m)),
    ...(avant && travelPlan && sea?.weather
      ? { travelPlan: { ...travelPlan, sea: { ...sea, weather: duGroupe.reduce((w, m) => ({ ...w, ...(m.meteo ? axesImposes(m.meteo) : {}) }), avant) } } } : {}),
  });
}
