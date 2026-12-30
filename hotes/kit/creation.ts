/**
 * La création d'un héros, donnée du parcours par étapes du kit (`parcoursParEtapes`, `parcours.ts`, #6916) : ses zones,
 * les mots de sa compagnie, les places de chacune de ses pages et la pièce de chacune (`PIECES`, `DETAILS`).
 */
import type { CreationOuverte } from '../../src/hote/elements';
import type { Parcours } from './parcours';

/** Une page de la création (`PageDeCreation`), par l'état que l'hôte tient. */
type PageDeCreation = NonNullable<CreationOuverte['page']>;

/** La zone du corps de la page ouverte. */
const CORPS = 'creation.corps';
/** Ce qu'une page gagne, par l'id de sa part (`Gain`, `src/noyau/creation/procedure.ts`). */
const GAINS = ['px', 'fortune', 'dotations', 'bonusDeCarriere'];

/** La création : la race (le d100 et ce qu'il vaut gardé, la table des races à leur plage et les lignées de la choisie
 *  côte à côte ; la race au détail), sa variante, la carrière (le d100 et ses tirées, la classe et ses carrières côte à
 *  côte, ce qui ouvre le choix ; la carrière au détail), les options de création (leur accès au dé, leur rangée, les
 *  Carrières des rangées vécues et leurs Augmentations ; l'option au détail), les Caractéristiques (la méthode, le tirage ou ce qu'il reste
 *  des Points, les Augmentations de carrière, l'importance d'un PNJ, Destin et Résilience ; le profil au détail), le signe astral, les
 *  Compétences, les Talents, les possessions, l'identité, la présentation. LDB 04 l.87-101 ; LDB 05 l.204-212, LDB 06 l.21-25 */
export const CREATION: Parcours<PageDeCreation> = {
  zones: { etapes: 'creation.titre', corps: CORPS, pas: 'creation.gestes', porteur: 'groupe.gestes', groupe: 'groupe.heros' },
  horsGroupe: 'creation.horsGroupe',
  groupe: { titre: 'La compagnie', vide: 'Ce héros en sera le premier.' },
  gains: GAINS,
  etapes: {
    species: {
      choix: {
        'rangee-1': { zone: CORPS, ids: ['tirage', ...GAINS], piece: 'jet', rubrique: 'Au dé' },
        'colonne-1': { zone: CORPS, ids: ['famille'], piece: 'liste', rubrique: 'Race' },
        'colonne-2': { zone: CORPS, ids: ['lignee'], piece: 'liste', rubrique: 'Lignée' },
      },
      detail: { ruban: 'Race', ids: ['espece'], piece: 'entite' },
    },
    variante: {
      choix: {
        corps: { zone: CORPS, ids: ['variante'], piece: 'liste', rubrique: 'Variante' },
        pied: { zone: CORPS, ids: ['tirage'], piece: 'tirage', rubrique: 'Au dé' },
      },
      detail: { ruban: 'Variante', ids: ['varianteChoisie'], piece: 'entite' },
    },
    career: {
      choix: {
        'rangee-1': { zone: CORPS, ids: ['tirage', 'relance', 'variante/', 'tirees'], piece: 'tirees', rubrique: 'Au dé', classe: 'deux' },
        'colonne-1': { zone: CORPS, ids: ['classe'], piece: 'liste', rubrique: 'Classe' },
        'colonne-2': { zone: CORPS, ids: ['carriere'], piece: 'liste', rubrique: 'Carrière' },
        'rangee-4': { zone: CORPS, ids: ['restrictions', 'cotiers'], piece: 'bascules', filet: true },
      },
      detail: { ruban: 'Carrière', ids: ['carriereChoisie'], piece: 'entite' },
    },
    options: {
      choix: {
        'rangee-1': { zone: CORPS, ids: ['acces/', 'tirageVecu/'], piece: 'bascules', rubrique: 'Au dé' },
        'rangee-2': { zone: CORPS, ids: ['option/', 'utilisation/'], piece: 'options', rubrique: 'Au choix', classe: 'deux' },
        'rangee-3': { zone: CORPS, ids: ['carriereVecue/'], piece: 'liste', rubrique: 'Carrières vécues' },
        'rangee-4': { zone: CORPS, ids: ['vecue/', 'specialiteVecue/'], piece: 'repartition', rubrique: 'Augmentations vécues', filet: true },
      },
      detail: { ruban: 'Options', ids: ['optionEnVue/'], piece: 'entite' },
    },
    chars: {
      choix: {
        'rangee-1': { zone: CORPS, ids: ['methode'], piece: 'options', rubrique: 'Méthode', classe: 'lignes methodes' },
        'rangee-2': { zone: CORPS, ids: ['tirage', 'carac/'], piece: 'tirage', rubrique: 'Les dix 2d10', note: 'tirés' },
        'rangee-3': { zone: CORPS, ids: ['augmentation/'], piece: 'repartition', rubrique: 'Augmentations de carrière', filet: true },
        bascules: { zone: CORPS, ids: ['important'], piece: 'bascules' },
        'rangee-4': { zone: CORPS, ids: ['destin', 'resilience'], piece: 'repartition', rubrique: 'Destin et Résilience', filet: true },
      },
      detail: { ruban: 'Profil', ids: ['carac/'], piece: 'profil' },
    },
    star: {
      classe: 'serre',
      choix: {
        'rangee-1': { zone: CORPS, ids: ['tirage', 'signe'], piece: 'jet', note: 'tiré' },
        'rangees-2-3': { zone: CORPS, ids: ['signe'], piece: 'liste', rubrique: 'Signe astral' },
        'rangee-4': { zone: CORPS, ids: ['tirage'], piece: 'tables' },
      },
      detail: { ruban: { ligne: 'constellation' }, ids: ['signeChoisi'], piece: 'entite' },
    },
    'skills.race': {
      choix: {
        corps: { zone: CORPS, piece: 'paliers', rubrique: 'Compétences de race' },
        pied: { zone: CORPS, ids: ['palier/'], rang: 0, piece: 'comptes', lit: true },
      },
      detail: { ruban: { ligne: 'note' }, ids: ['palier/'], piece: 'paliers', presse: 'competence', titre: 'Compétences de race' },
    },
    'skills.career': {
      choix: {
        corps: { zone: CORPS, piece: 'competences', rubrique: 'Compétences de carrière' },
        pied: { zone: CORPS, ids: ['competence/'], piece: 'bareme', lit: true },
      },
      detail: { ruban: { ligne: 'note' }, ids: ['competence/'], piece: 'competence', avec: { 'competence/': ['specialite/'] } },
    },
    'skills.talents': {
      choix: {
        'rangee-1': { zone: CORPS, ids: ['acquis/'], piece: 'acquis', rubrique: 'Talents de race' },
        'rangee-2': { zone: CORPS, ids: ['option/'], piece: 'options', rubrique: 'Au choix', classe: 'deux' },
        'rangee-3': { zone: CORPS, ids: ['tirage', 'tire/', 'relance/', 'utilisation/'], piece: 'tires', filet: true },
        'rangee-4': { zone: CORPS, ids: ['talentDeCarriere'], piece: 'options', rubrique: 'Talent de carrière', note: 'un seul', classe: 'deux', filet: true },
      },
      detail: { ruban: { selon: { talentDeCarriere: 'Talent de carrière', 'tire/': 'Talent tiré' } }, ids: ['talentDeCarriere', 'tire/'], piece: 'talent', avec: { talentDeCarriere: ['sorts'], 'tire/': ['utilisation/', 'echange/'] } },
    },
    trappings: {
      choix: {
        'rangee-1': { zone: CORPS, ids: ['bourse'], piece: 'bourse' },
        'rangee-2': { zone: CORPS, piece: 'emplacements', rubrique: 'Au choix', note: 'un seul', classe: 'trois auto' },
        'rangee-3': { zone: CORPS, ids: ['dotations/'], rang: 0, piece: 'dotations', filet: true },
        'rangee-4': { zone: CORPS, ids: ['dotations/'], rang: 1, suite: true, piece: 'dotations', filet: true },
      },
      detail: { ruban: 'Possessions', ids: ['bourse', 'bagage'], piece: 'bagage' },
    },
    details: {
      choix: {
        'rangee-1': { zone: CORPS, ids: ['sexe', 'nom', 'nom-d-emprunt', 'nomDuHeros'], piece: 'nom', rubrique: 'Nom', note: 'tiré ou écrit' },
        'rangee-3': { zone: CORPS, ids: ['physique', 'age', 'taille', 'yeux', 'cheveux'], piece: 'physique', rubrique: 'Physique', note: 'un seul tirage', filet: true },
        'rangee-4': { zone: CORPS, ids: ['reglerLAge', 'reglerLaTaille', 'choixYeux', 'choixSecondeCouleur', 'choixCheveux'], piece: 'liste' },
      },
      detail: { ruban: 'Identité', ids: ['age', 'taille', 'yeux', 'cheveux', 'motivation'], piece: 'identite' },
    },
    presentation: {
      classe: 'serre ident',
      choix: {
        corps: { zone: CORPS, ids: ['nom', 'espece', 'carriere', 'px', 'ohFickleFate', 'carac/'], piece: 'presentation' },
        pied: { zone: CORPS, ids: ['motivation'], piece: 'ecrit' },
      },
      detail: { ruban: { porteur: 'carriere' }, ids: ['nom'], piece: 'presentation' },
    },
  },
};
