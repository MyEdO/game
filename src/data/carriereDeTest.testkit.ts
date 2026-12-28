/**
 * LA CARRIÈRE D'UNE FIXTURE (#5205) : une carrière à un ou plusieurs niveaux, chacun à son Statut, qui offre en avancement
 * la Sociabilité, une Compétence, Compétence de gain de son premier niveau, et un Talent eux-mêmes des fixtures, chaque id
 * frappé par `idDeFixture` ; le test la pose au seam du registre (`poserLeDataset`) pour chacun de ses tests.
 */
import { poserLeDataset } from './datasetDeTest.testkit';
import { idDeFixture } from './idDeFixture.testkit';
import type { Status } from '../engine/money';
import { CHAR_KEYS } from '../engine/types';
import type { LivreDeTest } from './schemas/catalogue/catalogueDeTest.testkit';
import type { Id } from './schemas/grammaire/ref';

type NiveauDeTest = NonNullable<LivreDeTest['careerLevels.json']>[number];
const SOURCE = { book: 'livre-de-base', page: 1 };

/** Les niveaux propres `premier` à `dernier` de la carrière `carriere`, au Schéma de Progression, sans contenu, chacun au
 *  Standing de son rang. */
export const niveauxDeTest = (carriere: Id<'career'>, premier: number, dernier: number): NiveauDeTest[] =>
  Array.from({ length: dernier - premier + 1 }, (_, i) => premier + i).map((level) => ({
    id: `${carriere}-${level}`, type: 'careerLevels', label: `Rang ${level}`, carriere: { id: carriere }, niveau: level, skills: [], talents: [], trappings: [],
    characteristics: level === premier ? CHAR_KEYS.slice(0, premier + 2) : [CHAR_KEYS[level + 1]], statut: { tier: 'bronze', standing: level }, source: SOURCE,
  }));

/** Un niveau alternatif des niveaux `alternatifA`, sans contenu. */
export const alternatifDeTest = (id: string, alternatifA: readonly string[], champs: Partial<NiveauDeTest> = {}): NiveauDeTest => ({
  id, type: 'careerLevels', label: 'Variante', alternatifA: [...alternatifA], skills: [], talents: [], trappings: [],
  statut: { tier: 'argent', standing: 1 }, source: SOURCE, ...champs,
} as NiveauDeTest);

/** Trois carrières de fixture : `etude` aux niveaux 1 à 5, `suite` aux niveaux 3 à 5 qui la prolonge, `autre` aux niveaux 1 à 4 ;
 *  `variante`, alternatif du niveau 2 de `etude` et de `autre`. */
export function lignesDeTest() {
  const [etude, suite, autre] = ['etude-de-test', 'suite-de-test', 'autre-de-test'].map((nom) => idDeFixture('career', nom));
  const variante = 'variante-de-test';
  const carriere = (id: string, champs: object = {}) => ({ id, type: 'careers' as const, label: id, desc: 'Carrière de test.', class: { id: 'lettres' as const }, source: SOURCE, ...champs });
  const livre = {
    'careers.json': [carriere(etude), carriere(suite, { prolonge: { id: etude } }), carriere(autre)],
    'careerLevels.json': [
      ...niveauxDeTest(etude, 1, 5), ...niveauxDeTest(suite, 3, 5), ...niveauxDeTest(autre, 1, 4),
      alternatifDeTest(variante, [`${etude}-2`, `${autre}-2`], { races: ['nain'] }),
    ],
  } satisfies LivreDeTest;
  return { etude, suite, autre, variante, livre };
}

/** Les lignes de `lignesDeTest` jouables : chaque niveau a son Talent (`talentDe`), le niveau 1 de `etude` et de `autre` les
 *  mêmes huit Compétences, le premier niveau de `suite` 5 Augmentations de Caractéristique pour seuil ; `suite` ouverte à `race`. */
export function lignesJouablesDeTest(race: Id<'race'>) {
  const { livre, ...ids } = lignesDeTest();
  const competences = Array.from({ length: 8 }, (_, i) => idDeFixture('skill', `competence-de-ligne-${i + 1}`));
  const talentDe = (niveau: string) => idDeFixture('talent', `talent-de-${niveau}`);
  const niveaux = livre['careerLevels.json'];
  return {
    ...ids, talentDe,
    livre: {
      'careers.json': livre['careers.json'].map((c) => ({ ...c, races: [race] })),
      'careerLevels.json': niveaux.map((n) => ({
        ...n, talents: [{ id: talentDe(n.id) }],
        ...(n.niveau === 1 ? { skills: competences.map((id) => ({ id })), gain: { id: competences[0] } } : {}),
        ...(n.id === `${ids.suite}-3` ? { augmentationsDeCaracteristique: 5 } : {}),
      })),
      'skills.json': competences.map((id) => ({ id, type: 'skills' as const, label: id, characteristic: 'intelligence' as const, acces: 'base' as const, specs: [], source: SOURCE })),
      'talents.json': niveaux.map((n) => ({ id: talentDe(n.id), type: 'talents' as const, label: talentDe(n.id), max: 1, test: null, specs: [], source: SOURCE })),
    } satisfies LivreDeTest,
  };
}

/** Pose `livre` de `lignesJouablesDeTest` au seam du registre, pour chaque test du fichier. */
export function poserLesLignesJouables({ livre }: ReturnType<typeof lignesJouablesDeTest>): void {
  poserLeDataset('skills', (l) => [...l, ...livre['skills.json']]);
  poserLeDataset('talents', (l) => [...l, ...livre['talents.json']]);
  poserLeDataset('careers', (l) => [...l, ...livre['careers.json']]);
  poserLeDataset('careerLevels', (l) => [...l, ...livre['careerLevels.json']]);
}

/** Pose pour chaque test du fichier la carrière de fixture `nom`, un niveau par Statut de `statuts` (par défaut, un seul
 *  niveau, Bronze 1), sa Compétence, de gain, et son Talent ; rend l'id de la carrière et celui du Talent. */
export function poserLaCarriereDeTest(nom: string, statuts: readonly Status[] = [{ tier: 'bronze', standing: 1 }]): { carriere: string; talent: string } {
  const carriere = idDeFixture('career', nom);
  const competence = idDeFixture('skill', `${nom}-competence`);
  const talent = idDeFixture('talent', `${nom}-talent`);
  poserLeDataset('skills', (livre) => [...livre, { id: competence, type: 'skills', label: `${nom} compétence`, characteristic: 'sociabilite', acces: 'base', specs: [], source: SOURCE }]);
  poserLeDataset('talents', (livre) => [...livre, { id: talent, type: 'talents', label: `${nom} talent`, max: 1, test: null, specs: [], source: SOURCE }]);
  poserLeDataset('careers', (livre) => [...livre, { id: carriere, type: 'careers', label: nom, class: { id: livre[0].class.id }, source: SOURCE }]);
  poserLeDataset('careerLevels', (livre) => [...livre, ...statuts.map((status, i) => ({
    id: `${carriere}-${i + 1}`, type: 'careerLevels' as const, label: nom, carriere: { id: carriere }, niveau: i + 1, skills: [{ id: competence }], talents: [{ id: talent }],
    trappings: [], characteristics: ['sociabilite' as const], statut: status, source: SOURCE, ...(i === 0 ? { gain: { id: competence } } : {}),
  }))]);
  return { carriere, talent };
}
