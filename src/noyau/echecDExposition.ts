/**
 * L'échec d'un Test d'Exposition, toutes routes (nuit, mer, Étape, délestage) : l'escalade, puis la suite que porte la
 * température du Test. LDB 18 l.328-332 ; EDOC 052 l.43, l.45, l.75
 */
import type { Get, Set } from './flowTypes';
import type { Combatant } from '../engine/types';
import type { Applique } from '../engine/faits';
import type { IssueDeTest } from '../engine/issueDeTest';
import type { Id } from '../data/schemas/grammaire/ref';
import { applyExposureFailure, exposureFailureRank, type ExposureKind } from '../engine/exposure';
import { deDExposition } from '../engine/passifsDePrivation';
import { degreDuCiel } from '../engine/ciel';
import { ouvertParSaRegle } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { journaliser } from './combatLog';
import { attendSonDestin } from './combat/hitModifiers';
import { jouerFlowEntier } from './effets/marche';
import { runFlow } from './effets/effets';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import { dieStep } from './etapesSansTest';
import { idDansLaSequence } from './rollSeam';
import type { BuiltCascadeStep } from './stepBrand';
import type { CascadeStep } from './pendings/cascade';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';

/**
 * L'échec d'Exposition de volet `kind` de `hero`, au Test d'issue `issue` imposé par la `temperature` : l'escalade et sa suite
 * (`jouerLEchec`), ou, quand cette défaillance demande un dé (`deDExposition`), l'étape qui l'ouvre à la porte et la joue
 * au résultat. LDB 18 l.328-332 ; EDOC 052 l.45, l.75
 */
export function appliquerLEchecDExposition(
  get: Get, set: Set, hero: Combatant, kind: ExposureKind, temperature: Id<'temperature'> | undefined, issue: IssueDeTest | undefined, minutesDejaEcoulees = 0,
): SortieDEchec {
  const de = deDExposition(exposureFailureRank(hero, kind, get().catalogue));
  if (!de) return jouerLEchec(get, set, hero, kind, temperature, issue, null, minutesDejaEcoulees);
  const etape = dieStep({
    id: idDansLaSequence(get, `expositionDe-${kind}-${hero.id}`), kind: 'expositionDe', label: t(kind === 'froid' ? 'exp.labelFroid' : 'exp.labelChaleur'),
    icon: 'journal/chute', spec: de, actorId: hero.id,
    meta: { volet: kind, minutesEcoulees: minutesDejaEcoulees, issue, ...(temperature === undefined ? {} : { temperature }) },
  });
  return { applique: [], insert: etape ? [etape] : [] };
}

/** Ce que rend un échec d'Exposition à l'applier qui le joue. */
interface SortieDEchec { applique: Applique; dejaDites?: true; insert?: BuiltCascadeStep[] }

/** L'escalade (`applyExposureFailure`) avec le dé `jet` qu'elle demande, puis la suite de la `temperature` qui imposait le
 *  Test (`consequence`), jouée sous `hero` et sous l'`issue` du Test quand sa porte (`gatedByRule`) est ouverte. Le journal dit l'échec avant ce que
 *  la suite en fait (`dejaDites`, `cascade.ts`) ; l'applier rend ce qu'elle renvoie. LDB 18 l.328-332 ; EDOC 052 l.45, l.75 */
function jouerLEchec(
  get: Get, set: Set, hero: Combatant, kind: ExposureKind, temperature: Id<'temperature'> | undefined, issue: IssueDeTest | undefined, jet: number | null, minutesDejaEcoulees: number,
): SortieDEchec {
  if (attendSonDestin(get(), hero)) return { applique: [] };
  const { catalogue, gameTime } = get();
  const { onPerteHorsCoup, martyrDe } = crochetsDeBlessure(get, set);
  const applique = applyExposureFailure(hero, exposureFailureRank(hero, kind, catalogue), jet, kind, gameTime, catalogue, onPerteHorsCoup, minutesDejaEcoulees, martyrDe(hero)).log;
  const def = temperature === undefined ? undefined : degreDuCiel('temperature', temperature, catalogue);
  if (!def?.consequence || !ouvertParSaRegle(def, catalogue)) return { applique };
  journaliser(get, set, applique, 'information', { actorId: hero.id });
  jouerFlowEntier(runFlow(get, set, def.consequence, dataLabel(def.label), { heroId: hero.id }, issue));
  return applique.length ? { applique, dejaDites: true } : { applique };
}

/** L'applier de l'étape `expositionDe` : l'échec d'Exposition au résultat de son dé. LDB 18 l.328, l.332 */
export function appliquerLeDeDExposition(get: Get, set: Set, step: CascadeStep, hero: Combatant): SortieDEchec {
  const volet = garanti(step.meta?.volet, step.id, 'volet de l’échec d’Exposition');
  return jouerLEchec(get, set, hero, volet, step.meta?.temperature, step.meta?.issue, garanti(step.de?.result, step.id, 'dé de l’Exposition').total, step.meta?.minutesEcoulees ?? 0);
}
