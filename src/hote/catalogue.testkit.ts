/**
 * La remise de la bibliothèque de l'hôte (`src/hote/catalogue.ts`, #5081) pour les suites : une écriture confirmée du
 * Compendium (`confirmerLaTransaction`) la remplace, et `resetData` ne la remet pas.
 */
import { bibliothequeDeLHote, remplacerLaBibliotheque } from './catalogue';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { resetData } from '../data/overrides';
import type { Livre, Modifications } from '../data/schemas/catalogue/composition';

/** La bibliothèque de l'hôte remise à `BIBLIOTHEQUE`. */
export function remettreLaBibliotheque(): void {
  remplacerLaBibliotheque(BIBLIOTHEQUE);
}

/** La base vivante et la bibliothèque de l'hôte remises au départ, après un test qui confirme une écriture du
 *  Compendium. */
export function remettreLaDonnee(): void {
  resetData();
  remettreLaBibliotheque();
}

/** Le Groupe de fixture que modifient les suites de la composition d'un jeu (#5232). */
export const GROUPE_A_MODIFIER = 'groupe-a-modifier-de-la-composition';

/** La bibliothèque de l'hôte : `BIBLIOTHEQUE` et le Groupe de fixture `GROUPE_A_MODIFIER`, qu'une suite remet par
 *  `remettreLaBibliotheque`. */
export function poserLeGroupeAModifier(): void {
  remplacerLaBibliotheque({
    ...BIBLIOTHEQUE,
    'weaponGroups.json': [
      ...(BIBLIOTHEQUE['weaponGroups.json'] as readonly unknown[]),
      { id: GROUPE_A_MODIFIER, type: 'weaponGroups', label: 'Groupe à modifier', kind: 'inventory', source: { book: 'livre-de-base', page: 1 } },
    ],
  });
}

/** Les modifications qui renomment le Groupe de fixture en `label`, un objet neuf à chaque appel. */
export const renommerLeGroupe = (label: string): Modifications => ({ weaponGroups: { [GROUPE_A_MODIFIER]: { label } } });

/** Le Groupe de fixture qu'ajoute `LIVRE_A_UN_GROUPE` (#5218). */
export const GROUPE_DU_LIVRE = 'groupe-du-livre-de-la-composition';

/** Le livre d'un jeu de fixture : le Groupe `GROUPE_DU_LIVRE`, ajouté à la bibliothèque de l'hôte (#5218). */
export const LIVRE_A_UN_GROUPE: Livre = {
  'weaponGroups.json': [{ id: GROUPE_DU_LIVRE, type: 'weaponGroups', label: 'Groupe du livre', kind: 'inventory', source: { book: 'livre-de-base', page: 1 } }],
};

/** Le plan de carrière, l'État et le Groupe de fixture qu'ajoute `LIVRE_D_UN_HEROS` (MyEdO/game#5081). */
export const PLAN_DU_LIVRE = 'plan-du-livre-de-la-composition';
export const ETAT_DU_LIVRE = 'etat-du-livre-de-la-composition';
export const GROUPE_PSY_DU_LIVRE = 'groupe-psy-du-livre-de-la-composition';

/** Le livre d'un jeu de fixture : le plan de carrière `PLAN_DU_LIVRE`, copie du premier plan de `BIBLIOTHEQUE`, l'État
 *  `ETAT_DU_LIVRE` et le Groupe `GROUPE_PSY_DU_LIVRE`, Cible possible d'un Trait psychologique (MyEdO/game#5081). */
export const LIVRE_D_UN_HEROS: Livre = {
  'plans-de-carriere.json': [{ ...(BIBLIOTHEQUE['plans-de-carriere.json'] as readonly object[])[0], id: PLAN_DU_LIVRE }],
  'etats.json': [{ id: ETAT_DU_LIVRE, type: 'etats', label: 'État du livre', desc: 'État de fixture.', source: { book: 'livre-de-base', page: 1 }, marqueCouleur: '#2a5a90' }],
  'groups.json': [{ id: GROUPE_PSY_DU_LIVRE, type: 'groups', label: 'Groupe du livre' }],
};

/** L'espèce de fixture qu'ajoute `livreDUneEspece`, et le livre du projet qui la source (MyEdO/game#5218). */
export const ESPECE_DU_LIVRE = 'espece-du-livre-de-la-composition';
const LIVRE_DU_PROJET = 'livre-du-projet-de-la-composition';
/** Les Caractéristiques de base de l'espèce de fixture : 20 partout. */
export const CARACTERISTIQUES_DU_LIVRE = { 'capacite-de-combat': 20, 'capacite-de-tir': 20, force: 20, endurance: 20, initiative: 20, agilite: 20,
  dexterite: 20, intelligence: 20, 'force-mentale': 20, sociabilite: 20 };

/** Le livre d'un jeu de fixture : son entrée `books`, et l'espèce `ESPECE_DU_LIVRE` de Caractéristiques de base
 *  `baseChar`, jouable sous les deux procédures de création, ses cinq compétences d'espèce du CRB prises à
 *  `BIBLIOTHEQUE` (MyEdO/game#5218). */
export const livreDUneEspece = (baseChar: Readonly<Record<keyof typeof CARACTERISTIQUES_DU_LIVRE, number | null>>): Livre => ({
  'books.json': [{ id: LIVRE_DU_PROJET, type: 'books', label: 'Livre du projet', abbr: 'LDP', language: null, folder: null, sansFolio: true }],
  'species.json': [{
    id: ESPECE_DU_LIVRE, type: 'species', label: 'Espèce du livre', source: { book: LIVRE_DU_PROJET }, family: 'Test', refChar: 'humain',
    refCareer: 'humain', movement: 4, fate: { fate: 0, resilience: 0, extra: 0 }, skills: [], talents: [], grantGroups: [], baseChar,
  }],
  'especesCrb.json': [{
    id: ESPECE_DU_LIVRE, type: 'especesCrb', label: 'Espèce du livre', source: { book: LIVRE_DU_PROJET }, movement: 4, fate: 0, fortune: 0,
    baseChar, langues: [], skills: ['soin-aux-animaux', 'charme', 'calme', 'evaluation', 'ragot'].map((id) => ({ id })), talents: [],
  }],
});

/** `livreDUneEspece` aux Caractéristiques de base `CARACTERISTIQUES_DU_LIVRE`. */
export const LIVRE_D_UNE_ESPECE: Livre = livreDUneEspece(CARACTERISTIQUES_DU_LIVRE);

/** La couleur de fixture que modifient les suites de la composition d'un jeu servie par le pont (`catalogues`,
 *  `nuancier`) (#5232). */
export const COULEUR_A_MODIFIER = 'couleur-a-modifier-de-la-composition';

/** La bibliothèque de l'hôte, augmentée de la couleur de fixture `COULEUR_A_MODIFIER`, qu'une suite remet par
 *  `remettreLaBibliotheque`. */
export function poserLaCouleurAModifier(): void {
  const bibliotheque = bibliothequeDeLHote();
  remplacerLaBibliotheque({
    ...bibliotheque,
    'materials.json': [
      ...(bibliotheque['materials.json'] as readonly unknown[]),
      { id: COULEUR_A_MODIFIER, type: 'materials', label: 'Couleur à modifier', domain: 'couleur', color: '#123456' },
    ],
  });
}

/** Les modifications qui renomment la couleur de fixture en `label`, un objet neuf à chaque appel. */
export const renommerLaCouleur = (label: string): Modifications => ({ materials: { [COULEUR_A_MODIFIER]: { label } } });

/** L'espèce, la carrière et le plan de carrière de fixture qu'ajoute `LIVRE_D_UNE_RECRUE` (MyEdO/game#5849). */
export const ESPECE_DE_LA_RECRUE = 'espece-de-la-recrue-du-livre';
export const CARRIERE_DE_LA_RECRUE = 'carriere-de-la-recrue-du-livre';
export const PLAN_DE_LA_RECRUE = 'plan-de-la-recrue-du-livre';
const COLONNE_DE_LA_RECRUE = 'colonne-de-la-recrue-du-livre';
const SOURCE_DE_LA_RECRUE = { book: 'livre-de-base', page: 1 } as const;
const COMPETENCES_DE_LA_RECRUE = (['athletisme', 'calme', 'escalade', 'esquive', 'resistance', 'intuition', 'perception', 'charme'] as const).map((id) => ({ id }));
const TALENTS_DE_LA_RECRUE = (['guerrier-ne', 'infatigable', 'maitrise-des-des', 'tireur-de-precision'] as const).map((id) => ({ id }));

/** Le livre littéral (`as const`) d'un jeu de fixture : l'espèce `ESPECE_DE_LA_RECRUE`, dont la colonne de carrières
 *  n'offre que `CARRIERE_DE_LA_RECRUE`, ses quatre niveaux, et le plan `PLAN_DE_LA_RECRUE` qui la vise, compétences et
 *  talents pris à `BIBLIOTHEQUE` : ses ids typent les profils de compagnie de son jeu
 *  (`JeuOuvert<typeof LIVRE_D_UNE_RECRUE>`, MyEdO/game#5849). */
export const LIVRE_D_UNE_RECRUE = {
  'carrieres-aleatoires.json': [{
    id: COLONNE_DE_LA_RECRUE, type: 'carrieres-aleatoires', kind: 'colonne', label: 'Colonne de la recrue', source: SOURCE_DE_LA_RECRUE,
    die: { n: 1, sides: 1 }, entries: [{ id: CARRIERE_DE_LA_RECRUE, min: 1, max: 1 }],
  }],
  'careers.json': [{
    id: CARRIERE_DE_LA_RECRUE, type: 'careers', label: 'Carrière de la recrue', desc: 'Carrière de fixture.', class: { id: 'citadins' }, source: SOURCE_DE_LA_RECRUE,
  }],
  'careerLevels.json': ([
    [1, ['capacite-de-combat', 'endurance', 'force-mentale']], [2, ['capacite-de-tir']], [3, ['initiative']], [4, ['sociabilite']],
  ] as const).map(([level, characteristics]) => ({
    id: `${CARRIERE_DE_LA_RECRUE}-${level}`, type: 'careerLevels', label: `Niveau ${level} de la recrue`, source: SOURCE_DE_LA_RECRUE,
    career: { id: CARRIERE_DE_LA_RECRUE }, level, skills: level === 1 ? COMPETENCES_DE_LA_RECRUE : [], talents: level === 1 ? TALENTS_DE_LA_RECRUE : [],
    characteristics, status: { tier: 'argent', standing: level }, trappings: [],
  } as const)),
  'species.json': [{
    id: ESPECE_DE_LA_RECRUE, type: 'species', label: 'Espèce de la recrue', source: SOURCE_DE_LA_RECRUE, family: 'Test', refChar: 'humain',
    refCareer: COLONNE_DE_LA_RECRUE, movement: 4, fate: { fate: 0, resilience: 0, extra: 0 }, talents: [], grantGroups: [],
    skills: [{ id: 'calme' }, { id: 'charme' }, { id: 'commandement' }, { id: 'evaluation' }, { id: 'marchandage' }, { id: 'ragot' }],
    baseChar: CARACTERISTIQUES_DU_LIVRE,
  }],
  'plans-de-carriere.json': [{
    id: PLAN_DE_LA_RECRUE, type: 'plans-de-carriere', label: 'Plan de la recrue', maison: 'plan de test', carriere: { id: CARRIERE_DE_LA_RECRUE },
    talents: {}, competences: {}, caracteristiques: { 1: ['endurance'] }, equipement: {},
  }],
} as const satisfies Livre;
