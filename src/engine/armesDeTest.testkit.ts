import { REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

type Qualite = NonNullable<LivreDeTest['qualities.json']>[number];
type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
type Competence = NonNullable<LivreDeTest['skills.json']>[number];
type Regle = NonNullable<LivreDeTest['reglesOptionnelles.json']>[number];
type Etat = NonNullable<LivreDeTest['etats.json']>[number];

const SOURCE = { book: 'livre-de-base', page: 298 } as const;

const qualite = (id: string, label: string, polarite: Qualite['polarite'], mecanique: Partial<Qualite> = {}): Qualite =>
  ({ id, type: 'qualities', label, polarite, subType: 'arme', desc: 'Qualité de la fixture.', source: SOURCE, ...mecanique });

/** Les Atouts et Défauts d'arme réduits à la mécanique que lit `qualities/dispatch`. LDB 62 l.227-329 */
export const QUALITES_D_ARME: readonly Qualite[] = [
  qualite('a-enroulement', 'À Enroulement', 'atout', { passive: [{ op: 'weaponRollMod', phase: 'paradeAdverse', drMod: -1 }] }),
  qualite('a-repetition', 'À Répétition', 'atout', { capabilities: { magazine: true } }),
  qualite('assommante', 'Assommante', 'atout'),
  qualite('defensive', 'Défensive', 'atout', { capabilities: { bonusDOpposition: 1 } }),
  qualite('devastatrice', 'Dévastatrice', 'atout', { passive: [{ op: 'weaponDamageMod', mode: 'maxUnits' }] }),
  qualite('empaleuse', 'Empaleuse', 'atout', { passive: [{ op: 'critOnRoll', mod: 10, equals: 0 }] }),
  qualite('immobilisante', 'Immobilisante', 'atout'),
  qualite('percutante', 'Percutante', 'atout', { passive: [{ op: 'weaponDamageMod', plusUnits: true }] }),
  qualite('perturbante', 'Perturbante', 'atout', { capabilities: { pushback: true } }),
  qualite('piege-lame', 'Piège-lame', 'atout', { capabilities: { piegeALame: 'opposeDeForce' } }),
  qualite('pointue', 'Pointue', 'atout', { passive: [{ op: 'weaponRollMod', phase: 'attaqueReussie', drMod: 1 }] }),
  qualite('precise', 'Précise', 'atout', { passive: [{ op: 'weaponRollMod', phase: 'attaque', flatMod: 10 }] }),
  qualite('protectrice', 'Protectrice', 'atout', { capabilities: { parryAP: true } }),
  qualite('rapide', 'Rapide', 'atout', { capabilities: { fastStrike: true } }),
  qualite('taillade', 'Taillade', 'atout', { indice: { label: 'Indice' } }),
  qualite('dangereuse', 'Dangereuse', 'defaut', { capabilities: { fumbleOn9: true } }),
  qualite('epuisante', 'Épuisante', 'defaut', { passive: [{ op: 'weaponDamageMod', chargeGated: true }] }),
  qualite('imprecise', 'Imprécise', 'defaut', { passive: [{ op: 'weaponRollMod', phase: 'attaque', drMod: -1 }], capabilities: { beats: ['precise'] } }),
  qualite('inoffensive', 'Inoffensive', 'defaut', { passive: [{ op: 'weaponDamageMod', negateAtouts: true, armureDoublee: true, sansMinimumDeBlessure: true }] }),
  qualite('lente', 'Lente', 'defaut', { passive: [{ op: 'weaponRollMod', phase: 'defenseAdverse', drMod: 1 }], capabilities: { slowStrike: true, beats: ['rapide'] } }),
  qualite('recharge', 'Recharge', 'defaut'),
];

/** Le profil de l'Arme improvisée que lit `improvisedProfile`. LDB 62 l.31 */
export const ARME_IMPROVISEE: Objet = {
  id: 'arme-improvisee', type: 'trappings', label: 'Arme improvisée', accord: 'feminin', categorie: 'melee', subType: { id: 'base' },
  damage: { plusBF: true, flat: 1 }, qualities: [{ id: 'inoffensive' }], reach: 'Variable', improvised: true,
  availability: null, price: null, source: { book: 'livre-de-base', page: 294 },
};

/** La Compétence de Corps à corps, dont les Spés sont les Groupes d'armes de mêlée. */
export const CORPS_A_CORPS: Competence = {
  id: 'corps-a-corps', type: 'skills', label: 'Corps à corps', characteristic: 'capacite-de-combat', acces: 'base',
  specsSource: 'weaponGroupsMelee', source: { book: 'livre-de-base', page: 121 },
};

/** La règle optionnelle des profils d'armes d'Aux Armes. AA 48 l.53-67 */
export const REGLE_AA_ARMEMENT: Regle = {
  type: 'reglesOptionnelles', id: 'combat-aa-armement', label: 'Profils d’armes (Aux Armes)', citation: 'AA 48 l.53-67',
  group: 'Combat', kind: 'flag', default: false,
};

/** Les plafonds des Difficultés combinées, les Difficultés extrêmes éteintes. LDB 14 l.93 ; EDO 81 l.57 */
export const PLAFONDS_DE_DIFFICULTE: readonly Regle[] = [
  { type: 'reglesOptionnelles', id: 'combat-plafond-malus-difficulte', label: 'Plafond des malus de Difficulté', citation: 'LDB 14 l.93', group: 'Combat', kind: 'param', default: 30, min: 0, max: 100 },
  { type: 'reglesOptionnelles', id: 'combat-plafond-bonus-difficulte', label: 'Plafond des bonus de Difficulté', citation: 'LDB 14 l.93', group: 'Combat', kind: 'param', default: 60, min: 0, max: 100 },
  { type: 'reglesOptionnelles', id: 'difficultes-extremes', label: 'Difficultés extrêmes', citation: 'EDO 81 l.55-64', group: 'Tests', kind: 'flag', default: false, coeur: '4e' },
];

/** Les règles optionnelles qu'une passe d'armes lit, au-delà de celles de tout jet. LDB 14 l.93 ; LDB 62 l.170 ; CRB 036 l.195 */
export const REGLES_DU_COMBAT: readonly Regle[] = [
  ...REGLES_DES_FLUX,
  ...PLAFONDS_DE_DIFFICULTE,
  { type: 'reglesOptionnelles', id: 'combat-longueur-arme', label: 'Longueur d’arme', citation: 'LDB 62 l.170', group: 'Combat', kind: 'flag', default: false, coeur: '4e' },
  { type: 'reglesOptionnelles', id: 'combat-charme', label: 'Charme en combat', citation: 'LDB 09 l.103', maison: 'fixture', group: 'Combat', kind: 'flag', default: true, coeur: '4e' },
  { type: 'reglesOptionnelles', id: 'encercle-seuil', label: 'Seuil de l’Encerclé', citation: 'CRB 036 l.195', maison: 'fixture', group: 'Combat', kind: 'param', default: 3, min: 2, max: 8, coeur: '5e' },
  { type: 'reglesOptionnelles', id: 'encercle-seuil-espace-clos', label: 'Seuil de l’Encerclé en espace clos', citation: 'CRB 036 l.195', maison: 'fixture', group: 'Combat', kind: 'param', default: 2, min: 1, max: 8, coeur: '5e' },
];

/** Les États qu'une passe d'armes consulte sur ses combattants. */
export const ETATS_DU_COMBAT: readonly Etat[] = [
  { id: 'inconscient', type: 'etats', label: 'Inconscient', marqueCouleur: '#6a6a90', source: SOURCE },
];

/** Une table de localisation humanoïde réduite à la Tête et au Corps. */
export const LOCALISATION_DU_COMBAT: NonNullable<LivreDeTest['localisation.json']> = {
  type: 'localisation', id: 'localisation', label: 'Localisations de test',
  shapes: { humanoide: [{ min: 1, max: 9, localisation: 'tete' }, { min: 10, max: 100, localisation: 'corps' }] },
};
