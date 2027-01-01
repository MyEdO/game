/** Les étapes de la création d'un héros, telles que `creationDeScene` les range. LDB 04 l.87-101 ; LDB 05 l.204-212, l.337-341 */
import type { CreationOuverte } from '../../src/hote/elements';

/** Une place d'une étape : les éléments qu'elle prend, par id ou par préfixe (fini par `/`), sans `ids` ceux qu'aucune autre ne prend ; sa
 *  `rubrique` ; `cote`, elle se range en colonne auprès de ses voisines. */
export interface PlaceDeLEtape { ids?: readonly string[]; rubrique?: string; cote?: true }

/** Une étape : ses places dans leur ordre, les éléments dont la page se lit tant que le joueur n'en regarde aucun, et `avec`, ce qui suit chacun. */
export interface EtapeDeLaCreation {
  places: readonly PlaceDeLEtape[];
  regarde: readonly string[];
  avec?: Readonly<Record<string, readonly string[]>>;
}

/** Ce qu'une étape gagne, par l'id de sa part (`Gain`, `src/noyau/creation/procedure.ts`) : la frise le dit. */
export const GAINS_D_UNE_ETAPE = ['px', 'fortune', 'dotations', 'bonusDeCarriere'];

export const ETAPES_DE_LA_CREATION: Readonly<Record<NonNullable<CreationOuverte['page']>, EtapeDeLaCreation>> = {
  species: {
    places: [
      { ids: ['tirage', ...GAINS_D_UNE_ETAPE], rubrique: 'Au dé' },
      { ids: ['famille'], rubrique: 'Race', cote: true },
      { ids: ['lignee'], rubrique: 'Lignée', cote: true },
    ],
    regarde: ['espece'],
  },
  variante: {
    places: [
      { ids: ['variante'], rubrique: 'Variante' },
      { ids: ['tirage'], rubrique: 'Au dé' },
    ],
    regarde: ['varianteChoisie'],
  },
  career: {
    places: [
      { ids: ['tirage', 'relance', 'variante/', 'tirees'], rubrique: 'Au dé' },
      { ids: ['classe'], rubrique: 'Classe', cote: true },
      { ids: ['carriere'], rubrique: 'Carrière', cote: true },
      { ids: ['restrictions', 'cotiers'] },
    ],
    regarde: ['carriereChoisie'],
  },
  options: {
    places: [
      { ids: ['acces/', 'tirageVecu/'], rubrique: 'Au dé' },
      { ids: ['option/', 'utilisation/'], rubrique: 'Au choix' },
      { ids: ['carriereVecue/'], rubrique: 'Carrières vécues' },
      { ids: ['vecue/', 'specialiteVecue/'], rubrique: 'Augmentations vécues' },
    ],
    regarde: ['optionEnVue/'],
  },
  chars: {
    places: [
      { ids: ['methode'], rubrique: 'Méthode' },
      { ids: ['tirage', 'carac/'], rubrique: 'Les dix 2d10' },
      { ids: ['augmentation/'], rubrique: 'Augmentations de carrière' },
      { ids: ['important'] },
      { ids: ['destin', 'resilience'], rubrique: 'Destin et Résilience' },
    ],
    regarde: ['carac/'],
  },
  star: {
    places: [{ ids: ['tirage', 'signe'] }],
    regarde: ['signeChoisi'],
  },
  'skills.race': {
    places: [{ rubrique: 'Compétences de race' }],
    regarde: ['palier/'],
  },
  'skills.career': {
    places: [{ rubrique: 'Compétences de carrière' }],
    regarde: ['competence/'], avec: { 'competence/': ['specialite/'] },
  },
  'skills.talents': {
    places: [
      { ids: ['acquis/'], rubrique: 'Talents de race' },
      { ids: ['option/'], rubrique: 'Au choix' },
      { ids: ['tirage', 'tire/', 'relance/', 'utilisation/'] },
      { ids: ['talentDeCarriere'], rubrique: 'Talent de carrière' },
    ],
    regarde: ['talentDeCarriere', 'tire/'], avec: { talentDeCarriere: ['sorts'], 'tire/': ['utilisation/', 'echange/'] },
  },
  trappings: {
    places: [
      { ids: ['bourse'] },
      { rubrique: 'Au choix' },
      { ids: ['dotations/'] },
    ],
    regarde: ['bourse', 'bagage'],
  },
  details: {
    places: [
      { ids: ['sexe', 'nom', 'nom-d-emprunt', 'nomDuHeros'], rubrique: 'Nom' },
      { ids: ['physique', 'age', 'taille', 'yeux', 'cheveux'], rubrique: 'Physique' },
      { ids: ['reglerLAge', 'choixYeux', 'choixSecondeCouleur'] },
    ],
    regarde: ['age', 'taille', 'yeux', 'cheveux', 'motivation'],
  },
  presentation: {
    places: [
      { ids: ['nom', 'espece', 'carriere', 'px', 'ohFickleFate', 'carac/'] },
      { ids: ['motivation'] },
    ],
    regarde: ['nom'],
  },
};
