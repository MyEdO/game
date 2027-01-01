/**
 * L'échec d'un Test de Faim ou de Soif, raté la nuit ou imposé par l'aventure : le dé qu'il demande s'ouvre à la porte, un
 * échec après l'autre. LDB 18 l.336-340 ; CRB 037 l.63-67
 */
import type { Get, Set } from './flowTypes';
import type { Combatant } from '../engine/types';
import type { Applique } from '../engine/faits';
import type { DiceSpec } from '../engine/dice';
import { appliquerLeTestDePrivation, deDeLEndurancePerdue, deDuProchainEchec, perdreLEndurance, type Besoin } from '../engine/provisions';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import { attendSonDestin } from './combat/hitModifiers';
import { dieStep } from './etapesSansTest';
import { idDansLaSequence } from './rollSeam';
import type { BuiltCascadeStep } from './stepBrand';
import type { CascadeStep } from './pendings/cascade';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';

/** Ce que rend un échec de privation : ce qu'il a fait, et l'étape du dé qu'il attend. */
interface SortieDEchec { applique: Applique; insert: BuiltCascadeStep[] }

/** L'étape du dé `spec` de la privation `besoin` de `hero` ; `imposes`, les échecs imposés que joue ce dé et sa suite. */
function etapeDuDe(get: Get, hero: Combatant, besoin: Besoin, imposes: number, spec: DiceSpec, enduranceEnJeu?: true): BuiltCascadeStep[] {
  const etape = dieStep({
    id: idDansLaSequence(get, `privationDe-${besoin}-${hero.id}`), kind: 'privationDe', label: t(besoin === 'faim' ? 'prov.faim' : 'prov.soif'),
    icon: 'drapeau/affame', spec, actorId: hero.id, meta: { besoin, joursImposes: imposes, ...(enduranceEnJeu ? { enduranceEnJeu } : {}) },
  });
  return etape ? [etape] : [];
}

/** L'échec de `hero` à la privation `besoin`, celui d'un Test (`imposes` à 0) ou le premier des `imposes` jours imposés :
 *  joué, ou l'étape du dé qu'il demande. LDB 18 l.336-340 ; CRB 037 l.63-67 */
export function appliquerLEchecDePrivation(get: Get, set: Set, hero: Combatant, besoin: Besoin, imposes = 0): SortieDEchec {
  if (attendSonDestin(get(), hero)) return { applique: [], insert: [] };
  const de = hero.dead ? null : deDuProchainEchec(hero, besoin);
  return de ? { applique: [], insert: etapeDuDe(get, hero, besoin, imposes, de) } : jouerLEchec(get, set, hero, besoin, imposes, null);
}

/** L'échec au dé `de` tombé, puis sa suite. */
function jouerLEchec(get: Get, set: Set, hero: Combatant, besoin: Besoin, imposes: number, de: number | null): SortieDEchec {
  const { onPerteHorsCoup, martyrDe } = crochetsDeBlessure(get, set);
  const { log, perdLEndurance } = appliquerLeTestDePrivation(hero, besoin, imposes ? 'impose' : false, de, get().catalogue, onPerteHorsCoup, martyrDe(hero));
  if (perdLEndurance) return { applique: log, insert: etapeDuDe(get, hero, besoin, imposes, deDeLEndurancePerdue(get().catalogue), true) };
  return joursSuivants(get, set, hero, besoin, imposes, log);
}

/** `applique`, puis les jours imposés après celui-ci. */
function joursSuivants(get: Get, set: Set, hero: Combatant, besoin: Besoin, imposes: number, applique: Applique): SortieDEchec {
  if (imposes < 2 || hero.dead) return { applique, insert: [] };
  const suite = appliquerLEchecDePrivation(get, set, hero, besoin, imposes - 1);
  return { applique: [...applique, ...suite.applique], insert: suite.insert };
}

/** L'applier de l'étape `privationDe` : l'échec, ou l'Endurance perdue de l'affamé à zéro, au résultat de son dé.
 *  LDB 18 l.338, l.340 ; CRB 037 l.65-67 */
export function appliquerLeDeDePrivation(get: Get, set: Set, step: CascadeStep, hero: Combatant): SortieDEchec {
  if (attendSonDestin(get(), hero)) return { applique: [], insert: [] };
  const besoin = garanti(step.meta?.besoin, step.id, 'besoin de la privation');
  const imposes = step.meta?.joursImposes ?? 0;
  const de = garanti(step.de?.result, step.id, 'dé de la privation').total;
  return step.meta?.enduranceEnJeu
    ? joursSuivants(get, set, hero, besoin, imposes, perdreLEndurance(hero, de, get().catalogue))
    : jouerLEchec(get, set, hero, besoin, imposes, de);
}
