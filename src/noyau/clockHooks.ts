/**
 * Hooks d'HORLOGE (`onHorloge`, `onWake`) — module BUS-OWNED, jumeau hors-combat de
 * `combat/roundHooks.ts` / `combat/turnHooks.ts` pour les événements de cycle CALENDAIRE. Aucun dispatch
 * par KIND : le porteur peut être un Trait, un Talent, un État, un symptôme, une Mutation, un effet
 * actif — `effectSourcesOf` (source unique) les réunit déjà.
 *
 * `onHorloge` : `avancerLHorloge` (`horloge.ts`) relève les échéances de son pas (`echeancesDuPas`) et
 * les joue une à une (`jouerLEcheance`). `onWake` : `runDailyUpkeep` l'émet au réveil des dormeurs.
 */
import { applyTriggeredEffects, fireTriggers } from './declenchement';
import { effectSourcesOf, type TriggerSource } from './triggeredEffects';
import { combatConditionCtx } from './combat/flowEval';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { acteursEnJeu, apresLeReport, porteurParId } from './monde/combatants';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import { navireVise } from './navireOps';
import { eprouverLesSansFiche } from './effets/equipage';
import { attendSonDestin } from './combat/hitModifiers';
import { reserveSoumiseALEntretien } from './compagnies';
import { flowPorteUneOp, type TriggeredEffect } from '../engine/flowCore';
import { echeancesFranchies, estPeriodeDHorloge } from '../engine/clock';
import { TIME_COST } from '../engine/timeCost';
import { catalogueDu } from '../engine/catalogueDu';
import { surFichesFigees } from '../engine/fichesFigees';
import { isVehicle } from '../engine/coque';
import { flattenFlow, isEffectOp, walkFlow } from '../engine/flowCore';
import { etatDeLaJauge, jaugesTenues, sureteDe, varier, type Jauge } from '../engine/jauges';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { NatureDInfluence } from '../data/schemas/grammaire/valeurs/enums';
import { EXPOSURE_LADDER } from '../engine/corruption';
import type { Applique } from '../engine/faits';
import type { OpsCtx, SourceDExposition } from '../engine/ops/contexte';
import { crochetsDeCorruption } from './corruptionFlow';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Get, Set as SetFn } from './flowTypes';
import type { EntreeDuJournal } from '../engine/journal';
import type { ActiveEffect, Combatant, Difficulty } from '../engine/types';
import { tempsSuspendu } from '../engine/suspension';
import { withSource } from './effetsDeLaSource';
import { phenomenesAgissants } from './magieDuLieu';

type ExpositionALaCorruption = NonNullable<OpsCtx['onCorruptionExposure']>;

/** Une Influence corruptrice retenue jusqu'à la dernière échéance d'une même minute : sa cible, puis ce qu'en lit son Test. */
export interface ExpositionRetenue { cible: string; source: SourceDExposition; nature: NatureDInfluence; difficulty?: Difficulty }

/** Une échéance d'effet `onHorloge` : l'effet de rang `rang` de la source `cle` du porteur `porteur`, due à `minute` ;
 *  `auFeuDuCamp`, son porteur est alors au feu d'un camp. VDM 61 l.22 */
export interface EcheanceDHorloge { minute: number; porteur: string; cle: string; rang: number; auFeuDuCamp?: true }

/** Les `sources` par clé propre à chaque instance : un effet actif se reconnaît à son id, à sa
 *  provenance, à son échéance et à son repère, deux instances d'une même clé à leur ordre. */
function parInstance(sources: Iterable<TriggerSource>): Map<string, TriggerSource> {
  const parCle = new Map<string, TriggerSource>();
  for (const s of sources) {
    let base = s.key;
    if (s.actif) {
      const { effectId, duration, cadenceDepuis } = s.actif;
      const { source } = s.effects[0];
      base = JSON.stringify(['actif', effectId, source?.kind, source?.id, duration.scale === 'clock' ? duration.until : duration.scale, cadenceDepuis]);
    }
    let cle = base;
    for (let n = 2; parCle.has(cle); n++) cle = `${base}#${n}`;
    parCle.set(cle, s);
  }
  return parCle;
}

/** Les sources d'effets `onHorloge` de `h`, par instance (`parInstance`) : les siennes, et, s'il est du groupe, les phénomènes du lieu. VDM 92 l.17 */
const sourcesACadence = (s: Pick<ReturnType<Get>, 'campaignNarratif' | 'catalogue'> & Parameters<typeof phenomenesAgissants>[0], h: Combatant): Map<string, TriggerSource> =>
  parInstance([
    ...surFichesFigees([h], () => effectSourcesOf(h, objetDuNarratif(s.campaignNarratif, s.catalogue), undefined, s.catalogue, 'onHorloge')),
    ...(s.party.some((x) => x.id === h.id) ? phenomenesAgissants(s, h, 'effects') : []).filter((p) => p.effects!.some((e) => e.trigger === 'onHorloge'))
      .map(({ id, label, effects }): TriggerSource => ({ effects: withSource(effects!, { kind: 'phenomene', id }), cap: 1, key: `phenomene:${id}`, label })),
  ]);

/** La coque du trajet, celle qu'elle a mise à l'eau (`TravelPlan.aLEau`), et celle du navire de campagne qui porte des États ou tient une réserve (`VehicleData.reserve`), hors de la
 *  bataille où l'une se bat. */
export function coquesHorsBataille(s: Jeu & Partial<CatalogueDeLaPartie>): Combatant[] {
  const { vessel } = s;
  const enBataille = !apresLeReport(s) && s.battle?.combatants.some((c) => estLeNavireDeCampagne(c, vessel));
  const trajet = s.travelPlan?.vehicle;
  const suivi = !!vessel && !enBataille && (!!vessel.conditions?.length || !!entreeDe('vehicles', vessel.vehicleId, catalogueDu(s))?.reserve);
  const campagne = suivi ? navireVise(s)?.coque : undefined;
  return [...new Set([trajet && !(enBataille && estLeNavireDeCampagne(trajet, vessel)) ? trajet : undefined, s.travelPlan?.aLEau, campagne])].flatMap((c) => c ?? []);
}

/** Le porteur `id` d'une échéance : `porteurParId`, sinon la coque hors bataille, que `coque` nomme. */
export function porteurDeLEcheance(get: Get, id: string): { h?: Combatant; coque?: Combatant } {
  const h = porteurParId(get(), id);
  const coque = h ? undefined : coquesHorsBataille(get()).find((c) => c.id === id);
  return { h: h ?? coque, coque };
}

/** L'effet actif `e` se joue-t-il à l'horloge ? */
const aCadence = (e: ActiveEffect): boolean => !!e.effects?.some(({ trigger }) => trigger === 'onHorloge');

/** Les porteurs que l'horloge parcourt, chacun une fois, sur sa copie en jeu, avec ses sources à cadence : les héros du groupe
 *  et de la réserve soumise à l'entretien, les véhicules de la bataille et les coques qui n'y sont pas (`coquesHorsBataille`) ;
 *  puis tout autre combattant, détenu ou PNJ hébergé, pour ses seuls effets actifs. DPG 30 l.117 */
function porteursDeLHorloge(get: Get): { h: Combatant; sources: Map<string, TriggerSource> }[] {
  const s = get();
  const suivis = [
    ...[...s.party, ...reserveSoumiseALEntretien(s).map((m) => m.heros)].map((h) => porteurParId(s, h.id) ?? h),
    ...(s.battle?.combatants.filter(isVehicle) ?? []), ...coquesHorsBataille(s),
  ];
  const vus = new Set(suivis.map((h) => h.id));
  const autres = [...acteursEnJeu(s), ...s.detenus.map((d) => d.heros), ...s.pnjsHeberges.map((p) => p.fiche)]
    .filter((c) => c.activeEffects?.some(aCadence) && !vus.has(c.id) && !!vus.add(c.id));
  return [
    ...suivis.map((h) => ({ h, sources: sourcesACadence(s, h) })),
    ...autres.map((h) => ({ h, sources: new Map([...sourcesACadence(s, h)].filter(([, { actif }]) => actif)) })),
  ];
}

/** `h` est-il la coque du navire de campagne au mouillage, rebâtie à chaque lecture (`navireVise`) ? Elle ne garde aucun repère. */
const rebatieALaLecture = ({ vessel, travelPlan, battle }: Jeu, h: Combatant): boolean =>
  estLeNavireDeCampagne(h, vessel) && h !== travelPlan?.vehicle && !battle?.combatants.includes(h);

/** Pose à l'heure courante le repère de chaque source en minutes jamais vue : un effet actif le porte
 *  (`ActiveEffect.cadenceDepuis`), une source du corps le tient dans `Combatant.cadences`, d'où sort celle qui a disparu. Rend les
 *  porteurs relevés, chacun avec ses sources à leur clé d'après le relevé. */
export function releverLesCadences(get: Get): ReturnType<typeof porteursDeLHorloge> {
  const s = get();
  const { gameTime } = s;
  return porteursDeLHorloge(get).map((porteur) => {
    const { h, sources } = porteur;
    if (tempsSuspendu(h) || rebatieALaLecture(s, h)) return porteur; // ADE3 47 l.57
    let pose = false;
    const cadences: Record<string, number> = {};
    for (const [cle, { actif, effects }] of sources) {
      if (!effects.some(({ tousLes }) => estPeriodeDHorloge(tousLes) && 'minutes' in tousLes)) continue;
      if (actif) {
        pose ||= actif.cadenceDepuis === undefined;
        actif.cadenceDepuis ??= gameTime;
      } else cadences[cle] = h.cadences?.[cle] ?? gameTime;
    }
    if (Object.keys(cadences).length) h.cadences = cadences;
    else delete h.cadences;
    return pose ? { h, sources: parInstance(sources.values()) } : porteur;
  });
}

/** L'effet `e` d'un objet expose-t-il son porteur à une Influence corruptrice, à une période en minutes qui revient ? Il en rend les minutes. PUR. */
const minutesDExposition = ({ trigger, tousLes, uneFois, source, flow }: TriggeredEffect): number | undefined =>
  (trigger === 'onHorloge' && !uneFois && source?.kind === 'objet' && estPeriodeDHorloge(tousLes) && 'minutes' in tousLes && flowPorteUneOp(flow, (o) => o.op === 'corruptionExposure') ? tousLes.minutes : undefined);

/** Le nom de l'objet que porte `h` et qui l'expose à une Influence corruptrice (`minutesDExposition`). LDB 19 l.61 ; CRB 043 l.43 */
export const objetQuiExpose = (s: Parameters<typeof sourcesACadence>[0], h: Combatant): string | undefined =>
  [...sourcesACadence(s, h).values()].find(({ effects }) => effects.some((e) => minutesDExposition(e) !== undefined))?.label;

/** D'où se compte l'effet `e` de la source `cle` de `h`, parmi ses sources `sources` : son repère (`releverLesCadences`) ; les objets qui
 *  l'exposent à une même période se comptent ensemble, depuis celui qu'il garde depuis le plus longtemps. LDB 19 l.61 ; CRB 043 l.43 */
function repereDeLaSource(h: Combatant, sources: ReadonlyMap<string, TriggerSource>, cle: string, e: TriggeredEffect): number | undefined {
  const { actif } = sources.get(cle)!;
  if (actif) return actif.cadenceDepuis;
  const minutes = minutesDExposition(e);
  if (minutes === undefined) return h.cadences?.[cle];
  return Math.min(...[...sources].flatMap(([x, { effects }]) => (effects.some((y) => minutesDExposition(y) === minutes) ? h.cadences?.[x] ?? [] : [])));
}

/** Les échéances que `h` franchit en `minutes` depuis l'heure courante, dans l'ordre de ses `sources`. Une source du corps sans
 *  repère compte depuis l'origine du calendrier : celle d'une coque au mouillage (`rebatieALaLecture`). Un effet `uneFois` n'a que la première. */
function echeancesDuPorteur(get: Get, { h, sources }: ReturnType<typeof porteursDeLHorloge>[number], minutes: number): EcheanceDHorloge[] {
  const { gameTime, catalogue } = get();
  return [...sources].flatMap(([cle, { actif, effects }]) => effects.flatMap((e, rang) => {
    if (e.trigger !== 'onHorloge' || !estPeriodeDHorloge(e.tousLes)) return [];
    const repere = repereDeLaSource(h, sources, cle, e) ?? (actif ? undefined : 0);
    const derniere = e.uneFois && 'minutes' in e.tousLes ? (repere ?? gameTime) + e.tousLes.minutes : Infinity;
    return echeancesFranchies(gameTime, gameTime + minutes, e.tousLes, repere, catalogue).filter((minute) => minute <= derniere).map((minute) => ({ minute, porteur: h.id, cle, rang }));
  }));
}

/** Les échéances que franchit un pas de `minutes` depuis l'heure courante, par date, puis dans l'ordre des porteurs et de
 *  leurs sources. Se lit avant que l'horloge avance. Les `campeurs` sont au feu de leur camp. */
export function echeancesDuPas(get: Get, minutes: number, campeurs: readonly string[] = []): EcheanceDHorloge[] {
  return releverLesCadences(get).filter(({ h }) => !h.dead && !attendSonDestin(get(), h)).flatMap((p) => echeancesDuPorteur(get, p, minutes).map((e): EcheanceDHorloge => (campeurs.includes(p.h.id) ? { ...e, auFeuDuCamp: true } : e))).sort((a, b) => a.minute - b.minute);
}

type JeuAuCatalogue = Jeu & Partial<CatalogueDeLaPartie>;

/** La réserve de `coque` que l'horloge déplace. */
export const reserveSousHorloge = (coque: Combatant, s: JeuAuCatalogue): Jauge | undefined =>
  jaugesTenues(coque, catalogueDu(s)).find((j) => j.surete && j.effects?.some((e) => e.trigger === 'onHorloge'));

/** Le score de la `jauge` de `coque` est-il hors de sa plage sûre (`sureteDe`) ? */
function horsSurete(coque: Combatant, jauge: Jauge, cat: Catalogue): boolean {
  const { score } = etatDeLaJauge(coque.jauges, jauge), surete = sureteDe(coque, jauge, cat);
  return !!surete && (score < surete.min || score > surete.max);
}

/** Une coque hors bataille a-t-elle sa réserve hors de sa plage sûre, l'horloge la déplaçant (`reserveSousHorloge`) ? */
export const reserveEpuisee = (s: JeuAuCatalogue): boolean => coquesHorsBataille(s).some((c) => {
  const jauge = reserveSousHorloge(c, s);
  return !!jauge && horsSurete(c, jauge, catalogueDu(s));
});

/** Les minutes d'un pas de `minutes` que l'horloge avance d'un trait hors combat : jusqu'à celle où une réserve quitte sa plage
 *  sûre, un Round à la fois hors d'elle. Les variations chiffrées de la réserve se comptent d'avance sur une copie de sa coque.
 *  DPG 30 l.117 */
export function pasDeLaReserve(get: Get, minutes: number): number {
  const s = get();
  if (s.battle || !coquesHorsBataille(s).some((c) => !c.dead && reserveSousHorloge(c, s))) return minutes;
  releverLesCadences(get);
  const cat = catalogueDu(s);
  let pas = minutes;
  for (const coque of coquesHorsBataille(s)) {
    const jauge = coque.dead ? undefined : reserveSousHorloge(coque, s);
    if (!jauge) continue;
    if (horsSurete(coque, jauge, cat)) return Math.min(pas, TIME_COST.combatRound);
    const essai = structuredClone(coque);
    const sources = sourcesACadence(get(), essai);
    for (const { minute, cle, rang } of echeancesDuPorteur(get, { h: essai, sources }, pas).sort((a, b) => a.minute - b.minute)) {
      const effet = sources.get(cle)?.effects[rang];
      if (effet?.on !== 'sonVehicule' || !walkFlow(effet.flow, (n) => (n.kind === 'effet' || n.kind === 'sequence' || n.kind === 'si' ? undefined : 'stop'))) continue;
      const conditions = combatConditionCtx(essai, { caster: essai, catalogue: cat });
      for (const e of flattenFlow(effet.flow, conditions, cat)) for (const o of isEffectOp(e) ? e.ops : []) {
        if (o.op !== 'jauge' || o.jauge.id !== jauge.id || typeof o.delta !== 'number') continue;
        essai.jauges = { ...essai.jauges, [jauge.id]: varier(etatDeLaJauge(essai.jauges, jauge), jauge, o.delta).etat };
      }
      if (!horsSurete(essai, jauge, cat)) continue;
      pas = minute - s.gameTime;
      break;
    }
  }
  return pas;
}

/** Les minutes que dure un repos de `minutes` à bord d'une coque dont la réserve s'épuise avant son terme, une seule quand elle est
 *  déjà épuisée sous la surface ; `undefined` quand il va au bout. DPG 30 l.117 */
export function reposSansReserve(get: Get, minutes: number): number | undefined {
  const s = get();
  if (reserveEpuisee(s) && !coquesHorsBataille(s).some((c) => (c.altitude ?? 0) < 0)) return undefined;
  const pas = pasDeLaReserve(get, minutes);
  return pas < minutes ? pas : undefined;
}

/** Joue l'échéance sur `h`, sa source relue : disparue, l'échéance tombe. Un Test ou un choix ouvre sa fenêtre. Celle d'une coque joue
 *  aussi ses gens sans fiche (`eprouverLesSansFiche`). Ses Influences
 *  corruptrices se retiennent dans `retenues`, au pire degré de chaque cible (`EXPOSURE_LADDER`). ADE II 21 l.166, l.181 */
export function jouerLEcheance(get: Get, set: SetFn, h: Combatant, { minute, cle, rang, auFeuDuCamp }: EcheanceDHorloge, retenues: ExpositionRetenue[]): EntreeDuJournal[] {
  const source = sourcesACadence(get(), h).get(cle);
  if (!source) return [];
  const { stacks, affliction, actif } = source;
  const onCorruptionExposure: ExpositionALaCorruption = (cible, source, nature, difficulty) => {
    const i = retenues.findIndex((r) => r.cible === cible.id);
    if (i < 0) retenues.push({ cible: cible.id, source, nature, difficulty });
    else if (EXPOSURE_LADDER.indexOf(source.niveau) > EXPOSURE_LADDER.indexOf(retenues[i].source.niveau)) retenues[i] = { cible: cible.id, source, nature, difficulty };
  };
  const effet = source.effects[rang], { vessel, catalogue } = get();
  const lignes = applyTriggeredEffects(get, h, [effet], 'onHorloge', { set, now: minute, auFeuDuCamp, stacks, affliction, actif, onCorruptionExposure });
  if (effet.on !== 'aBord' || !estLeNavireDeCampagne(h, vessel)) return lignes;
  const ops = flattenFlow(effet.flow, combatConditionCtx(h, { caster: h, catalogue }), catalogue).flatMap((e) => (isEffectOp(e) ? e.ops : []));
  return ops.length ? [...lignes, ...eprouverLesSansFiche(get, set, ops, effet.source)] : lignes; // DPG 30 l.117
}

/** Un Test d'Exposition par cible des Influences `retenues`, tous en une fenêtre. ADE II 21 l.166, l.181 */
export function jouerLesExpositions(get: Get, set: SetFn, retenues: readonly ExpositionRetenue[]): EntreeDuJournal[] {
  const { onCorruptionExposure } = crochetsDeCorruption(get, set);
  const sortie: Applique = [];
  for (const { cible, source, nature, difficulty } of retenues) {
    const c = porteurParId(get(), cible);
    if (c && !c.dead && !attendSonDestin(get(), c)) onCorruptionExposure(c, source, nature, difficulty, sortie);
  }
  return sortie;
}

/**
 * Déclenche `onWake`, à la minute `now` de leur réveil, sur chaque héros VIVANT de `porteurs`, dans leur ordre (ordre FIGÉ →
 * déroulé RNG déterministe). EARLY-OUT par porteur quand aucune de ses sources ne porte ce
 * déclencheur (coût nul pour la quasi-totalité des héros — patron `jouerLIssueDuTest`).
 * Un Test ouvre sa fenêtre (`resolveFlowTest`). Renvoie les lignes produites, que l'appelant range dans le bilan du jour. TOS 28 l.125
 */
export function fireWakeTriggers(get: Get, set: SetFn, porteurs: readonly Combatant[], now = get().gameTime): { entree: EntreeDuJournal; actorId: string }[] {
  const lines: { entree: EntreeDuJournal; actorId: string }[] = [];
  const { campaignNarratif, catalogue } = get();
  for (const h of porteurs) {
    if (h.dead || attendSonDestin(get(), h)) continue;
    if (!effectSourcesOf(h, objetDuNarratif(campaignNarratif, catalogue), undefined, catalogue, 'onWake').length) continue;
    lines.push(...fireTriggers(get, h, 'onWake', { set, now }).map((entree) => ({ entree, actorId: h.id })));
  }
  return lines;
}
