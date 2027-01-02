import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyEffects } from './effets/effets';
import { stacks } from '../engine/pionsDEtat';
import type { Combatant } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { applyRecoveryDay } from '../engine/rest';
import type { EntreeDuJournal } from '../engine/journal';
import {
  catalogueDeTest,
  REGLES_DE_FAIM_ET_SOIF,
  REGLES_DE_GUERISON,
  REGLES_DES_FLUX,
  SOURCE_DE_TEST,
  testNommeDeTest,
} from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { cascadeDeTest } from './cascade.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { fixtureText } from '../i18n/fixtureText';

const catalogueDeCauchemars = (nonCumulable: boolean) => catalogueDeTest({
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'regles.json': [...REGLES_DE_GUERISON, ...REGLES_DE_FAIM_ET_SOIF, { id: 'trauma', type: 'regles', label: 'Trauma', desc: 'Trauma de fixture.', source: SOURCE_DE_TEST, tests: [testNommeDeTest('cauchemars', 'calme', 'facile')] }],
  'skills.json': [{
    type: 'skills', id: 'calme', label: 'Calme', characteristic: 'force-mentale', acces: 'base',
    source: { book: 'livre-de-base', page: 119 },
  }],
  'etats.json': [
    {
      type: 'etats', id: 'extenue', label: 'Exténué', nonCumulable, renduParLeRepos: true, marqueCouleur: '#6a6a90',
      source: { book: 'livre-de-base', page: 168 }, passive: [{ op: 'testMod', amount: -10 }],
    },
    ...['hemorragique', 'empoisonne', 'a-terre', 'munition-logee'].map((id) => ({
      type: 'etats' as const, id, label: id, marqueCouleur: '#6a6a90', source: { book: 'livre-de-base', page: 168 },
    })),
  ],
});

const catalogueDeLaSuite = catalogueDeCauchemars(false);
/** Les faits d'Exténué de `a`. */
const faitsDExtenue = (a: readonly EntreeDuJournal[]) => a.filter((e) => e.sorte === 'fait' && e.fait.genre === 'etat' && e.fait.id === 'extenue');
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDeLaSuite }); });

const hero = (p: Partial<Combatant>): Combatant =>
  (blessuresSurLeProfil({
    id: 'h', label: 'H', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
    wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...p,
  }) as Combatant);

describe('Cauchemar de la nuit (LDB 21 l.95)', () => {
  /** La bande de cauchemar de `h`, son Calme lu sur `reussi`, validée : les faits d'Exténué qu'elle verse au journal. */
  const cauchemar = (h: Combatant, reussi: boolean) => {
    banc.setState({ party: [h], journal: [], pendingCascade: cascadeDeTest([
      { id: 'bande-cauchemar', kind: 'cauchemar', label: fixtureText('Cauchemars'), aggregate: 'none',
        participants: [{ difficulty: 'facile', teste: { skill: { id: 'calme' } }, id: h.id, interactive: true, label: 'Calme', base: 35, target: 75,
          result: { roll: reussi ? 20 : 90, target: 75, sl: drFixe(reussi ? 5 : -2), success: verdictFixe(reussi) } }] },
    ], { title: fixtureText('Nuit'), purpose: 'night' }) });
    banc.getState().jetValider('cascade');
    return faitsDExtenue(banc.getState().journal);
  };

  it.each([
    { cas: 'raté', nonCumulable: false, reussi: false, pions: 2 },
    { cas: 'raté, État non cumulable', nonCumulable: true, reussi: false, pions: 1 },
    { cas: 'réussi', nonCumulable: false, reussi: true, pions: 1 },
  ])('$cas, déjà Exténué : $pions pion(s), et le fait de ce qui est gagné', ({ nonCumulable, reussi, pions }) => {
    banc = ouvrirLeBanc({ catalogue: catalogueDeCauchemars(nonCumulable) });
    const h = hero({ conditions: [{ id: 'extenue', value: 1 }] });
    expect(cauchemar(h, reussi)).toMatchObject(pions > 1 ? [{ fait: { genre: 'etat', cible: h.id, id: 'extenue', valeur: 1 } }] : []);
    expect(stacks(banc.getState().party[0]!, 'extenue', banc.getState().catalogue)).toBe(pions);
  });

  it('un jour de repos nourri efface les 2 Exténué, en un fait (LDB 18 l.294)', () => {
    const applique: EntreeDuJournal[] = [];
    const h = hero({ conditions: [{ id: 'extenue', value: 2 }] });
    applyRecoveryDay(h, null, applique, banc.getState().catalogue);
    expect(faitsDExtenue(applique)).toMatchObject([{ fait: { genre: 'etat', cible: h.id, id: 'extenue', valeur: -2 } }]);
  });
});

describe('Effet inflictNightmares (éditeur)', () => {
  it('pose le trauma « Cauchemars » sur le héros visé (défaut : le premier)', () => {
    const a = hero({ id: 'a' });
    const b = hero({ id: 'b' });
    banc.setState({ party: [a, b] });
    applyEffects(banc.getState, banc.setState, [{ type: 'inflictNightmares', heroId: 'b' }]);
    expect(banc.getState().party.find((h) => h.id === 'b')!.nightmares).toBe(true);
    expect(banc.getState().party.find((h) => h.id === 'a')!.nightmares).toBeUndefined();
  });
});
