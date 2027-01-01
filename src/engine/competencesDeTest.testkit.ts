/**
 * Les Compétences que déclarent les suites du Test de compétence (`skills.ts`) : le minimum que lisent la
 * Caractéristique d'un Test, son accès, ses Spécialisations sœurs, le déplacement, la Caractéristique alternative
 * sous règle optionnelle, l'Avantage cumulé et la substitution sociale. LDB 09 l.17-30, l.294, l.303-306, l.356, l.569 ; DPG 21 l.31-33
 */
import { REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

type Competence = NonNullable<LivreDeTest['skills.json']>[number];

const SOURCE = { book: 'livre-de-base', page: 1 } as const;

const competence = (id: string, characteristic: Competence['characteristic'], acces: Competence['acces'], champs: Partial<Competence> = {}): Competence => ({
  id, type: 'skills', label: `Compétence ${id}`, characteristic, acces, source: SOURCE, ...champs,
});

/** Règle optionnelle à interrupteur qui fait tester `metier` sur l'Intelligence. */
const REGLE_METIER_INT = 'test-metier-int';
/** Règle optionnelle à mode qui choisit la Caractéristique d'`intimidation`. */
const REGLE_INTIMIDATION_CARAC = 'test-intimidation-carac';

const COMPETENCES = [
  competence('perception', 'initiative', 'base'),
  competence('discretion', 'agilite', 'base'),
  competence('athletisme', 'agilite', 'base', { movement: true }),
  competence('escalade', 'force', 'base', { movement: true }),
  competence('escamotage', 'dexterite', 'avancee'),
  competence('voile', 'agilite', 'avancee', { specsSoeursDeBase: true, specs: [{ id: 'caravelle', label: 'Caravelle' }, { id: 'chaland', label: 'Chaland' }, { id: 'aeronef', label: 'Aéronef', isolee: true }] }),
  competence('charme', 'sociabilite', 'base'),
  competence('marchandage', 'sociabilite', 'base'),
  competence('corps-a-corps', 'capacite-de-combat', 'base'),
  competence('metier', 'dexterite', 'avancee', {
    altChar: { gatedByRule: { id: REGLE_METIER_INT }, from: 'dexterite', chars: { true: 'intelligence' } },
  }),
  competence('intimidation', 'force', 'base', {
    altChar: { gatedByRule: { id: REGLE_INTIMIDATION_CARAC }, chars: { FM: 'force-mentale', Int: 'intelligence', max: ['force', 'force-mentale', 'intelligence'] } },
    combatSubstitute: { role: 'lesDeux', gate: 'peur', leveSurEchec: { id: 'intimider' } },
  }),
  competence('dressage', 'intelligence', 'avancee', { specsOpen: true, combatSubstitute: { role: 'lesDeux', gate: 'peur', peurDeLAction: { id: 'dresser' } } }),
  competence('intuition', 'initiative', 'base', { combatAdvantage: { cap: 'intelligence', sansInterruption: true, enVue: true } }),
  competence('survie-en-exterieur', 'intelligence', 'base', { combatAdvantage: { cap: 'intelligence', sansInterruption: true, enVue: true } }),
  competence('savoir', 'intelligence', 'avancee', { combatAdvantage: { cap: 'intelligence', sansInterruption: true } }),
  competence('priere', 'sociabilite', 'avancee', { combatAdvantage: { cap: 'sociabilite' } }),
] satisfies NonNullable<LivreDeTest['skills.json']>;

/** Les Compétences du Test, les deux règles optionnelles que lit leur Caractéristique alternative et la fiche du Soutien
 *  d'un Test (`soutienDe`, `aidantsEligibles`), dont la variante 5e porte la rangée `aide`. LDB 12 l.195, l.198 ; CRB 024 l.144-146 */
export const LIVRE_DES_COMPETENCES = {
  'skills.json': COMPETENCES,
  'regles.json': [{
    id: 'soutien', type: 'regles', label: 'Soutien', desc: '', source: { book: 'livre-de-base', page: 155 }, augmentationExigee: 'toujours',
    variants: [{
      when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 132 }, augmentationExigee: 'competenceAvancee',
      rangees: [{ id: 'aide', label: 'Aide', sens: 'avantage', famille: 'jet' }],
    }],
  }],
  'reglesOptionnelles.json': [
    ...REGLES_DES_FLUX,
    { id: REGLE_METIER_INT, type: 'reglesOptionnelles', label: 'Métier sur l’Intelligence', citation: 'LDB 09 l.356', group: 'Tests', kind: 'flag', default: false },
    { id: REGLE_INTIMIDATION_CARAC, type: 'reglesOptionnelles', label: 'Caractéristique d’Intimidation', citation: 'LDB 09 l.294', group: 'Tests',
      kind: 'mode', default: 'F', options: ['F', 'max', 'FM', 'Int'] },
  ],
} satisfies LivreDeTest;
