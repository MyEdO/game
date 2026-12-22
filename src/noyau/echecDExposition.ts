/**
 * L'échec d'un Test d'Exposition, toutes routes (nuit, mer, Étape, délestage) : l'escalade, puis la suite que porte la
 * température du Test. LDB 18 l.330-334 ; EDOC 08 l.90, l.92, l.122
 */
import type { Get, Set } from './flowTypes';
import type { Combatant } from '../engine/types';
import type { Applique } from '../engine/faits';
import type { IssueDeTest } from '../engine/issueDeTest';
import type { Id } from '../data/schemas/grammaire/ref';
import { applyExposureFailure, exposureFailureRank, type ExposureKind } from '../engine/exposure';
import { temperatureDef } from '../engine/travelStages';
import { ouvertParSaRegle } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { battleRng } from './battleRng';
import { journaliser } from './combatLog';
import { jouerFlowEntier, runFlow } from './combatEffects';

/**
 * L'échec d'Exposition de volet `kind` de `hero`, au Test d'issue `issue` : l'escalade (`applyExposureFailure`), puis la suite de la
 * `temperature` qui imposait le Test (`consequence`), jouée sous lui et sous cette issue quand sa porte (`gatedByRule`) est ouverte. Le
 * journal dit l'échec, précédé de sa `cause`, avant ce que la suite en fait (`dejaDites`, `cascade.ts`) ; l'applier rend
 * ce qu'elle renvoie. LDB 18 l.330-334 ; EDOC 08 l.92, l.122
 */
export function appliquerLEchecDExposition(
  get: Get, set: Set, hero: Combatant, kind: ExposureKind, temperature: Id<'temperature'> | undefined, issue: IssueDeTest | undefined, cause: Applique = [], minutesDejaEcoulees = 0,
): { applique: Applique; dejaDites?: true } {
  const { catalogue, gameTime } = get();
  const applique = [...cause, ...applyExposureFailure(hero, exposureFailureRank(hero, kind), battleRng(), kind, gameTime, catalogue, minutesDejaEcoulees).log];
  const def = temperature === undefined ? undefined : temperatureDef(temperature, catalogue);
  if (!def?.consequence || !ouvertParSaRegle(def, catalogue)) return { applique };
  journaliser(get, set, applique, 'information', { actorId: hero.id });
  jouerFlowEntier(runFlow(get, set, def.consequence, dataLabel(def.label), { heroId: hero.id }, issue));
  return applique.length ? { applique, dejaDites: true } : { applique };
}
