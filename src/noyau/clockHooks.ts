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
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { acteursEnJeu, porteurParId } from './monde/combatants';
import { attendSonDestin } from './combat/hitModifiers';
import { reserveSoumiseALEntretien } from './compagnies';
import { flowPorteUneOp, type TriggeredEffect } from '../engine/flowCore';
import { echeancesFranchies, estPeriodeDHorloge } from '../engine/clock';
import type { NatureDInfluence } from '../data/schemas/grammaire/valeurs';
import { EXPOSURE_LADDER } from '../engine/corruption';
import type { OpsCtx, SourceDExposition } from '../engine/ops';
import { crochetsDeCorruption } from './corruptionFlow';
import type { Get, Set as SetFn } from './flowTypes';
import type { EntreeDuJournal } from '../engine/journal';
import type { ActiveEffect, Combatant, Difficulty } from '../engine/types';
import { tempsSuspendu } from '../engine/suspension';

type ExpositionALaCorruption = NonNullable<OpsCtx['onCorruptionExposure']>;

/** Une Influence corruptrice retenue jusqu'à la dernière échéance d'une même minute : sa cible, puis ce qu'en lit son Test. */
export interface ExpositionRetenue { cible: string; source: SourceDExposition; nature?: NatureDInfluence; difficulty?: Difficulty }

/** Une échéance d'effet `onHorloge` : l'effet de rang `rang` de la source `cle` du héros `porteur`, due à `minute`. */
export interface EcheanceDHorloge { minute: number; porteur: string; cle: string; rang: number }

/** Les sources d'effets `onHorloge` de `h`, par clé propre à chaque instance : un effet actif se reconnaît à son id, à sa
 *  provenance, à son échéance et à son repère, deux instances d'une même clé à leur ordre. */
function sourcesACadence({ campaignNarratif, catalogue }: Pick<ReturnType<Get>, 'campaignNarratif' | 'catalogue'>, h: Combatant): Map<string, TriggerSource> {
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

/** L'effet actif `e` se joue-t-il à l'horloge ? */
const aCadence = (e: ActiveEffect): boolean => !!e.effects?.some(({ trigger }) => trigger === 'onHorloge');

/** Les porteurs que l'horloge parcourt, chacun une fois, sur sa copie en jeu, avec ses sources à cadence : les héros du groupe
 *  et de la réserve soumise à l'entretien ; puis tout autre combattant, détenu ou PNJ hébergé, pour ses seuls effets actifs. */
function porteursDeLHorloge(get: Get): { h: Combatant; sources: Map<string, TriggerSource> }[] {
  const s = get();
  const suivis = [...s.party, ...reserveSoumiseALEntretien(s).map((m) => m.heros)];
  const vus = new Set(suivis.map((h) => h.id));
  const autres = [...acteursEnJeu(s), ...s.detenus.map((d) => d.heros), ...s.pnjsHeberges.map((p) => p.fiche)]
    .filter((c) => c.activeEffects?.some(aCadence) && !vus.has(c.id) && !!vus.add(c.id));
  return [
    ...suivis.map((h) => porteurParId(s, h.id) ?? h).map((h) => ({ h, sources: sourcesACadence(s, h) })),
    ...autres.map((h) => ({ h, sources: new Map([...sourcesACadence(s, h)].filter(([, { actif }]) => actif)) })),
  ];
}

/** Pose à l'heure courante le repère de chaque source en minutes jamais vue : un effet actif le porte
 *  (`ActiveEffect.cadenceDepuis`), une source du corps le tient dans `Combatant.cadences`, d'où sort celle qui a disparu. */
export function releverLesCadences(get: Get): void {
  const { gameTime } = get();
  for (const { h, sources } of porteursDeLHorloge(get)) {
    if (tempsSuspendu(h)) continue; // ADE3 47 l.57
    const cadences: Record<string, number> = {};
    for (const [cle, { actif, effects }] of sources) {
      if (!effects.some(({ tousLes }) => estPeriodeDHorloge(tousLes) && 'minutes' in tousLes)) continue;
      if (actif) actif.cadenceDepuis ??= gameTime;
      else cadences[cle] = h.cadences?.[cle] ?? gameTime;
    }
    if (Object.keys(cadences).length) h.cadences = cadences;
    else delete h.cadences;
  }
}

/** L'effet `e` d'un objet expose-t-il son porteur à une Influence corruptrice, à une période en minutes ? Il en rend les minutes. PUR. */
const minutesDExposition = ({ trigger, tousLes, source, flow }: TriggeredEffect): number | undefined =>
  (trigger === 'onHorloge' && source?.kind === 'objet' && estPeriodeDHorloge(tousLes) && 'minutes' in tousLes && flowPorteUneOp(flow, (o) => o.op === 'corruptionExposure') ? tousLes.minutes : undefined);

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

/** Les échéances que franchit un pas de `minutes` depuis l'heure courante, par date, puis dans l'ordre des porteurs et de
 *  leurs sources. Se lit avant que l'horloge avance. */
export function echeancesDuPas(get: Get, minutes: number): EcheanceDHorloge[] {
  releverLesCadences(get);
  const { gameTime, catalogue } = get();
  return porteursDeLHorloge(get).filter(({ h }) => !h.dead && !attendSonDestin(get(), h)).flatMap(({ h, sources }) =>
    [...sources].flatMap(([cle, { effects }]) => effects.flatMap((e, rang) =>
      (e.trigger === 'onHorloge' && estPeriodeDHorloge(e.tousLes)
        ? echeancesFranchies(gameTime, gameTime + minutes, e.tousLes, repereDeLaSource(h, sources, cle, e), catalogue).map((minute) => ({ minute, porteur: h.id, cle, rang }))
        : [])))).sort((a, b) => a.minute - b.minute);
}

/** Joue l'échéance sur `h`, sa source relue : disparue, l'échéance tombe. Un Test ou un choix ouvre sa fenêtre. Ses Influences
 *  corruptrices se retiennent dans `retenues`, au pire degré de chaque cible (`EXPOSURE_LADDER`). ADE II 04 l.166, l.183 */
export function jouerLEcheance(get: Get, set: SetFn, h: Combatant, { minute, cle, rang }: EcheanceDHorloge, retenues: ExpositionRetenue[]): EntreeDuJournal[] {
  const source = sourcesACadence(get(), h).get(cle);
  if (!source) return [];
  const { stacks, affliction, actif } = source;
  const onCorruptionExposure: ExpositionALaCorruption = (cible, source, nature, difficulty) => {
    const i = retenues.findIndex((r) => r.cible === cible.id);
    if (i < 0) retenues.push({ cible: cible.id, source, nature, difficulty });
    else if (EXPOSURE_LADDER.indexOf(source.niveau) > EXPOSURE_LADDER.indexOf(retenues[i].source.niveau)) retenues[i] = { cible: cible.id, source, nature, difficulty };
    return [];
  };
  return applyTriggeredEffects(get, h, [source.effects[rang]], 'onHorloge', { set, now: minute, stacks, affliction, actif, onCorruptionExposure });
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
