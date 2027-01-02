/**
 * FICHE DE TEST des Tests nommés (#2779, #1173) : chaque Test de `TESTS_DE_REGLE` repointé sur une
 * compétence, une Difficulté et un libellé autres que ceux de `regles.json`, posée par le seam
 * (`setDataset('regles', …)`) et restaurée à l'identique. Un site qui écrit une valeur de la fiche du
 * jeu au lieu de lire le Test posé diffère d'elle, et rougit.
 */
import { type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { regles } from '../data';
import { setDataset } from '../data/overrides';
import { TESTS_DE_REGLE } from './ruleRefs';
import type { Difficulty } from './types';

type Regle = keyof typeof TESTS_DE_REGLE;
type Cle<R extends Regle> = (typeof TESTS_DE_REGLE)[R][number];

export const FICHE_DE_TEST: { [R in Regle]: Record<Cle<R>, [string, Difficulty]> } = {
  course: { courir: ['esquive', 'tresDifficile'] },
  chute: { tenter: ['escalade', 'difficile'] },
  'tomber-d-une-monture': {
    'cavalier-surpris': ['escalade', 'difficile'], 'cavalier-sonne': ['escalade', 'complexe'], 'monture-surprise': ['esquive', 'difficile'],
    'monture-empetree': ['esquive', 'complexe'], 's-accrocher': ['escalade', 'accessible'], 'remarquer-la-chute': ['intuition', 'difficile'],
  },
  'calmer-la-monture': { calmer: ['dressage', 'difficile'] },
  'juger-le-dressage': { juger: ['chevaucher', 'difficile'] },
  'reperer-un-defaut': { evaluer: ['marchandage', 'difficile'], metier: ['savoir', 'difficile'] },
  'diriger-la-monture': { diriger: ['dressage', 'difficile'] },
  'cavalerie-de-choc': { esquiver: ['athletisme', 'difficile'] },
  'forcer-la-rame': { forcer: ['natation', 'difficile'] },
  saut: { 'avec-elan': ['natation', 'complexe'], 'sans-elan': ['perception', 'tresDifficile'] },
  desengagement: { poursuivre: ['escalade', 'tresDifficile'] },
  fuite: { 'touche-en-fuyant': ['intuition', 'tresDifficile'] },
  'calme-d-approche': { 'se-rapprocher': ['commandement', 'difficile'], 'source-se-rapproche': ['intimidation', 'complexe'] },
  'interruption-de-focalisation': { maintenir: ['charme', 'complexe'] },
  'garde-de-la-focalisation': { garder: ['commandement', 'difficile'] },
  'influences-corruptrices': { physique: ['survie-en-exterieur', 'tresDifficile'], spirituelle: ['ragot', 'difficile'] },
  corrompu: { contenir: ['esquive', 'complexe'] },
  'temps-de-voyage': { 'marche-forcee': ['athletisme', 'difficile'] },
  'bras-de-fer-en-ville': { initier: ['commandement', 'difficile'], 'tenir-tete': ['charme', 'complexe'] },
  'cout-de-la-guerre': { retenir: ['charme', 'difficile'] },
  'affamer-une-place': { retenir: ['charme', 'complexe'], sommer: ['commandement', 'difficile'], 'tenir-bon': ['resistance', 'complexe'] },
  'peser-sur-un-conseil': { charme: ['commandement', 'difficile'], intimidation: ['ragot', 'complexe'], subornation: ['charme', 'difficile'], mensonge: ['ragot', 'difficile'] },
  'parler-en-public': { conseil: ['commandement', 'complexe'] },
  'chasse-a-l-homme': {
    sommer: ['charme', 'difficile'], 'sommer-sous-termes-favorables': ['commandement', 'complexe'], 'refuser-de-se-rendre': ['resistance', 'complexe'],
    poursuivre: ['escalade', 'complexe'], fuir: ['esquive', 'difficile'],
  },
  'prisonniers-de-guerre': { enroler: ['charme', 'complexe'], refuser: ['resistance', 'difficile'] },
  diplomatie: { negocier: ['ragot', 'difficile'] },
  'loyaute-des-chefs': { suivre: ['charme', 'complexe'], parler: ['ragot', 'difficile'] },
  'compagnies-franches': { commander: ['charme', 'complexe'], defier: ['esquive', 'complexe'] },
  'embuscade-de-hors-la-loi': {
    reperer: ['intuition', 'complexe'], guetter: ['esquive', 'complexe'], barrer: ['crochetage', 'complexe'],
    'eviter-en-selle': ['athletisme', 'complexe'], 'eviter-en-voiture': ['escalade', 'complexe'],
  },
  'eclaireurs-en-campagne': { approcher: ['escalade', 'complexe'], observer: ['intuition', 'complexe'] },
  'suivre-une-bande': { pister: ['intuition', 'difficile'], 'se-cacher': ['escalade', 'complexe'] },
  detroussement: { menacer: ['commandement', 'difficile'], 'tenir-bon': ['resistance', 'complexe'] },
  poursuite: { 'a-pied': ['chevaucher', 'difficile'], 'en-selle': ['athletisme', 'complexe'], 'a-l-attelage': ['escalade', 'complexe'] },
  'guerison-des-blessures': {
    'aide-medicale': ['soin-aux-animaux', 'complexe'], recuperer: ['calme', 'difficile'], 'traiter-l-infection': ['soin-aux-animaux', 'tresDifficile'],
    'plaie-ouverte': ['calme', 'complexe'], infection: ['calme', 'difficile'], 'infection-purulente': ['calme', 'tresDifficile'],
  },
  'blessures-critiques': { chirurgie: ['soin-aux-animaux', 'complexe'], reeducation: ['soin-aux-animaux', 'difficile'], 'infection-apres-chirurgie': ['calme', 'difficile'] },
  trauma: { cauchemars: ['resistance', 'complexe'], 'ambition-aneantie': ['resistance', 'difficile'] },
  'ignorer-la-peur': { ignorer: ['resistance', 'complexe'] },
  'reperer-les-vents': { reperer: ['intuition', 'complexe'] },
  'double-journee': { tenir: ['calme', 'complexe'] },
  'prevenir-le-scorbut': { 'a-la-soupe-de-chou': ['calme', 'difficile'] },
  'intimider-en-combat': { 'un-groupe': ['commandement', 'complexe'] },
  'lieu-de-l-entretien-du-navire': { 'reparer-un-critique': ['natation', 'tresDifficile'] },
  'traitement-des-maladies': { 'protection-du-soignant': ['soin-aux-animaux', 'difficile'] },
  'creation-d-artefact': { enchanter: ['recherche', 'difficile'], 'achever-la-magie': ['evaluation', 'complexe'], 'achever-l-ouvrage': ['perception', 'difficile'] },
  'sauter-en-marche': { 'meme-allure': ['escalade', 'complexe'], 'allure-differente': ['esquive', 'tresDifficile'], 'monture-nerveuse': ['escalade', 'difficile'], 'monture-montee': ['escalade', 'complexe'] },
  'traine-au-sol': { 'sortir-son-pied': ['escalade', 'difficile'] },
  escalade: { echelle: ['athletisme', 'complexe'] },
  eperonner: { esquiver: ['athletisme', 'complexe'] },
  'grimper-sur-un-engin': { grimper: ['escalade', 'complexe'] },
  serrures: {
    loquet: ['escamotage', 'complexe'], classique: ['escamotage', 'difficile'], securisee: ['escamotage', 'complexe'], coffre: ['escamotage', 'difficile'],
    blindee: ['escamotage', 'complexe'],
  },
  'sort-de-contact': { toucher: ['escamotage', 'complexe'] },
};

/** La fiche en vigueur au moment de la pose, rendue par `restaurerFiche` — lue À LA POSE, jamais à
 *  l'import : les fichiers de test partagent leurs modules (`isolate: false`). */
let origine: EntreeDuDataset<'regles'>[] | null = null;

/** Le Test `cle` de `regle` dans la fiche du jeu : celle d'avant la pose, ou la fiche en vigueur. */
export function testDuJeu<R extends Regle>(regle: R, cle: Cle<R>): [string, Difficulty] {
  const test = (origine ?? regles).find((r) => r.id === regle)!.tests!.find((x) => x.id === cle)!.test;
  return [test.skill.id, test.difficulty];
}

/** Le Test `cle` de `regle` dans la fiche de test : `{ skill, difficulty }`. */
export function testDeFiche<R extends Regle>(regle: R, cle: Cle<R>): { skill: { id: string }; difficulty: Difficulty } {
  const [skill, difficulty] = FICHE_DE_TEST[regle][cle] as [string, Difficulty];
  return { skill: { id: skill }, difficulty };
}

/** Le libellé d'un Test dans la fiche de test. */
export const libelleDeTest = (duJeu: string): string => `${duJeu} (fiche de test)`;

/** Pose la fiche de test au seam, sur la base et les variantes de chaque règle. */
export function poserFicheDeTest(): void {
  if (origine) throw new Error('poserFicheDeTest : fiche de test déjà posée, `restaurerFiche` d’abord.');
  const livre = structuredClone([...regles]);
  origine = livre;
  const posees = (Object.keys(FICHE_DE_TEST) as Regle[]).map((regle) => {
    const r = livre.find((x) => x.id === regle)!;
    const poser = <E extends Pick<(typeof livre)[number], 'tests'>>(e: E): E =>
      (!e.tests ? e : { ...e, tests: e.tests.map((t) => ({ ...t, label: libelleDeTest(t.label), test: { ...t.test, ...testDeFiche(regle as Regle, t.id as never) } })) });
    return { ...poser(r), ...(r.variants ? { variants: r.variants.map(poser) } : {}) };
  });
  setDataset('regles', livre.map((r) => posees.find((p) => p.id === r.id) ?? r));
}

/** Restaure la fiche d'avant la pose ; sans pose, ne touche à rien. */
export function restaurerFiche(): void {
  if (!origine) return;
  setDataset('regles', origine);
  origine = null;
}
