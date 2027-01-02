/**
 * L'ENTRAÎNEMENT D'ÉQUIPAGE : un héros enseigne aux inscrits du bord une Compétence d'un rôle d'équipage ; ce qu'ils
 * apprennent vit sur le navire (`CampaignVessel.formation`) et chacun le porte dès qu'il naît (`membreDuBord`).
 * MDG 80 l.31-37
 */
import { activityById } from '../engine/activities';
import { type ActivityDef } from '../engine/equipageDEtape';
import { testDeclare, travailDeMer } from '../engine/resolutionDActivite';
import type { Applique } from '../engine/faits';
import { catalogueDu } from '../engine/catalogueDu';
import { entreeDeGeste, entreeDeRefus, type SourceDuFait } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { formatMoney, fromBrass, priceToMoney, toBrass, type Money } from '../engine/money';
import { nomDe } from '../engine/nom';
import type { Combatant, SkillInstance } from '../engine/types';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { refLabel, skillInstanceLabel } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import { refCouvre } from '../data/schemas/grammaire/ref';
import { refKey } from '../engine/careerSlots';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { EtatDesRangs } from './lieutenants';
import type { Get, Set } from './flowTypes';
import { payerLesGages, refusDuMontant } from './bourseFlow';
import { pushStep } from './cascade';
import { inscritAuRole, type CascadeStep } from './pendings/cascade';
import type { FormationDEquipage } from './registresDuBord';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { choiceStep, idDansLaSequence, monoStep, openSequence, sourceDeLaGraine } from './rollSeam';
import { composeRollLabel } from './libellesDeJet';
import { augmentationsEn, inscritsParRole, membreDuBord } from './registresDuBord';
import { noteSeaLine } from './voyageEnMer/journal';
import { entrepris } from './gardesDuTest';

/** Une Compétence que l'instructeur peut enseigner : ses propres Augmentations, le plus grand écart qui en sépare un inscrit, et
 *  les inscrits qui en ont moins que lui. */
interface Lecon {
  competence: SkillInstance;
  ecart: number;
  eleves: number;
}

/** Les Compétences des rôles d'équipage où `hero` a plus d'Augmentations qu'un inscrit au moins. MDG 80 l.33-37 */
function leconsDe(s: Pick<Jeu, 'vessel'> & Partial<CatalogueDeLaPartie>, hero: Combatant): Lecon[] {
  const cat = catalogueDu(s);
  const duBord = collectionDuCatalogue('crewRoles', cat).flatMap((r) => r.skills);
  const inscrits = s.vessel ? [...inscritsParRole(s.vessel)].map(([role, nombre]) =>
    ({ nombre, membre: membreDuBord(s, { role, registre: 'crew' }, inscritAuRole(role), sourceDeLaGraine) })) : [];
  return hero.skills.filter((k) => duBord.some((r) => refCouvre(r, k))).flatMap((competence) => {
    const eleves = inscrits.map(({ nombre, membre }) => ({ nombre, ecart: competence.advances - augmentationsEn(membre, competence) })).filter((e) => e.ecart > 0);
    return eleves.length ? [{ competence, ecart: Math.max(...eleves.map((e) => e.ecart)), eleves: eleves.reduce((n, e) => n + e.nombre, 0) }] : [];
  });
}

/** Celle de `hero` à la clé `cle` (`refKey`), s'il a encore à l'enseigner. */
const leconDe = (get: Get, hero: Combatant, cle: string | undefined): Lecon | undefined =>
  leconsDe(get(), hero).find(({ competence: k }) => refKey(k.id, k.spec) === cle);

/** Ce que l'Entraînement `def` demande à qui enseigne. MDG 80 l.31-37 */
function travailDeFormation(def: ActivityDef) {
  const travail = travailDeMer(def);
  return garanti(travail?.type === 'entrainerLEquipage' ? travail : undefined, def.id, 'Entraînement d’équipage');
}

/** Ce que coûte la leçon à `eleves` inscrits par l'Activité `def`. MDG 80 l.33 */
const coutDeLaLecon = (def: ActivityDef, { eleves }: Lecon): Money =>
  fromBrass(toBrass(priceToMoney(travailDeFormation(def).prixParMarin)) * eleves);

type EtatDeLaFormation = Pick<Jeu, 'vessel'> & EtatDesRangs & Partial<CatalogueDeLaPartie>;

/** Pourquoi `hero` ne peut rien enseigner par l'Activité `def` : aucune leçon à donner, ou la moins chère hors des bourses. MDG 80 l.33 */
export function refusDeLaFormation(s: EtatDeLaFormation, hero: Combatant, def: ActivityDef): RaisonDuRefus | undefined {
  const lecons = leconsDe(s, hero);
  if (!lecons.length) return { motif: 'rienAEnseigner', qui: nomDe(hero) };
  const refus = lecons.map((l) => refusDuMontant(s, coutDeLaLecon(def, l)));
  return refus.includes(null) ? undefined : refus[lecons.indexOf(lecons.reduce((a, b) => (b.eleves < a.eleves ? b : a)))] ?? undefined;
}

/** Le héros `hero` ouvre l'Entraînement `def` : la Compétence à enseigner, puis ses deux Tests. Rend `true` quand rien ne s'est ouvert,
 *  son refus au journal du bord. */
export function ouvrirLaFormation(get: Get, set: Set, hero: Combatant, def: ActivityDef): boolean {
  const s = get();
  const refus = refusDeLaFormation(s, hero, def);
  if (refus) {
    noteSeaLine(get, set, [entreeDeRefus(refus)]);
    return true;
  }
  const choix = choiceStep({
    id: idDansLaSequence(get, 'merFormationChoix', 'seaActivities'), kind: 'merFormationChoix', label: dataLabel(def.label), icon: def.icon, actorId: hero.id,
    options: leconsDe(s, hero).filter((l) => !refusDuMontant(s, coutDeLaLecon(def, l))).map((l) => ({
      key: refKey(l.competence.id, l.competence.spec), label: skillInstanceLabel(l.competence, s.catalogue),
      detail: t('sact.formationReste', { n: l.ecart, prix: formatMoney(coutDeLaLecon(def, l)) }), commune: { depense: 'gages', montant: coutDeLaLecon(def, l) },
    })),
    meta: { activityId: def.id },
  });
  return !choix || !!openSequence(get, set, { title: dataLabel(def.label), icon: def.icon, purpose: 'seaActivities', steps: [choix] });
}

/** L'étape d'un des deux Tests de la formation : le Commandement, puis la Compétence enseignée. MDG 80 l.33 */
function testDeLaFormation(get: Get, hero: Combatant, def: ActivityDef, kind: 'merFormationCommandement' | 'merFormationCompetence', formation: FormationDEquipage) {
  const { catalogue } = get();
  const commandement = garanti(testDeclare(def), def.id, 'Test de l’Entraînement');
  const { competence } = formation;
  const { test, difficulty } = kind === 'merFormationCommandement'
    ? { test: { skill: garanti(commandement.skill, def.id, 'Compétence de l’instructeur') }, difficulty: commandement.difficulty }
    : { test: { skill: competence }, difficulty: travailDeFormation(def).difficulty };
  return garanti(monoStep({
    id: idDansLaSequence(get, kind, 'seaActivities'), kind, actor: hero, icon: def.icon, difficulty,
    label: composeRollLabel(hero, dataLabel(def.label), test, catalogue), ligne: { test },
    stake: stakeRef('activite', def.id, undefined, catalogue),
    meta: { activityId: def.id, formation },
  }, catalogue), kind, 'Test de la formation');
}

/** L'équipage gagne en `competence` les `dr` de l'instructeur `hero`, chacun borné à ce qui le sépare de lui (`membreDuBord`), contre
 *  le prix de l'Activité `def`. MDG 80 l.33-37 */
function former(get: Get, set: Set, hero: Combatant, def: ActivityDef, { competence, dr = 0 }: FormationDEquipage): Applique {
  const lecon = leconDe(get, hero, refKey(competence.id, competence.spec));
  if (!lecon) return [];
  const source: SourceDuFait = { entite: { kind: 'activite', id: def.id } };
  const refus = payerLesGages(get, set, coutDeLaLecon(def, lecon), source);
  if (refus) return [entreeDeRefus(refus)];
  const vessel = garanti(get().vessel, def.id, 'navire de l’Entraînement');
  set({ vessel: { ...vessel, formation: [...(vessel.formation ?? []), { ...competence, advances: dr, plafond: lecon.competence.advances }] } });
  return [entreeDeGeste({ id: hero.id, nom: nomDe(hero) }, { verbe: 'formerLEquipage', competence: refLabel('skills', competence, undefined, get().catalogue), n: Math.min(dr, lecon.ecart) })];
}

/** L'étape `step` de la formation tranchée par `hero` : le Test suivant, ou l'équipage formé. MDG 80 l.33 */
function suivre(get: Get, set: Set, step: CascadeStep, hero: Combatant | undefined) {
  if (!hero || hero.dead || hero.outOfRencontre) return;
  const { catalogue } = get();
  const id = garanti(step.meta?.activityId, step.id, 'Activité');
  const def = garanti(activityById(id, catalogue), id, 'Activité de formation');
  if (step.kind === 'merFormationChoix') {
    const choisie = leconDe(get, hero, step.chosen)?.competence;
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
  appliers: { merFormationChoix: suivre, merFormationCommandement: entrepris(suivre), merFormationCompetence: entrepris(suivre) } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
