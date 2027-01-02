/** Les étapes de la création d'un héros, telles que `creationDeScene` les range. LDB 04 l.87-101 ; LDB 05 l.204-212, l.337-341 */
import type { CreationOuverte } from '../../src/hote/elements';

/** Une place d'une étape : les éléments qu'elle prend, par id ou par préfixe (fini par `/`), sans `ids` ceux qu'aucune autre ne prend ; sa
 *  `rubrique` ; `apresLeDe` : elle attend le dé sans lequel l'étape ne finit pas. */
export interface PlaceDeLEtape { ids?: readonly string[]; rubrique?: string; apresLeDe?: true }

/** Une étape : ses places dans leur ordre, les éléments dont la page se lit tant que le joueur n'en regarde aucun, `avec`, ce qui suit chacun,
 *  `ecran`, ce qui se règle sur l'écran même d'un choix important (`choixDeScene`), et `ouvre`, le choix dont chaque valeur d'un autre ouvre
 *  l'écran : il ne se lit que là. */
export interface EtapeDeLaCreation {
  places: readonly PlaceDeLEtape[];
  regarde: readonly string[];
  avec?: Readonly<Record<string, readonly string[]>>;
  ecran?: Readonly<Record<string, readonly string[]>>;
  ouvre?: Readonly<Record<string, string>>;
  /** Ce qui se règle en tête de l'étape et de tout écran qu'elle ouvre. */
  enTete?: readonly string[];
  /** Le choix important qui est l'étape à lui seul. */
  dEmblee?: string;
  /** Les choix qui ont leur page à eux, sans qu'aucune de leurs valeurs ait son écran, chacun son dessin. */
  aPart?: Readonly<Record<string, string>>;
  /** Ses choix se complètent l'un après l'autre : le premier qui manque s'amène en vue. */
  aCompleter?: true;
  /** Son icône parmi les étapes. */
  icone: string;
}

/** Ce qu'une étape gagne, par l'id de sa part (`Gain`, `src/noyau/creation/procedure.ts`) : la frise le dit. */
export const GAINS_D_UNE_ETAPE = ['px', 'fortune', 'dotations', 'bonusDeCarriere'];

export const ETAPES_DE_LA_CREATION: Readonly<Record<NonNullable<CreationOuverte['page']>, EtapeDeLaCreation>> = {
  species: {
    icone: 'scenario/village',
    places: [
      { ids: ['famille'], rubrique: 'Race' },
    ],
    regarde: ['espece'], enTete: ['sexe', 'tirage'], dEmblee: 'famille', ecran: { famille: ['lignee'] },
  },
  variante: {
    icone: 'navigation/mutation',
    places: [
      { ids: ['variante'], rubrique: 'Variante' },
      { ids: ['tirage'], rubrique: 'Au dé' },
    ],
    regarde: ['varianteChoisie'],
  },
  career: {
    icone: 'objet/etendard',
    places: [
      { ids: ['relance', 'variante/', 'tirees'], rubrique: 'Au dé' },
      { ids: ['classe'], rubrique: 'Classe' },
      { ids: ['restrictions', 'cotiers'] },
    ],
    regarde: ['carriereChoisie'], enTete: ['sexe', 'tirage'], ouvre: { classe: 'carriere' },
  },
  options: {
    icone: 'navigation/regles-maison',
    places: [
      { ids: ['acces/', 'tirageVecu/'], rubrique: 'Au dé' },
      { ids: ['option/', 'utilisation/'], rubrique: 'Au choix' },
      { ids: ['carriereVecue/'], rubrique: 'Carrières vécues' },
      { ids: ['vecue/', 'specialiteVecue/'], rubrique: 'Augmentations vécues' },
    ],
    regarde: ['optionEnVue/'], aCompleter: true,
  },
  chars: {
    icone: 'objet/marteau',
    places: [
      { ids: ['augmentation/'], rubrique: 'Augmentations de carrière', apresLeDe: true },
      { ids: ['destin', 'resilience'], rubrique: 'Destin et Résilience', apresLeDe: true },
      { ids: ['tirage', 'carac/'], rubrique: 'Les dix 2d10' },
      { ids: ['methode'], rubrique: 'Méthode' },
      { ids: ['important'] },
    ],
    regarde: ['carac/capacite-de-combat'],
  },
  star: {
    icone: 'interface/etoile',
    places: [{ ids: ['signe'] }],
    regarde: ['signeChoisi'], enTete: ['tirage'], dEmblee: 'signe',
  },
  'skills.race': {
    icone: 'navigation/identifier',
    places: [{ rubrique: 'Compétences de race' }],
    regarde: ['palier/'],
  },
  'skills.career': {
    icone: 'navigation/compendium',
    places: [{ rubrique: 'Compétences de carrière' }],
    regarde: ['competence/'], avec: { 'competence/': ['specialite/'] },
  },
  'skills.talents': {
    icone: 'mecanique/modificateur',
    places: [
      { ids: ['acquis/'], rubrique: 'Talents de race' },
      { ids: ['option/'], rubrique: 'Au choix' },
      { ids: ['tirage', 'tire/', 'echange/', 'relance/', 'utilisation/'], rubrique: 'Tirés au dé' },
      { ids: ['talentDeCarriere'], rubrique: 'Talent de carrière' },
    ],
    regarde: ['talentDeCarriere', 'tire/', 'echange/'], avec: { talentDeCarriere: ['sorts'], 'tire/': ['utilisation/', 'echange/'], 'echange/': ['utilisation/'] }, aCompleter: true,
  },
  trappings: {
    icone: 'objet/sac',
    places: [
      { ids: ['bourse'] },
      {},
      { ids: ['bagage'] },
    ],
    regarde: ['bagage'], ecran: { entreprise: ['apport', 'creancier', 'competenceDeLAtelier'] },
  },
  details: {
    icone: 'objet/ecritoire',
    places: [
      { ids: ['sexe', 'nom', 'nom-d-emprunt', 'nomDuHeros'], rubrique: 'Nom' },
      { ids: ['physique', 'age', 'taille', 'yeux', 'cheveux'], rubrique: 'Physique' },
      { ids: ['reglerLAge', 'choixYeux', 'choixSecondeCouleur'] },
    ],
    regarde: ['age', 'taille', 'yeux', 'cheveux', 'motivation'], aPart: { motivation: 'foi/coeur' },
  },
  presentation: {
    icone: 'objet/cachet',
    places: [
      { ids: ['nom', 'espece', 'carriere', 'px', 'ohFickleFate', 'carac/'] },
      { ids: ['motivation'] },
    ],
    regarde: ['nom'],
  },
};
