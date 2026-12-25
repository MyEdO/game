/**
 * LA MÉTÉO DU LIEU (#5493) : le temps qu'il fait là où se tient le groupe et sa visibilité, que lisent le combat,
 * l'Exposition, le repos et le rendu. Chaque axe se replie seul, après celui qu'un Sort impose (`meteosDuCiel`) : le temps est celui du jour de voyage terrestre actif,
 * sinon celui de la scène ; la visibilité celle du jour de mer actif, sinon celle de la scène. Un intérieur n'en a
 * aucun. #2533 c.6071899887 ; EDOC 08 l.82
 */
import type { Jeu } from './etat';
import type { TravelRecapDay } from './travelFlow';
import type { CirconstancesDeLaMagie } from '../engine/magieDesObjets';
import type { Weather } from '../engine/travelStages';
import { axesImposes, meteoDeMer, type SeaWeather } from '../engine/seaWeather';
import { meteosActives, type MeteoImposeeDuNavire } from '../engine/seaVoyage';
import { resoudreLeChoixDOp, type ChoixDOp } from '../engine/opAChoix';
import type { OpsCtx } from '../engine/ops';
import { nomDeSource } from '../engine/faits';
import type { AxeDuCiel } from '../data/schemas/grammaire/valeurs';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import type { Get, Set } from './flowTypes';
import { isIndoor } from './monde/scene';

/** Le temps (`weather.json › conditions`) et la visibilité (`sea-weather.json › visibilites`) du lieu, chacun absent
 *  quand rien ne le pose. */
export interface MeteoDuLieu {
  temps?: Weather;
  visibilite?: string;
}

/** Une météo imposée au ciel du lieu (`EtatDeJeu.meteosDuCiel`) : `temps`, celui qu'il fait à terre ; `avant`, la météo du jour de mer
 *  qu'elle recouvre. TOS 28 l.164 */
export interface MeteoDuCiel extends Pick<MeteoImposeeDuNavire, 'label' | 'jusqua' | 'meteo'> {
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

/** La météo du lieu de `etat`, repliée axe par axe ; vide en intérieur. */
export function meteoDuLieu(etat: Pick<Jeu, 'scene' | 'travelPlan' | 'gameTime' | 'meteosDuCiel'>): MeteoDuLieu {
  const { scene } = etat;
  if (scene && isIndoor(scene)) return {};
  const imposees = meteosActives(etat.meteosDuCiel, etat.gameTime);
  const temps = imposees.filter((m) => m.temps).pop()?.temps ?? activeDayWeather(etat) ?? scene?.weather?.id;
  const visibilite = imposees.filter((m) => m.meteo?.visibilite).pop()?.meteo?.visibilite?.id ?? etat.travelPlan?.sea?.weather?.visibilite ?? scene?.visibilite?.id;
  return { ...(temps && { temps }), ...(visibilite && { visibilite }) };
}

/** L'heure, et si le groupe est en plein air : en voyage hors d'un combat, ou là où aucune scène n'est un intérieur. ADE II 04 l.167 */
export const circonstancesDuGroupe = (s: Pick<Jeu, 'gameTime' | 'travelPlan' | 'battle' | 'scene'>): CirconstancesDeLaMagie =>
  ({ gameTime: s.gameTime, pleinAir: (s.travelPlan !== null && !s.battle) || !s.scene || !isIndoor(s.scene) });

/** Les météos imposées au jour de mer : celles du navire, puis celles du ciel. MDG 15 l.248 ; TOS 28 l.164 */
export const meteosDuJourDeMer = (s: Pick<Jeu, 'vessel' | 'meteosDuCiel' | 'gameTime'>): MeteoImposeeDuNavire[] =>
  [...meteosActives(s.vessel?.meteosImposees, s.gameTime), ...meteosActives(s.meteosDuCiel, s.gameTime)];

/** Les axes que compose une météo au choix : en mer ceux de sa météo, à terre le temps et la visibilité. TOS 28 l.164 */
const AXES_EN_MER: readonly AxeDuCiel[] = ['precipitations', 'temperature', 'visibilite', 'vent'];
const AXES_A_TERRE: readonly AxeDuCiel[] = ['temps', 'visibilite'];

/** Les valeurs offertes pour `axe` : à terre, les temps que tirent les saisons. EDOC 08 l.52-59 ; MDG 13 l.187-300 */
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
    const { travelPlan, catalogue: cat, gameTime, meteosDuCiel } = get();
    const sea = travelPlan?.sea;
    const [axe, ...suivants] = (o.auChoix ?? []).filter((a) => (sea ? AXES_EN_MER : AXES_A_TERRE).includes(a));
    if (axe) {
      const op = { ...o, auChoix: [axe, ...suivants] };
      const valeurs = valeursDeLAxe(axe, cat);
      if (ctx.onChoixDOp?.(cible, op, valeurs, ctx)) return false;
      const tranchee = resoudreLeChoixDOp(op, valeurs[0].key, cat);
      return tranchee.op === 'meteoImposee' && onMeteo(cible, tranchee, minutes, ctx);
    }
    const enCours = meteosActives(meteosDuCiel, gameTime);
    const { weather } = sea ?? {};
    set({
      meteosDuCiel: [...enCours, {
        label: nomDeSource(ctx), jusqua: gameTime + minutes, ...(o.temps ? { temps: o.temps.id } : {}), ...(o.meteo ? { meteo: o.meteo } : {}),
        ...(weather && !enCours.some((m) => m.avant) ? { avant: weather } : {}),
      }],
      ...(travelPlan && sea && weather && o.meteo ? { travelPlan: { ...travelPlan, sea: { ...sea, weather: { ...weather, ...axesImposes(o.meteo) } } } } : {}),
    });
    return true;
  };
  return { onMeteo };
}

/** L'aube a tiré la météo du jour de mer sous celles du ciel : aucune ne recouvre plus la veille. */
export function figerLeCielDuJour(get: Get, set: Set): void {
  const { meteosDuCiel } = get();
  if (meteosDuCiel.some((m) => m.avant)) set({ meteosDuCiel: meteosDuCiel.map(({ avant: _avant, ...m }) => m) });
}

/** Retire les météos du ciel échues et rend au jour de mer celle qu'elles recouvraient. TOS 28 l.164 */
export function rendreLeCiel(get: Get, set: Set): void {
  const { meteosDuCiel, gameTime, travelPlan } = get();
  const restent = meteosActives<MeteoDuCiel>(meteosDuCiel, gameTime);
  if (restent.length === meteosDuCiel.length) return;
  const avant = meteosDuCiel.find((m) => m.avant)?.avant;
  const sea = travelPlan?.sea;
  set({
    meteosDuCiel: restent.map((m, i) => (i === 0 && avant ? { ...m, avant } : m)),
    ...(avant && travelPlan && sea?.weather
      ? { travelPlan: { ...travelPlan, sea: { ...sea, weather: restent.reduce((w, m) => ({ ...w, ...(m.meteo ? axesImposes(m.meteo) : {}) }), avant) } } } : {}),
  });
}
