/**
 * LA MÉTÉO DU LIEU (#5493, #6655) : le ciel où se tient le groupe, que lisent le combat, l'Exposition, le repos et le rendu.
 * Chaque axe se replie seul, après celui qu'un Sort impose (`meteosDuCiel`) : la visibilité du facteur environnemental d'une
 * bataille de masse, puis le jour de voyage terrestre actif, ou l'Étape de la compagnie du groupe au tour de campagne, puis la
 * scène ; en mer, la scène que la traversée a ouverte, puis le jour de mer. Un intérieur n'en a aucun. #2533 c.6071899887 ;
 * EDOC 052 l.33 ; MDG 63 l.3-87 ; ADE II 29 l.208
 */
import { abriTrouve } from '../engine/postesDEtape';
import { cielPose, cielPoseEnMer, degreDuCiel, degresDeLAxe, tempeteDuCiel, type Ciel, type CielDeMer } from '../engine/ciel';
import type { BattleState } from './etatDeBataille';
import type { Jeu, EtatObserve } from './etat';
import type { TravelRecapDay } from './devisDeTrajet';
import { tempsPenalise, weatherVisibiliteM, type Weather } from '../engine/travelStages';
import type { Combatant } from '../engine/types';
import { vapeursPercees } from '../engine/perception';
import { catalogueDu } from '../engine/catalogueDu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { VoileDeVue } from './monde/lineOfSight';
import type { CirconstancesDeLaMagie } from '../engine/magieDesObjets';
import { windForces } from '../engine/navigationAuVent';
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

/** Le ciel du lieu, chaque axe absent quand rien ne le pose, et `subi`, ce que le groupe en subit aux Tests et aux attaques : son
 *  temps, à son créneau (`tempsPenalise`), sinon à toute heure de l'Étape, et sans son abri (`abriTrouve`) ; sans temps, ses
 *  précipitations ; le vent. EDOC 052 l.33 ; MDG 63 l.26 ; Lustria 83 l.48, l.72 */
export interface MeteoDuLieu extends Ciel {
  subi?: Ciel;
  /** La portée (m) où ce temps borne la vue (`weatherVisibiliteM`), à son créneau ou à toute heure de l'Étape, abri compris.
   *  EDOC 052 l.29, l.33 ; Lustria 83 l.48, l.52, l.56 */
  visibiliteM?: number;
}

/** Une météo imposée au ciel de la compagnie `compagnie` (`EtatDeJeu.meteosDuCiel`) : `avant`, la météo du jour de mer
 *  qu'elle recouvre. TOS 28 l.164 */
export interface MeteoDuCiel extends Pick<MeteoImposeeDuNavire, 'label' | 'jusqua' | 'meteo'> {
  compagnie: IdDeCompagnie;
  /** Un Sort qui se dissipe la tient (`SpellData.indissipable`). HEPG 46 l.111, l.121 */
  magique?: true;
  avant?: CielDeMer;
}

/** Le jour de voyage EN COURS de `plan` (`plan.recap`, interruption comprise : l'embuscade se joue sous sa météo), ou
 *  clos, le dernier de `plan.log` : `ouvrirLeRepos` à la halte, `reprendreLeVoyage` à la reprise (#2533). */
export function jourDeVoyageActif(plan: Jeu['travelPlan']): TravelRecapDay | undefined {
  if (!plan) return undefined;
  return plan.recap ? plan.recap.days[plan.recap.days.length - 1] : plan.log?.[plan.log.length - 1];
}

/** Le temps du JOUR de voyage actif (EDOC 052 l.7-14), `undefined` hors voyage terrestre ou règle Étapes éteinte. */
export function activeDayWeather(etat: Pick<Jeu, 'travelPlan'>): Weather | undefined {
  return jourDeVoyageActif(etat.travelPlan)?.weather?.id;
}

/** Les météos du ciel de la compagnie `compagnie` qui valent encore. TOS 28 l.164 */
const cielDe = ({ meteosDuCiel, gameTime }: Pick<Jeu, 'gameTime'> & Partial<Pick<Jeu, 'meteosDuCiel'>>, compagnie: IdDeCompagnie | undefined): MeteoDuCiel[] =>
  meteosActives(meteosDuCiel?.filter((m) => m.compagnie === compagnie), gameTime);

/** Ce que lit `meteoDuLieu`. */
export type EtatDeLaMeteo = Pick<Jeu, 'scene' | 'travelPlan' | 'gameTime'> & Partial<Pick<EtatObserve, 'tourDeCampagne' | 'compagnieDuGroupe' | 'meteosDuCiel' | 'massBattle'>> & Partial<CatalogueDeLaPartie>;

/** La météo du lieu où se tient la compagnie `compagnie`, celle du groupe par défaut, repliée axe par axe ; vide en
 *  intérieur. Une autre compagnie n'a que son ciel et le temps de son Étape au tour de campagne. Un jour de mer dit ses quatre
 *  axes, jamais un temps de terre ; un temps dit déjà ce qui en tombe. MyEdO/game#7127 ; TOS 28 l.164 ; MDG 63 l.5 */
export function meteoDuLieu(etat: EtatDeLaMeteo, compagnie: IdDeCompagnie | undefined = etat.compagnieDuGroupe): MeteoDuLieu {
  const { scene, travelPlan }: Partial<Pick<Jeu, 'scene' | 'travelPlan'>> = compagnie === etat.compagnieDuGroupe ? etat : {};
  const { sea } = travelPlan ?? {};
  const surLeau = !!sea && !travelPlan?.interrupted;
  if (scene && !surLeau && isIndoor(scene)) return {};
  const etape = travelPlan?.stage ?? (compagnie === undefined ? undefined : etat.tourDeCampagne?.trajets[compagnie]?.stage);
  const enRoute = travelPlan ? activeDayWeather({ travelPlan }) : etape?.weather;
  const imposes = cielDe(etat, compagnie).flatMap((m) => m.meteo ?? []);
  const impose: Ciel = Object.assign({}, ...imposes.map(sea ? cielPoseEnMer : cielPose));
  const deLAlea = compagnie === etat.compagnieDuGroupe ? aleaQuiPese(etat)?.rangee.visibilite : undefined;
  const ciel: Ciel = {
    ...sea?.weather, ...(scene?.meteo && !surLeau && cielPose(scene.meteo)), ...(enRoute && { temps: enRoute }), ...(deLAlea && { visibilite: deLAlea.id }), ...impose,
  };
  if (ciel.temps) delete ciel.precipitations;
  const { temps, precipitations, vent } = ciel;
  const cat = catalogueDu(etat);
  const aLEtape = impose.temps !== undefined || enRoute === undefined ? undefined : etape;
  const tient = temps !== undefined && (aLEtape !== undefined || tempsPenalise(temps, etat.gameTime, cat));
  const penalise = tient && (!aLEtape || !!aLEtape.close || !abriTrouve(aLEtape.results));
  const visibiliteM = tient ? weatherVisibiliteM(temps, cat) : undefined;
  const subi: Ciel = { ...(penalise && { temps }), ...(precipitations && { precipitations }), ...(vent && { vent }) };
  return { ...ciel, ...(Object.keys(subi).length > 0 && { subi }), ...(visibiliteM !== undefined && { visibiliteM }) };
}

/** Le ciel que subit le porteur `id`, héros ou bête (`placeDuPorteur`), là où se tient sa compagnie (`compagnieDeLaPlace`,
 *  `meteoDuLieu`), celui du groupe pour qui n'a pas de place ; aucun dans une geôle, et rien de ce qui tombe sur le pont pour qui
 *  dort à bord. EDOC 052 l.33 ; MDG 63 l.26 ; Lustria 83 l.56 */
export function cielSubiPar(etat: EtatDeLaMeteo & EtatDesPlaces & Pick<Jeu, 'compagnieDuGroupe' | 'possessions'> & Partial<Pick<Jeu, 'pendingRest'>>, id: string): Ciel | undefined {
  const place = placeDuPorteur(etat, id);
  if (place?.ou === 'geole' || place?.ou === 'horsDuMonde') return undefined;
  const { subi } = meteoDuLieu(etat, place && compagnieDeLaPlace(etat, place));
  if (!subi?.precipitations || etat.pendingRest?.perHero[id]?.lodging !== 'bord') return subi;
  const { precipitations: _surLePont, ...abrite } = subi;
  return abrite;
}

/** Les échelles qu'une zone décale, un cran de plus vers la fin. MDG 63 l.67-87 */
const ECHELLES: { [A in 'visibilite' | 'vent']: (cat: Catalogue) => Ciel[A][] } = {
  visibilite: (cat) => degresDeLAxe('visibilite', cat).map((v) => v.id).reverse(),
  vent: windForces,
};

/** Le degré `id` de `axe` tel qu'il est où se tient `c` : décalé du plus fort des crans des zones du combat qui l'ont à leur portée
 *  (`BattleZone.cielAlentour`), sans sortir de l'échelle. MDG 63 l.67-87 ; HEPG 46 l.135 */
export function cielAlentour<A extends 'visibilite' | 'vent'>(etat: Partial<Pick<Jeu, 'battle' | 'scene'>> & Partial<CatalogueDeLaPartie>, c: Combatant, axe: A, id: Ciel[A]): Ciel[A] {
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
  const echelle = ECHELLES[axe](cat);
  return echelle[Math.min(echelle.length - 1, Math.max(0, echelle.findIndex((degre) => degre === id) + plusFort))];
}

/** Le temps ou la visibilité du lieu de `compagnie` baignent-ils `c` de brume ou de vapeurs ? VDM 49 l.22 */
export function dansLaBrumeDuTemps(etat: EtatDeLaMeteo & Partial<Pick<Jeu, 'battle'>>, c: Combatant, compagnie: IdDeCompagnie | undefined): boolean {
  const cat = catalogueDu(etat), { temps, visibilite } = meteoDuLieu(etat, compagnie);
  const degre = cielAlentour(etat, c, 'visibilite', visibilite);
  return !!entreeDe('weatherConditions', temps, cat)?.brume || (degre !== undefined && !!degreDuCiel('visibilite', degre, cat).drPenalty);
}

/** Le voile de la vue de `regard` au lieu : ce que lui bloquent les zones en jeu (`zonesEnJeu`), hors les vapeurs qu'il perce (de
 *  personne, toutes), et la portée où le temps la borne. SOURCE UNIQUE de l'exploration et du combat. EDOC 052 l.29, l.33 ;
 *  Lustria 83 l.48, l.56 ; MDG 29 l.130 ; DPG 34 l.183 */
export function voileDuLieu(etat: EtatDeLaMeteo & { battle: Pick<BattleState, 'zones'> | null }, regard: Combatant | null): VoileDeVue {
  const zones = zonesEnJeu(etat);
  const percees = regard && zones?.some((z) => z.vapeur) ? vapeursPercees(regard, catalogueDu(etat)) : null;
  return { fumee: losBlockingTiles(zones, percees), porteeM: meteoDuLieu(etat).visibiliteM };
}

/** L'heure, et si le groupe est en plein air : en voyage hors d'un combat, ou là où aucune scène n'est un intérieur. ADE II 21 l.167 */
export const circonstancesDuGroupe = (s: Pick<Jeu, 'gameTime' | 'travelPlan' | 'battle' | 'scene'>): CirconstancesDeLaMagie =>
  ({ gameTime: s.gameTime, pleinAir: (s.travelPlan !== null && !s.battle) || !s.scene || !isIndoor(s.scene) });

/** Les météos imposées au jour de mer : celles du navire, puis celles du ciel. MDG 79 l.167 ; TOS 28 l.164 */
export const meteosDuJourDeMer = (s: Pick<Jeu, 'vessel' | 'meteosDuCiel' | 'compagnieDuGroupe' | 'gameTime'>): MeteoImposeeDuNavire[] =>
  [...meteosActives(s.vessel?.meteosImposees, s.gameTime), ...cielDe(s, s.compagnieDuGroupe)];

/** Les axes que compose une météo au choix : en mer ceux de sa météo, à terre le temps et la visibilité. TOS 28 l.164 */
const AXES_EN_MER: readonly AxeDuCiel[] = ['precipitations', 'temperature', 'visibilite', 'vent'];
const AXES_A_TERRE: readonly AxeDuCiel[] = ['temps', 'visibilite'];

/** Les valeurs offertes pour `axe` : des temps, ceux que tirent les saisons datées. EDOC 052 l.7-14 ; MDG 63 l.28-136 */
function valeursDeLAxe(axe: AxeDuCiel, cat: Catalogue): ChoixDOp[] {
  const tires = axe === 'temps' && new Set(collectionDuCatalogue('weather', cat).flatMap((s) => (s.debut ? s.entries.map((e) => e.temps?.id) : [])));
  return degresDeLAxe(axe, cat).filter((d) => !tires || tires.has(d.id as Weather)).map((d) => ({ key: d.id, label: dataLabel(d.label) }));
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
        compagnie, label: nomDeSource(ctx), jusqua: gameTime + minutes, ...(ctx.source?.kind === 'sort' && !entreeDe('spells', ctx.source.id, cat)?.indissipable ? { magique: true as const } : {}), ...(o.meteo ? { meteo: o.meteo } : {}),
        ...(weather && !cielDe(get(), compagnie).some((m) => m.avant) ? { avant: weather } : {}),
      }],
      ...(travelPlan && sea && weather && o.meteo ? { travelPlan: { ...travelPlan, sea: { ...sea, weather: { ...weather, ...cielPoseEnMer(o.meteo) } } } } : {}),
    });
    return true;
  };
  return { onMeteo };
}

/** Ce que dit le lieu du groupe à la minute `a`, sous la météo du ciel qui vaut encore : son temps et son vent, la force de ce vent
 *  (-1, aucune), et la météo du ciel qui les impose. */
function cielA(s: EtatDeLaMeteo, a: number): { ciel: Pick<Ciel, 'temps' | 'vent'>; force: number; impose?: MeteoDuCiel } {
  const duCiel = cielDe({ ...s, gameTime: a }, s.compagnieDuGroupe), { travelPlan } = s, sea = travelPlan?.sea;
  const naturel = duCiel.length || !s.meteosDuCiel?.some((m) => m.avant) ? sea?.weather : s.meteosDuCiel.find((m) => m.avant)?.avant;
  const { temps, vent } = meteoDuLieu({ ...s, gameTime: a, travelPlan: travelPlan && sea ? { ...travelPlan, sea: { ...sea, weather: naturel } } : travelPlan });
  const impose = duCiel.filter((m) => (sea ? m.meteo?.vent : m.meteo?.temps ?? m.meteo?.vent)).pop();
  return { ciel: { ...(temps && { temps }), ...(vent && { vent }) }, force: windForces(catalogueDu(s)).findIndex((f) => f === vent), impose };
}

/** La tempête qu'il fait où se tient le groupe et celles qui la suivent sous le même Sort, `undefined` : aucune. HEPG 46 l.111 */
export function tempeteDuLieu(s: EtatDeLaMeteo): Omit<Extract<FaitRevele, { quoi: 'tempete' }>, 'quoi'> | undefined {
  const cat = catalogueDu(s), { ciel, force, impose } = cielA(s, s.gameTime);
  if (!tempeteDuCiel(ciel, cat)) return undefined;
  if (!impose) return { ...ciel, jusquA: (dayIndex(s.gameTime) + 1) * MINUTES_PER_DAY };
  const suite = cielA(s, impose.jusqua);
  const evolution = !tempeteDuCiel(suite.ciel, cat) || suite.force < force ? 'faiblit' as const : suite.force > force ? 'forcit' as const : undefined;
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
      ? { travelPlan: { ...travelPlan, sea: { ...sea, weather: duGroupe.reduce((w, m) => ({ ...w, ...(m.meteo ? cielPoseEnMer(m.meteo) : {}) }), avant) } } } : {}),
  });
}
