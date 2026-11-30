/**
 * LA TABLE DES SITES DE FIXTURE, posée par le seam des datasets (`poserLeDataset`) pour chaque test d'un fichier : ses
 * rangées, les Activités qui les fouillent et les objets qu'elles donnent, chacun avec ses conséquences. Lustria 84
 * l.9-51 ; Lustria 85 l.27.
 */
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import type { ActivityDef } from '../engine/activities';

/** Les rangées de fixture : le dé de la table livrée (d100) les tire, la dernière ouverte. */
export const RANGEES = {
  /** Une fouille sans Test ni jour. */
  profanee: 'site-fixture-profanee',
  /** Une fouille à Test, d'un jour, avec une bande au 01. */
  ensevelie: 'site-fixture-ensevelie',
  /** La même fouille, répétable, rangée ouverte du haut. */
  vivante: 'site-fixture-vivante',
  /** Une fouille de piste qui rapporte de l'argent. */
  piste: 'site-fixture-piste',
} as const;

export const FOUILLES = {
  sansTest: 'fouille-fixture-sans-test',
  aTest: 'fouille-fixture-a-test',
  aTestRepetable: 'fouille-fixture-repetable',
  dePiste: 'fouille-fixture-de-piste',
} as const;

export const OBJETS = { or: 'objet-fixture-or', stele: 'objet-fixture-stele' } as const;
export const CONSEQUENCES = { or: 'regle-fixture-or', stele: 'regle-fixture-stele' } as const;
/** La règle des défenses et du butin que chaque fouille désigne. */
export const REGLE_DU_SITE = 'regle-fixture-defenses';

const SOURCE = { book: 'lustria', page: 208 } as const;
const PERCEPTION = [{ skill: { id: 'perception' }, difficulty: 'complexe' }] as const;
const ENJEU = { stake: 'Une trouvaille.', stakeForm: 'descripteur' } as const;
const donne = (id: string) => ({ op: 'giveTrapping', objet: { id } }) as const;

const activite = (id: string, champs: Partial<ActivityDef>): ActivityDef => ({
  id, type: 'activities', label: id, icon: 'interface/rechercher', contexts: [], source: SOURCE, rule: { id: REGLE_DU_SITE, type: 'regle' }, ...champs,
} as ActivityDef);

const ACTIVITES: ActivityDef[] = [
  activite(FOUILLES.sansTest, { onSuccess: [donne(OBJETS.or), donne(OBJETS.stele)] }),
  activite(FOUILLES.aTest, { ...ENJEU, tests: [...PERCEPTION], jours: 1, onSuccess: [donne(OBJETS.or)], outcomes: [{ jet: 1, ops: [donne(OBJETS.stele)] }] } as Partial<ActivityDef>),
  activite(FOUILLES.aTestRepetable, { ...ENJEU, tests: [...PERCEPTION], jours: 1, onSuccess: [donne(OBJETS.or)] } as Partial<ActivityDef>),
  activite(FOUILLES.dePiste, { ...ENJEU, tests: [...PERCEPTION], onSuccess: [{ op: 'money', montant: { brass: 12 } }] } as Partial<ActivityDef>),
];

const objet = (id: string, consequence: string) => ({
  id, type: 'trappings', label: id, categorie: 'trapping', subType: { id: 'possessions-diverses' }, enc: 1, availability: null,
  reach: null, loc: null, pa: null, damage: null, qualities: [], price: { gold: 1, silver: 0, brass: 0 }, source: SOURCE,
  consequences: [consequence],
});

/** Pose la table des sites de fixture, ses Activités et ses objets, pour chaque test du fichier. */
export function poserLaTableDesSites(): void {
  poserLeDataset('citesTemples', () => [
    { id: RANGEES.profanee, min: 1, max: 25, label: 'Profanée', fouilles: [FOUILLES.sansTest] },
    { id: RANGEES.ensevelie, min: 26, max: 50, label: 'Ensevelie', fouilles: [FOUILLES.aTest] },
    { id: RANGEES.piste, min: 51, max: 75, label: 'Piste', fouilles: [FOUILLES.dePiste], surPiste: true },
    { id: RANGEES.vivante, min: 76, max: null, label: 'Vivante', fouilles: [FOUILLES.aTestRepetable], repetable: true },
  ] as never);
  poserLeDataset('activities', (livre) => [...livre, ...ACTIVITES]);
  poserLeDataset('trappings', (livre) => [...livre, objet(OBJETS.or, CONSEQUENCES.or), objet(OBJETS.stele, CONSEQUENCES.stele)] as typeof livre);
}
