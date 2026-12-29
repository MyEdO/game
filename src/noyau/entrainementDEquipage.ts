/**
 * L'ENTRAÎNEMENT D'ÉQUIPAGE : un héros enseigne aux inscrits du bord une Compétence d'un rôle d'équipage ; ce qu'ils
 * apprennent vit sur le navire (`CampaignVessel.formation`) et chacun le porte dès qu'il naît (`membreDuBord`).
 * MDG 15 l.294-300
 */
import { activityById, type ActivityDef } from '../engine/activities';
import type { Applique } from '../engine/faits';
import { entreeDeGeste, entreeDeRefus, type SourceDuFait } from '../engine/journal';
import { fromBrass, priceToMoney, toBrass, type Money } from '../engine/money';
import { nomDe } from '../engine/nom';
import type { Combatant, SkillInstance } from '../engine/types';
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { refLabel, skillInstanceLabel } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import { memeSpecialisation, refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import { refKey } from '../engine/careerSlots';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import type { CampaignVessel } from './etat';
import type { Get, Set } from './flowTypes';
import { payerLesGages } from './bourseFlow';
import { pushStep } from './cascade';
import type { CascadeStep } from './pendings/cascade';
import type { FormationDEquipage } from './pendings/etape';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { choiceStep, composeRollLabel, idDansLaSequence, monoStep, openSequence } from './rollSeam';
import { nombreDInscrits } from './shipCrew';

/** Les Augmentations que l'équipage de `vessel` a déjà apprises dans la Compétence `ref`. MDG 15 l.300 */
const augmentationsApprises = (vessel: Pick<CampaignVessel, 'formation'>, ref: RefDesignee): number =>
  vessel.formation?.find((f) => f.id === ref.id && memeSpecialisation(f.spec, ref.spec))?.advances ?? 0;

/** Les Compétences des rôles d'équipage où `hero` a plus d'Augmentations que l'équipage de `vessel` n'en a apprises. MDG 15 l.296 */
export function competencesAEnseigner(vessel: Pick<CampaignVessel, 'formation'>, hero: Combatant, cat: Catalogue): SkillInstance[] {
  const duBord = collectionDuCatalogue('crewRoles', cat).flatMap((r) => r.skills);
  return hero.skills.filter((k) => k.advances > augmentationsApprises(vessel, k) && duBord.some((s) => refCouvre(s, k)));
}

/** Ce que coûte l'Activité `def` pour tous les inscrits de `vessel`. MDG 15 l.296 */
export const coutDeLaFormation = (vessel: CampaignVessel, def: ActivityDef): Money =>
  fromBrass(toBrass(priceToMoney(garanti(def.prixParMarin, def.id, 'prix par marin'))) * nombreDInscrits(vessel));

/** Le héros `hero` ouvre l'Entraînement `def` : la Compétence à enseigner, puis ses deux Tests. Rend `true` quand rien ne s'est ouvert. */
export function ouvrirLaFormation(get: Get, set: Set, hero: Combatant, def: ActivityDef): boolean {
  const { catalogue } = get();
  const vessel = garanti(get().vessel, def.id, 'navire de l’Entraînement');
  const choix = choiceStep({
    id: idDansLaSequence(get, 'merFormationChoix', 'seaActivities'), kind: 'merFormationChoix', label: dataLabel(def.label), icon: def.icon, actorId: hero.id,
    options: competencesAEnseigner(vessel, hero, catalogue).map((k) => ({
      key: refKey(k.id, k.spec), label: skillInstanceLabel(k, catalogue), detail: t('sact.formationReste', { n: k.advances - augmentationsApprises(vessel, k) }),
    })),
    meta: { activityId: def.id },
  });
  return !choix || !!openSequence(get, set, { title: dataLabel(def.label), icon: def.icon, purpose: 'seaActivities', steps: [choix] });
}

/** L'étape d'un des deux Tests de la formation : le Commandement, puis la Compétence enseignée. MDG 15 l.296 */
function testDeLaFormation(get: Get, hero: Combatant, def: ActivityDef, kind: 'merFormationCommandement' | 'merFormationCompetence', formation: FormationDEquipage) {
  const { catalogue } = get();
  const [commandement] = garanti(def.tests, def.id, 'Test de l’Entraînement');
  const { competence } = formation;
  const { test, difficulty } = kind === 'merFormationCommandement'
    ? { test: { skill: garanti(commandement.skill, def.id, 'Compétence de l’instructeur') }, difficulty: garanti(commandement.difficulty, def.id, 'Difficulté de l’instructeur') }
    : { test: { skill: competence }, difficulty: garanti(def.difficulty, def.id, 'Difficulté de la Compétence enseignée') };
  return garanti(monoStep({
    id: idDansLaSequence(get, kind, 'seaActivities'), kind, actor: hero, icon: def.icon, difficulty,
    label: composeRollLabel(hero, dataLabel(def.label), test, catalogue), ligne: { test },
    stake: stakeRef('activite', def.id, undefined, catalogue),
    meta: { activityId: def.id, formation },
  }, catalogue), kind, 'Test de la formation');
}

/** L'équipage gagne en `competence` les `dr` de l'instructeur `hero`, bornés à ce qui le sépare de lui, contre le prix de l'Activité `def`. MDG 15 l.296-300 */
function former(get: Get, set: Set, hero: Combatant, def: ActivityDef, { competence, dr = 0 }: FormationDEquipage): Applique {
  const { catalogue } = get();
  const vessel = garanti(get().vessel, def.id, 'navire de l’Entraînement');
  const enseignee = competencesAEnseigner(vessel, hero, catalogue).find((k) => refKey(k.id, k.spec) === refKey(competence.id, competence.spec));
  const apprises = augmentationsApprises(vessel, competence);
  const gain = Math.min(dr, (enseignee?.advances ?? 0) - apprises);
  if (gain <= 0) return [];
  const source: SourceDuFait = { entite: { kind: 'activite', id: def.id } };
  const refus = payerLesGages(get, set, coutDeLaFormation(vessel, def), source);
  if (refus) return [entreeDeRefus(refus)];
  const autres = (vessel.formation ?? []).filter((f) => refKey(f.id, f.spec) !== refKey(competence.id, competence.spec));
  set({ vessel: { ...garanti(get().vessel, def.id, 'navire de l’Entraînement'), formation: [...autres, { ...competence, advances: apprises + gain }] } });
  return [entreeDeGeste({ id: hero.id, nom: nomDe(hero) }, { verbe: 'formerLEquipage', competence: refLabel('skills', competence, undefined, catalogue), n: gain })];
}

/** L'étape `step` de la formation tranchée par `hero` : le Test suivant, ou l'équipage formé. MDG 15 l.296 */
function suivre(get: Get, set: Set, step: CascadeStep, hero: Combatant | undefined) {
  if (!hero || hero.dead || hero.outOfRencontre) return;
  const { catalogue } = get();
  const id = String(step.meta?.activityId);
  const def = garanti(activityById(id, catalogue), id, 'Activité de formation');
  if (step.kind === 'merFormationChoix') {
    const choisie = competencesAEnseigner(garanti(get().vessel, id, 'navire de l’Entraînement'), hero, catalogue).find((k) => refKey(k.id, k.spec) === step.chosen);
    if (choisie) pushStep(set, () => testDeLaFormation(get, hero, def, 'merFormationCommandement', { competence: { id: choisie.id, spec: choisie.spec } }), 'seaActivities');
    return;
  }
  const formation = garanti(step.meta?.formation, step.id, 'Compétence enseignée');
  if (!step.result?.success) return;
  if (step.kind === 'merFormationCompetence') return { applique: former(get, set, hero, def, formation) };
  const dr = step.result.sl;
  if (dr > 0) pushStep(set, () => testDeLaFormation(get, hero, def, 'merFormationCompetence', { ...formation, dr }), 'seaActivities');
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['merFormationChoix', 'merFormationCommandement', 'merFormationCompetence'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: { merFormationChoix: suivre, merFormationCommandement: suivre, merFormationCompetence: suivre } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
