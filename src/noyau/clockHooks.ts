/**
 * Hooks d'HORLOGE (`onHorloge`, `onWake`) — module BUS-OWNED, jumeau hors-combat de
 * `combat/roundHooks.ts` / `combat/turnHooks.ts` pour les événements de cycle CALENDAIRE. Aucun dispatch
 * par KIND : le porteur peut être un Trait, un Talent, un État, un symptôme, une Mutation, un effet
 * actif — `effectSourcesOf` (source unique) les réunit déjà.
 *
 * `onHorloge` : `avancerLHorloge` (`horloge.ts`) relève les échéances de son pas (`echeancesDuPas`) et
 * les joue une à une (`jouerLEcheance`). `onWake` : `runDailyUpkeep` l'émet au réveil des dormeurs.
 */
import { applyTriggeredEffects, effectSourcesOf, fireTriggers, type TriggerSource } from './triggeredEffects';
import { combatConditionCtx } from './combat/flowEval';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { porteurParId } from './monde/combatants';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import { navireVise } from './navireOps';
import { eprouverLesSansFiche } from './combatEffects';
import { attendSonDestin } from './combat/hitModifiers';
import { reserveSoumiseALEntretien } from './compagnies';
import { echeancesFranchies, estPeriodeDHorloge } from '../engine/clock';
import { TIME_COST } from '../engine/timeCost';
import { catalogueDu } from '../engine/catalogueDu';
import { isVehicle } from '../engine/coque';
import { flattenFlow, isEffectOp, walkFlow } from '../engine/flowCore';
import { etatDeLaJauge, jaugesTenues, sureteDe, varier, type Jauge } from '../engine/jauges';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { NatureDInfluence } from '../data/schemas/grammaire/valeurs';
import { EXPOSURE_LADDER } from '../engine/corruption';
import type { OpsCtx, SourceDExposition } from '../engine/ops';
import { crochetsDeCorruption } from './corruptionFlow';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Get, Set as SetFn } from './flowTypes';
import type { EntreeDuJournal } from '../engine/journal';
import type { Combatant, Difficulty } from '../engine/types';

type ExpositionALaCorruption = NonNullable<OpsCtx['onCorruptionExposure']>;

/** Une Influence corruptrice retenue jusqu'à la dernière échéance d'une même minute : sa cible, puis ce qu'en lit son Test. */
export interface ExpositionRetenue { cible: string; source: SourceDExposition; nature?: NatureDInfluence; difficulty?: Difficulty }

/** Une échéance d'effet `onHorloge` : l'effet de rang `rang` de la source `cle` du porteur `porteur`, due à `minute`. */
export interface EcheanceDHorloge { minute: number; porteur: string; cle: string; rang: number }

/** Les sources d'effets `onHorloge` de `h`, par clé propre à chaque instance : un effet actif se reconnaît à son id, à sa
 *  provenance, à son échéance et à son repère, deux instances d'une même clé à leur ordre. */
function sourcesACadence(get: Get, h: Combatant): Map<string, TriggerSource> {
  const { campaignNarratif, catalogue } = get();
  const parCle = new Map<string, TriggerSource>();
  for (const s of effectSourcesOf(h, objetDuNarratif(campaignNarratif, catalogue), undefined, catalogue)) {
    if (!s.effects.some((e) => e.trigger === 'onHorloge')) continue;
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

/** La coque du trajet, et celle du navire de campagne qui porte des États ou tient une réserve (`VehicleData.reserve`), hors de la
 *  bataille où l'une se bat. */
export function coquesHorsBataille(s: Jeu & Partial<CatalogueDeLaPartie>): Combatant[] {
  const { vessel } = s;
  const enBataille = s.battle?.combatants.some((c) => estLeNavireDeCampagne(c, vessel));
  const trajet = s.travelPlan?.vehicle;
  const suivi = !!vessel && !enBataille && (!!vessel.conditions?.length || !!entreeDe('vehicles', vessel.vehicleId, catalogueDu(s))?.reserve);
  const campagne = suivi ? navireVise(s)?.coque : undefined;
  return [...new Set([trajet && !(enBataille && estLeNavireDeCampagne(trajet, vessel)) ? trajet : undefined, campagne])].flatMap((c) => c ?? []);
}

/** Les héros du groupe et de la réserve soumise à l'entretien, chacun sur sa copie en jeu, puis les véhicules de la bataille et
 *  les coques qui n'y sont pas (`coquesHorsBataille`). DPG 30 l.117 */
const porteursDeLHorloge = (get: Get): Combatant[] => [
  ...[...get().party, ...reserveSoumiseALEntretien(get()).map((m) => m.heros)].map((h) => porteurParId(get(), h.id) ?? h),
  ...(get().battle?.combatants.filter(isVehicle) ?? []), ...coquesHorsBataille(get()),
];

/** Le porteur `id` d'une échéance : `porteurParId`, sinon la coque hors bataille, que `coque` nomme. */
export function porteurDeLEcheance(get: Get, id: string): { h?: Combatant; coque?: Combatant } {
  const h = porteurParId(get(), id);
  const coque = h ? undefined : coquesHorsBataille(get()).find((c) => c.id === id);
  return { h: h ?? coque, coque };
}

/** Pose à l'heure courante le repère de chaque source en minutes jamais vue : un effet actif le porte
 *  (`ActiveEffect.cadenceDepuis`), une source du corps le tient dans `Combatant.cadences`, d'où sort celle qui a disparu. */
export function releverLesCadences(get: Get): void {
  const { gameTime } = get();
  for (const h of porteursDeLHorloge(get)) {
    const cadences: Record<string, number> = {};
    for (const [cle, { actif, effects }] of sourcesACadence(get, h)) {
      if (!effects.some(({ tousLes }) => estPeriodeDHorloge(tousLes) && 'minutes' in tousLes)) continue;
      if (actif) actif.cadenceDepuis ??= gameTime;
      else cadences[cle] = h.cadences?.[cle] ?? gameTime;
    }
    if (Object.keys(cadences).length) h.cadences = cadences;
    else delete h.cadences;
  }
}

/** Les échéances que `h` franchit en `minutes` depuis l'heure courante, dans l'ordre de ses sources. Une source du corps sans
 *  repère compte depuis l'origine du calendrier : celle d'une coque au mouillage, rebâtie à chaque lecture (`navireVise`). */
function echeancesDuPorteur(get: Get, h: Combatant, minutes: number): EcheanceDHorloge[] {
  const { gameTime, catalogue } = get();
  return [...sourcesACadence(get, h)].flatMap(([cle, { actif, effects }]) => effects.flatMap(({ trigger, tousLes }, rang) =>
    (trigger === 'onHorloge' && estPeriodeDHorloge(tousLes)
      ? echeancesFranchies(gameTime, gameTime + minutes, tousLes, actif ? actif.cadenceDepuis : h.cadences?.[cle] ?? 0, catalogue).map((minute) => ({ minute, porteur: h.id, cle, rang }))
      : [])));
}

/** Les échéances que franchit un pas de `minutes` depuis l'heure courante, par date, puis dans l'ordre des porteurs et de
 *  leurs sources. Se lit avant que l'horloge avance. */
export function echeancesDuPas(get: Get, minutes: number): EcheanceDHorloge[] {
  releverLesCadences(get);
  return porteursDeLHorloge(get).filter((h) => !h.dead && !attendSonDestin(get(), h)).flatMap((h) => echeancesDuPorteur(get, h, minutes)).sort((a, b) => a.minute - b.minute);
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
  if (s.battle) return minutes;
  releverLesCadences(get);
  const cat = catalogueDu(s);
  let pas = minutes;
  for (const coque of coquesHorsBataille(s)) {
    const jauge = coque.dead ? undefined : reserveSousHorloge(coque, s);
    if (!jauge) continue;
    if (horsSurete(coque, jauge, cat)) return Math.min(pas, TIME_COST.combatRound);
    const essai = structuredClone(coque);
    const sources = sourcesACadence(get, essai);
    for (const { minute, cle, rang } of echeancesDuPorteur(get, essai, pas).sort((a, b) => a.minute - b.minute)) {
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
 *  corruptrices se retiennent dans `retenues`, au pire degré de chaque cible (`EXPOSURE_LADDER`). ADE II 04 l.166, l.183 */
export function jouerLEcheance(get: Get, set: SetFn, h: Combatant, { minute, cle, rang }: EcheanceDHorloge, retenues: ExpositionRetenue[]): EntreeDuJournal[] {
  const source = sourcesACadence(get, h).get(cle);
  if (!source) return [];
  const { stacks, affliction } = source;
  const onCorruptionExposure: ExpositionALaCorruption = (cible, source, nature, difficulty) => {
    const i = retenues.findIndex((r) => r.cible === cible.id);
    if (i < 0) retenues.push({ cible: cible.id, source, nature, difficulty });
    else if (EXPOSURE_LADDER.indexOf(source.niveau) > EXPOSURE_LADDER.indexOf(retenues[i].source.niveau)) retenues[i] = { cible: cible.id, source, nature, difficulty };
    return [];
  };
  const effet = source.effects[rang], { vessel, catalogue } = get();
  const lignes = applyTriggeredEffects(get, h, [effet], 'onHorloge', { set, now: minute, stacks, affliction, onCorruptionExposure });
  if (effet.on !== 'aBord' || !estLeNavireDeCampagne(h, vessel)) return lignes;
  const ops = flattenFlow(effet.flow, combatConditionCtx(h, { caster: h, catalogue }), catalogue).flatMap((e) => (isEffectOp(e) ? e.ops : []));
  return ops.length ? [...lignes, ...eprouverLesSansFiche(get, set, ops, effet.source)] : lignes; // DPG 30 l.117
}

/** Un Test d'Exposition par cible des Influences `retenues`. ADE II 04 l.166, l.183 */
export function jouerLesExpositions(get: Get, set: SetFn, retenues: readonly ExpositionRetenue[]): EntreeDuJournal[] {
  const { onCorruptionExposure } = crochetsDeCorruption(get, set);
  return retenues.flatMap(({ cible, source, nature, difficulty }) => {
    const c = porteurParId(get(), cible);
    return c ? onCorruptionExposure(c, source, nature, difficulty) : [];
  });
}

/**
 * Déclenche `onWake` sur chaque héros VIVANT de `porteurs`, dans leur ordre (ordre FIGÉ →
 * déroulé RNG déterministe). EARLY-OUT par porteur quand aucune de ses sources ne porte ce
 * déclencheur (coût nul pour la quasi-totalité des héros — patron `jouerLIssueDuTest`).
 * Un Test ouvre sa fenêtre (`resolveFlowTest`). Renvoie les lignes produites, que l'appelant range dans le bilan du jour. TOS 28 l.125
 */
export function fireWakeTriggers(get: Get, set: SetFn, porteurs: readonly Combatant[]): { entree: EntreeDuJournal; actorId: string }[] {
  const lines: { entree: EntreeDuJournal; actorId: string }[] = [];
  const resolveTrapping = objetDuNarratif(get().campaignNarratif);
  for (const h of porteurs) {
    if (h.dead || attendSonDestin(get(), h)) continue;
    if (!effectSourcesOf(h, resolveTrapping).some((s) => s.effects.some((e) => e.trigger === 'onWake'))) continue;
    lines.push(...fireTriggers(get, h, 'onWake', { set }).map((entree) => ({ entree, actorId: h.id })));
  }
  return lines;
}
