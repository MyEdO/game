/** La séquence de poursuite EN COURS d'un test : le groupe d'un côté, ses adversaires `foes` (`foe-1`, …) de l'autre. */
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { bibliothequeDe, composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { RoleDansLaPoursuite } from '../data/schemas/grammaire/valeurs/poursuite';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { valeursDeLaPoursuite } from '../engine/pursuit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import type { CoureurDePoursuite } from './coureurs';
import type { Jeu } from './etat';
import type { CascadeStep } from './pendings/cascade';
import { PURSUIT_POLICY_DEFAUT, type PursuitPayload } from './pursuitFlow';
import type { EtatDeFamille, MancheClose } from './sequenceContract';

/** La fiche d'un adversaire que la course héberge. */
export const adversaireDeCourse = (id: string, label: string, movement = 4, agilite = 40): Combatant =>
  combattantDeTest({ id, label, camp: 'ennemis', movement, characteristics: { agilite } });

export function poursuiteEnCours(s: Pick<Jeu, 'party'>, { role = 'fleeing', foes, ...p }: Partial<PursuitPayload> & { role?: RoleDansLaPoursuite; foes: { label: string; movement?: number }[] }): EtatDeFamille<'pursuit'> {
  const groupe: CoureurDePoursuite[] = s.party.map(({ id }) => ({ id }));
  const fiches = foes.map((f, i) => adversaireDeCourse(`foe-${i + 1}`, f.label, f.movement));
  const adversaires = fiches.map(({ id }) => ({ id }));
  const [fuyards, poursuivants] = role === 'fleeing' ? [groupe, adversaires] : [adversaires, groupe];
  return {
    definition: 'pursuit', manche: p.manche ?? 1, cumuls: {},
    parametres: { score: { fleeing: 'min', pursuers: 'max' } },
    chargeUtile: {
      fuyards, poursuivants, fiches, abandonnes: [], distance: 4, escapeAt: 10, skill: 'athletisme',
      policy: { ...PURSUIT_POLICY_DEFAUT }, manche: 1, phase: 'course', ...p,
    },
  };
}

/** Une manche de course close : la bande, une rangée par coureur, au DR de son Test. */
export function mancheCourue(drs: Readonly<Record<string, number>>, skill = 'athletisme'): MancheClose {
  const participants: CascadeStep[] = [{
    id: 'pursuit-1', kind: 'mouvementDePoursuite', label: t('pursuit.titreManche', { n: 1 }), aggregate: 'none',
    participants: Object.entries(drs).map(([id, dr]) => ({
      id, label: 'Athlétisme', difficulty: 'intermediaire', teste: { skill: { id: skill } }, base: 40, target: 40, interactive: true,
      result: { roll: 40, target: 40, sl: drFixe(dr), success: verdictFixe(dr >= 0) },
    })),
  }];
  return { participants };
}

/** Les fiches que la course `p` héberge pour les coureurs `camp`. */
export const fichesDe = (p: Pick<PursuitPayload, 'fiches'>, camp: readonly CoureurDePoursuite[]): Combatant[] =>
  camp.flatMap((c) => p.fiches?.find((f) => f.id === c.id) ?? []);

/** Les règles optionnelles que lit la poursuite terrestre : un livre de test dont la suite la joue les déclare. */
export const REGLES_DE_LA_POURSUITE: NonNullable<LivreDeTest['reglesOptionnelles.json']> = [
  { type: 'reglesOptionnelles', id: 'poursuite-complexe', label: 'Poursuite complexe', citation: 'AA 83 l.3-48, AA 83 l.50-112', group: 'Voyage', kind: 'flag', default: false },
  { type: 'reglesOptionnelles', id: 'poursuite-esquive-moi-ca', label: 'Esquive-moi ça !', citation: 'LDB 15 l.115', group: 'Voyage', kind: 'flag', default: false },
  { type: 'reglesOptionnelles', id: 'poursuite-epreuves-du-terrain', label: 'Prendre en compte l’environnement', citation: 'LDB 15 l.117', group: 'Voyage', kind: 'flag', default: false },
];

const source = { book: 'livre-de-base', page: 166 };

/** Le catalogue `cat`, les Distances et les DR de la poursuite changés par `champs`. */
export const avecLesValeursDeLaPoursuite = (cat: Catalogue, champs: Partial<ReturnType<typeof valeursDeLaPoursuite>>): Catalogue => composer({
  ...bibliothequeDe(cat), 'regles.json': cat['regles.json']!.map((r) => (r.id === 'poursuite' ? { ...r, valeursDeLaPoursuite: { ...valeursDeLaPoursuite(cat), ...champs } } : r)),
} as never, cat.composition);

/** Les Tests que nomme la règle de la poursuite, et sa fiche : un livre de test dont la suite la joue la déclare. */
export const TESTS_DE_LA_POURSUITE = [
  { id: 'a-pied', label: 'Courir', source, test: { skill: { id: 'athletisme' }, difficulty: 'intermediaire' } },
  { id: 'en-selle', label: 'Mener sa monture', source, test: { skill: { id: 'chevaucher' }, difficulty: 'intermediaire' } },
  { id: 'a-l-attelage', label: 'Mener son attelage', source, test: { skill: { id: 'conduite-d-attelage' }, difficulty: 'intermediaire' } },
] as const;
/** LDB 15 l.90-94, l.115 ; CRB 032 l.83, l.112 ; AA 83 l.118-123 */
export const VALEURS_DE_LA_POURSUITE = { auPlusPres: 1, avanceConfortable: 4, auPlusLoin: 8, semee: 10, avanceSousLeCoup: 3, avanceSansCoup: 1, drDuCoupRecu: 2, drDeLaGene: -1, drDecisifs: 6 };
export const REGLE_DE_LA_POURSUITE = { type: 'regles', id: 'poursuite', label: 'Poursuite', source, tests: TESTS_DE_LA_POURSUITE, valeursDeLaPoursuite: VALEURS_DE_LA_POURSUITE } as never;
