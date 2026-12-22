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
import { porteurParId } from './monde/combatants';
import { reserveSoumiseALEntretien } from './compagnies';
import { battleRng } from './battleRng';
import { echeancesFranchies, estPeriodeDHorloge } from '../engine/clock';
import type { RNG } from '../engine/dice';
import type { Get, Set as SetFn } from './flowTypes';
import type { EntreeDuJournal } from '../engine/journal';
import type { Combatant } from '../engine/types';

/** Une échéance d'effet `onHorloge` : l'effet de rang `rang` de la source `cle` du héros `porteur`, due à `minute`. */
export interface EcheanceDHorloge { minute: number; porteur: string; cle: string; rang: number }

/** Les sources d'effets `onHorloge` de `h`, par clé propre à chaque instance : un effet actif se reconnaît à son échéance,
 *  deux instances d'une même clé à leur ordre. */
function sourcesACadence(get: Get, h: Combatant): Map<string, TriggerSource> {
  const { campaignNarratif, catalogue } = get();
  const parCle = new Map<string, TriggerSource>();
  for (const s of effectSourcesOf(h, objetDuNarratif(campaignNarratif, catalogue), undefined, catalogue)) {
    if (!s.effects.some((e) => e.trigger === 'onHorloge')) continue;
    const base = s.actif ? `actif:${s.label}:${s.actif.duration.scale === 'clock' ? s.actif.duration.until : s.actif.duration.scale}` : s.key;
    let cle = base;
    for (let n = 2; parCle.has(cle); n++) cle = `${base}#${n}`;
    parCle.set(cle, s);
  }
  return parCle;
}

/** Les héros du groupe et de la réserve soumise à l'entretien, chacun sur sa copie en jeu. */
const porteursDeLHorloge = (get: Get): Combatant[] =>
  [...get().party, ...reserveSoumiseALEntretien(get()).map((m) => m.heros)].map((h) => porteurParId(get(), h.id) ?? h);

/** Tient `Combatant.cadences` à jour de l'heure courante : la source en minutes jamais vue s'y pose, celle qui a disparu
 *  en sort. */
export function releverLesCadences(get: Get): void {
  const { gameTime } = get();
  for (const h of porteursDeLHorloge(get)) {
    const cadences = [...sourcesACadence(get, h)]
      .filter(([, s]) => s.effects.some(({ tousLes }) => estPeriodeDHorloge(tousLes) && 'minutes' in tousLes))
      .map(([cle]) => [cle, h.cadences?.[cle] ?? gameTime] as const);
    if (cadences.length) h.cadences = Object.fromEntries(cadences);
    else delete h.cadences;
  }
}

/** Les échéances que franchit un pas de `minutes` depuis l'heure courante, par date, puis dans l'ordre des porteurs et de
 *  leurs sources. Se lit avant que l'horloge avance. */
export function echeancesDuPas(get: Get, minutes: number): EcheanceDHorloge[] {
  releverLesCadences(get);
  const { gameTime, catalogue } = get();
  return porteursDeLHorloge(get).filter((h) => !h.dead).flatMap((h) =>
    [...sourcesACadence(get, h)].flatMap(([cle, { effects }]) => effects.flatMap(({ trigger, tousLes }, rang) =>
      (trigger === 'onHorloge' && estPeriodeDHorloge(tousLes)
        ? echeancesFranchies(gameTime, gameTime + minutes, tousLes, h.cadences?.[cle], catalogue).map((minute) => ({ minute, porteur: h.id, cle, rang }))
        : [])))).sort((a, b) => a.minute - b.minute);
}

/** Joue l'échéance sur `h`, sa source relue : disparue, l'échéance tombe. Un Test ou un choix ouvre sa fenêtre. */
export function jouerLEcheance(get: Get, set: SetFn, h: Combatant, { cle, rang }: EcheanceDHorloge): EntreeDuJournal[] {
  const source = sourcesACadence(get, h).get(cle);
  if (!source) return [];
  const { stacks, affliction } = source;
  return applyTriggeredEffects(get, h, [source.effects[rang]], 'onHorloge', { set, rng: battleRng(), stacks, affliction });
}

/**
 * Déclenche `onWake` sur chaque héros VIVANT de `porteurs`, dans leur ordre (ordre FIGÉ →
 * déroulé RNG déterministe). EARLY-OUT par porteur quand aucune de ses sources ne porte ce
 * déclencheur (coût nul pour la quasi-totalité des héros — patron `fireOwnTestFailed`).
 * Renvoie les lignes produites, que l'appelant range dans le bilan du jour.
 */
export function fireClockTriggers(get: Get, trigger: 'onWake', ctx: { rng: RNG }, porteurs: readonly Combatant[]): { entree: EntreeDuJournal; actorId: string }[] {
  const lines: { entree: EntreeDuJournal; actorId: string }[] = [];
  const resolveTrapping = objetDuNarratif(get().campaignNarratif);
  for (const h of porteurs) {
    if (h.dead) continue;
    if (!effectSourcesOf(h, resolveTrapping).some((s) => s.effects.some((e) => e.trigger === trigger))) continue;
    lines.push(...fireTriggers(get, h, trigger, ctx).map((entree) => ({ entree, actorId: h.id })));
  }
  return lines;
}
