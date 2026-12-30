/**
 * Les PORTEURS de passifs d'un combattant, branche par branche du collecteur (`trauma.ts › passiveMods`) :
 * chacun pose sur le combattant, dans le champ qu'il nomme, soit une liste `passive` propre à l'instance, soit
 * l'instance d'une entrée de catalogue (Trait, État, État psychologique, symptôme, talent) que déclare
 * `livreDesPorteurs`.
 */
import { projeterLesEtats } from './conditions';
import type { OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant } from './types';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { poserLInventaire } from './items/pose';

/** Id de l'entrée de catalogue et de l'instance qui la porte. */
export const ID_DE_PORTEUR = 'porteur-de-test';

/** Le dataset de l'entrée qui porte la liste `passive` d'un porteur à entrée de catalogue. */
export type CleDuPorteur = 'traits' | 'etats' | 'psychologies' | 'symptoms' | 'talents';

/** Le dataset de l'entrée que pose le porteur du champ, pour un porteur à entrée de catalogue. */
export const CLE_PAR_CHAMP: Partial<Record<keyof Combatant, CleDuPorteur>> = {
  liveTraits: 'traits', conditions: 'etats', psychState: 'psychologies', diseases: 'symptoms', talents: 'talents',
};

/** Les champs propres à l'entrée d'un porteur : la Psychologie ciblée, que son instance pose active (`isPsychAfflictionActive`). */
export const CHAMPS_DE_L_ENTREE: Partial<Record<CleDuPorteur, Record<string, unknown>>> = { psychologies: { targets: ['groupe', 'individu'] } };

/** Un porteur : son nom, le champ du combattant qu'il écrit, et sa pose de `passive` (mute `c`). */
export type Porteur = readonly [nom: string, champ: keyof Combatant, poser: (c: Combatant, passive: OpPassive[]) => void];

/** Chaque porteur du collecteur ; un porteur à entrée de catalogue pose l'instance, sa liste vit dans l'entrée. */
export const PORTEURS_DU_CATALOGUE: readonly Porteur[] = [
  ['mutation', 'mutations', (c, passive) => { c.mutations = [{ id: ID_DE_PORTEUR, label: 'Mutation de test', passive } as never]; }],
  ['objet porté', 'items', (c, passive) => { poserLInventaire(c, [{ uid: 'o1', trappingId: ID_DE_PORTEUR, label: 'Objet de test', equipped: true, qualities: [], passive } as never]); }],
  ['séquelle', 'traumas', (c, passive) => { c.traumas = [{ label: 'Séquelle de test', location: 'corps', ops: passive } as never]; }],
  ['effet actif', 'activeEffects', (c, passive) => { c.activeEffects = [{ label: 'Effet de test', bonus: 0, duration: { scale: 'permanent' }, passive }]; }],
  ['Trait appliqué', 'liveTraits', (c) => { c.liveTraits = [{ id: ID_DE_PORTEUR } as never]; }],
  ['État', 'conditions', (c) => { projeterLesEtats(c, [{ id: ID_DE_PORTEUR, value: 1 } as never]); }],
  ['État psychologique', 'psychState', (c) => { c.psychState = [{ type: ID_DE_PORTEUR, active: true } as never]; }],
  ['symptôme', 'diseases', (c) => { c.diseases = [{ id: 'maladie-de-test', phase: 'active', symptoms: [{ symptom: ID_DE_PORTEUR }] } as never]; }],
  ['talent', 'talents', (c) => { c.talents = [{ talentId: ID_DE_PORTEUR, times: 1 }]; }],
];

/** La liste `passive` que toute entrée de catalogue déclare : celle de la famille fermée (`etats.json`). */
export type PassifDeCatalogue = NonNullable<NonNullable<LivreDeTest['etats.json']>[number]['passive']>;

const source = { book: 'livre-de-base', page: 1 } as const;

/** Le livre où chaque porteur à entrée de catalogue déclare `passive` sous `ID_DE_PORTEUR`. */
export const livreDesPorteurs = (passive: PassifDeCatalogue) => {
  const entree = { id: ID_DE_PORTEUR, label: 'Porteur de test', source, passive };
  return {
    'traits.json': [{ ...entree, type: 'traits' }],
    'etats.json': [{ ...entree, type: 'etats', marqueCouleur: '#808080' }],
    'psychology.json': [{ ...entree, ...CHAMPS_DE_L_ENTREE.psychologies, type: 'psychology', marqueCouleur: '#808080', rendu: null }],
    'symptoms.json': [{ ...entree, type: 'symptoms' }],
    'talents.json': [{ ...entree, type: 'talents', max: 1, test: null }],
  } satisfies LivreDeTest;
};
