/**
 * La chute, un fait (#4574, #6952) : l'Effet `fall` ne dit rien à l'ouverture de ses dés ; à la pose du dé de Dégâts,
 * le journal du tombant est EXACTEMENT le fait `chute`, puis la perte et l'État qu'elle pose. LDB 15 l.80, l.84
 */
import { describe, it, expect } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc } from './banc.testkit';
import { runFlow } from './effets/effets';
import { catalogueDeTest, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { CHUTE_DE_TEST } from '../engine/chute.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { nomDe } from '../engine/nom';
import { SOURCE_DE_CHUTE } from '../engine/movement';
import { dePoseDe } from '../engine/journal.testkit';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { COND } from '../engine/etatsNommes';

const source = { book: 'livre-de-base', page: 166 };
const catalogue = catalogueDeTest({
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'regles.json': [CHUTE_DE_TEST],
  'etats.json': [{ id: COND.aTerre, type: 'etats', label: 'Au sol (fixture)', desc: 'État du test.', marqueCouleur: '#ffffff', source }],
});

describe('l’Effet `fall` dit la chute par son fait (LDB 15 l.80, l.84)', () => {
  it('4 m, dé de Dégâts posé à 5 : aucune entrée à l’ouverture, puis la chute, la perte et l’À Terre', () => {
    const banc = ouvrirLeBanc({ catalogue });
    const h = combattantDeTest({
      id: 'h1', label: 'Hardi', camp: 'groupe', conditions: [], activeEffects: [], advantage: elanFixe(0), wounds: blessuresDeBase(200),
      characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
      armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    });
    banc.setState({ battle: null, pendingCascade: null, suspendedCascades: [], journal: [], party: [h] });
    const entrees = capterLesEntrees(banc);
    runFlow(banc.getState, banc.setState, { kind: 'effet', effet: { type: 'fall', target: 'groupe', metres: 4 } } as unknown as Flow);
    expect(entrees, 'l’ouverture des dés ne dit rien').toEqual([]);
    const avant = banc.getState().party[0].wounds.current;
    banc.getState().jetImposerLeResultat('cascadeTirage', 5, banc.getState().pendingCascade!.participants[0].id);
    banc.getState().jetValider('cascade');
    const perte = banc.getState().party[0].wounds.current - avant;
    const H = { cible: 'h1', camp: 'groupe' } as const;
    const E = (fait: object) => ({ sorte: 'fait', fait, nom: nomDe(h) });
    expect(entrees).toEqual([
      dePoseDe(nomDe(h), 5, { n: 1, sides: 10 }),
      E({ genre: 'chute', ...H, valeur: 4 }),
      E({ genre: 'blessures', ...H, valeur: perte, mitigation: { pa: 'ignores', be: 'deduit' } }),
      { ...E({ genre: 'etat', ...H, id: COND.aTerre, valeur: 1 }), source: { entite: SOURCE_DE_CHUTE } },
    ]);
  });
});
