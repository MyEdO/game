/**
 * Une fiche de héros en donnée (`ficheDeHerosSchema`) pour les suites du personnage créé façon PJ (#5704) : une halfling
 * Herboriste 1 à Magie mineure, sans sort imprimé ; ses possessions à compte fixe et une à quantité aux dés.
 */
import type { FicheDeHerosEcrite } from './ficheDeHeros';

export const FICHE_DE_HEROS_DE_TEST: FicheDeHerosEcrite = {
  species: { id: 'halflings' },
  carrieres: { herboriste: 1 },
  initiales: { 'capacite-de-combat': 23, 'capacite-de-tir': 43, force: 21, endurance: 22, initiative: 25, agilite: 32, dexterite: 42, intelligence: 30, 'force-mentale': 54, sociabilite: 40 },
  charAdvances: { initiative: 5 },
  skills: [{ id: 'perception', advances: 10 }, { id: 'metier', spec: 'herboriste', advances: 10 }],
  talents: [{ id: 'magie-mineure' }, { id: 'petit' }, { id: 'vision-nocturne' }],
  trappings: [{ id: 'dague' }, { id: 'fronde' }, { texte: 'Herbes séchées', count: { fixed: 2 } }, { id: 'bougie', count: { roll: { n: 1, sides: 3 } } }],
  spells: [],
  fate: 2,
  resilience: 3,
};
