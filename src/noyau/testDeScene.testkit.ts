/** Testkit du Test de scène (`effets/testDuFlux.openSkillTest`) : lire, poser et désigner celui que tient la main. */
import type { Jeu } from './etat';
import type { CascadeRoll, CascadeStep, PendingCascade } from './pendings/cascade';
import type { TestDeScene } from './pendings/test';
import { TEST_DE_SCENE } from './effets/testDuFlux';
import { cascadeDeTest, TESTE_DE_TEST } from './cascade.testkit';
import type { ModLine } from '../engine/combat';
import { DIFFICULTE_PAR_DEFAUT, type Combatant, type Difficulty } from '../engine/types';
import type { TestDesigne } from '../engine/skills';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { dataLabel } from '../data/schemas/dataLabel';
import { auDRRequis, contexteDuJet, estJete, type ContexteDuJet } from '../engine/tests';
import { monoStep } from './rollSeam';
import { EMPTY_FLOW } from '../engine/flowCore';
import { garanti } from '../lib/garanti';

/** Un Test de scène ouvert, son jet à plat, au verdict du DR exigé : `roll` vaut `null` avant le dé. */
export type TestOuvert = Omit<CascadeStep, 'result'> & Omit<CascadeRoll, 'roll'> & Partial<TestDeScene> & {
  roll: number | null;
  actorId: string;
  difficulty: Difficulty;
  sujet: NonNullable<CascadeStep['teste']>;
  /** La valeur du personnage avant sa Difficulté : la base et ses modificateurs, hors ceux de la circonstance. */
  skillValue: number;
};

type AvecCascade = Pick<Jeu, 'pendingCascade'>;
/** L'étape du Test de scène que tient la main. */
export const etapeDuTest = (s: AvecCascade): CascadeStep | undefined => {
  const etape = s.pendingCascade?.participants[s.pendingCascade.cursor];
  return etape?.kind === TEST_DE_SCENE ? etape : undefined;
};

/** Le Test de scène que tient la main, ou `null`. */
export function testOuvert(s: AvecCascade): TestOuvert | null {
  const etape = etapeDuTest(s);
  if (!etape) return null;
  const { result, meta, ...ligne } = etape;
  const jet = estJete(result) ? { ...result, success: auDRRequis(result, etape.requireSL ?? 0) } : null;
  const modsDR = [...(etape.modsDR ?? []), ...(jet?.drSiRate ? etape.drSiRate ?? [] : [])];
  return {
    ...ligne, ...meta?.testDeScene, ...jet, roll: jet?.roll ?? null, sujet: etape.teste, requireSL: etape.requireSL ?? 0, meta, ...(modsDR.length ? { modsDR } : {}),
    skillValue: (etape.base ?? 0) + (etape.mods ?? []).filter((m) => m.famille !== 'circonstance').reduce((somme, m) => somme + m.value, 0),
  } as TestOuvert;
}

/** L'id de l'étape du Test de scène que tient la main. */
export const idDuTest = (s: AvecCascade): string => garanti(etapeDuTest(s), TEST_DE_SCENE, 'Test de scène ouvert').id;

type IssuePosee = Pick<CascadeRoll, 'roll'> & Partial<CascadeRoll>;
/** La séquence de `s`, l'issue `issue` posée au Test de scène que tient la main, ses `branches` et les `champs` de son étape réécrits. */
export function testAvec(s: AvecCascade, issue: IssuePosee | null, { branches, champs }: { branches?: Pick<TestDeScene, 'onSuccess' | 'onFailure'>; champs?: Pick<Partial<CascadeStep>, 'actorId' | 'meta'> } = {}): PendingCascade {
  const etape = garanti(etapeDuTest(s), TEST_DE_SCENE, 'Test de scène ouvert');
  const sequence = garanti(s.pendingCascade, TEST_DE_SCENE, 'séquence ouverte');
  const result = issue && { target: etape.target, ...etape.result, ...issue } as CascadeRoll;
  return { ...sequence, participants: sequence.participants.map((e) => (e === etape ? { ...etape, ...champs, ...(result ? { result } : {}), meta: { ...etape.meta, ...champs?.meta, testDeScene: { ...garanti(etape.meta?.testDeScene, etape.id, 'Test de scène'), ...branches } } } : e)) };
}

/** Un Test de scène écrit à la main, son jet et ses branches à plat. */
export type TestEcrit = Pick<Partial<CascadeStep>, 'id' | 'base' | 'target' | 'mods' | 'modsDR' | 'difficulty' | 'rollLabel' | 'stake' | 'icon' | 'requireSL' | 'annulable' | 'itemUid' | 'rerolled'> & Omit<ContexteDuJet, 'relanceOfferte'> & Partial<Omit<CascadeRoll, 'target' | 'roll'>> & Partial<TestDeScene> & {
  actorId: string;
  label?: string;
  sujet?: TestDesigne;
  skillValue?: number;
  roll?: number | null;
};

/** Une séquence d'un seul Test de scène, écrit à la main. */
export function cascadeDuTest(ecrit: TestEcrit): PendingCascade {
  const {
    id = 'test', actorId, label = id, sujet = TESTE_DE_TEST, skillValue, base = skillValue ?? ecrit.target ?? 0, target = base, mods, modsDR, difficulty = DIFFICULTE_PAR_DEFAUT,
    rollLabel = 'Test', stake = { authored: 'Le Test.' }, icon, requireSL, annulable, itemUid, rerolled,
    contexte, psych, domaine, menace, vsGroups, vsStatus, competenceAdverse, autrePartie, etat, enDefense,
    onSuccess = EMPTY_FLOW, onFailure = EMPTY_FLOW, porteur, subi, combatAdvantage, escalade, roll = null, success = verdictFixe(false), sl = drFixe(0), ...jet
  } = ecrit;
  const etape = garanti(monoStep({
    id, kind: TEST_DE_SCENE, actor: { id: actorId } as Combatant, label: dataLabel(label), teste: sujet, difficulty, rollLabel, stake, icon, requireSL,
    ...contexteDuJet({ contexte, psych, domaine, menace, vsGroups, vsStatus, competenceAdverse, autrePartie, etat, enDefense }),
    montee: { base, target, mods, modsDR }, meta: { differeLaSuite: true, testDeScene: { onSuccess, onFailure, porteur, subi, combatAdvantage, escalade } },
  }), id, 'Test écrit');
  const result: CascadeRoll | null = roll === null ? null : { ...jet, roll, target, success, sl };
  return cascadeDeTest([{ ...etape, ...(annulable ? { annulable } : {}), ...(itemUid ? { itemUid } : {}), ...(rerolled !== undefined ? { rerolled } : {}), result }]);
}

/** La ligne qu'une Animosité pèse sur un Test social. LDB 21 */
export const LIGNE_D_ANIMOSITE: ModLine = { label: 'Animosité', value: -20, famille: 'jet', ref: { category: 'psychologies', id: 'animosite' } };

/** Ce que la Psychologie pèse sur la valeur du Test, 0 sans elle. LDB 21 */
export const malusPsyDe = (pt: TestOuvert): number => (pt.mods ?? []).filter((m) => m.ref?.category === 'psychologies').reduce((somme, m) => somme + m.value, 0);
