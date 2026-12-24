import { SANS_ISSUE } from '../engine/journal.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyEffects } from './combatEffects';
import { nightmareCheck, hasCondition } from '../engine/conditions';
import { testValue } from '../engine/skills';
import type { RNG } from '../engine/dice';
import type { Combatant } from '../engine/types';
import { deFixe } from '../engine/dice.testkit';
import { blessuresSurLeProfil, blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { restRecovery, type RestRoll } from '../engine/rest';
import type { EntreeDuJournal } from '../engine/journal';
import { catalogueDeTest, REGLES_DE_FAIM_ET_SOIF, REGLES_DE_GUERISON, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const catalogueDeCauchemars = (nonCumulable: boolean) => catalogueDeTest({
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'regles.json': [...REGLES_DE_GUERISON, ...REGLES_DE_FAIM_ET_SOIF],
  'skills.json': [{
    type: 'skills', id: 'calme', label: 'Calme', characteristic: 'force-mentale', acces: 'base',
    source: { book: 'livre-de-base', page: 119 },
  }],
  'etats.json': [
    {
      type: 'etats', id: 'extenue', label: 'Exténué', nonCumulable, marqueCouleur: '#6a6a90',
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
    id: 'h', label: 'H', kind: 'heros',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
    wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...p,
  }) as Combatant);

describe('nightmareCheck (LDB 21 l.95)', () => {
  it('Calme Facile +40 raté : exactement le fait de +1 Exténué', () => {
    const { catalogue } = banc.getState();
    const c = hero({ characteristics: { 'force-mentale': 35 } as never });
    const fail: RNG = deFixe(90); // 90 > (35+40=75) → échec
    expect(nightmareCheck(c, testValue(c, { skill: { id: 'calme' } }, undefined, catalogue), fail, SANS_ISSUE, undefined, catalogue))
      .toMatchObject([{ sorte: 'fait', fait: { genre: 'etat', cible: c.id, id: 'extenue', valeur: 1 } }]);
    expect(hasCondition(c, 'extenue', catalogue)).toBe(true);
  });
  it('Calme réussi : aucun fait, pas d’Exténué', () => {
    const { catalogue } = banc.getState();
    const c = hero({ characteristics: { 'force-mentale': 35 } as never });
    const ok: RNG = deFixe(20); // 20 ≤ 75 → réussite
    expect(nightmareCheck(c, testValue(c, { skill: { id: 'calme' } }, undefined, catalogue), ok, SANS_ISSUE, undefined, catalogue)).toEqual([]);
    expect(hasCondition(c, 'extenue', catalogue)).toBe(false);
  });
});

describe('Cauchemar dans le repos en résolution directe', () => {
  it.each([
    { nonCumulable: false, pions: 2 },
    { nonCumulable: true, pions: 1 },
  ])('l’État déclaré nonCumulable=$nonCumulable laisse $pions pion(s)', ({ nonCumulable, pions }) => {
    const catalogue = catalogueDeCauchemars(nonCumulable);
    const dormeur = combattantDeTest({
      kind: 'heros', nightmares: true, characteristics: { 'force-mentale': 35 },
      conditions: [{ id: 'extenue', value: 1 }], hunger: { days: 1, tests: 0, failures: 0 },
    });
    const bilan = { jets: [] as RestRoll[], constats: [] as EntreeDuJournal[] };

    const journal = restRecovery(dormeur, deFixe(90), SANS_ISSUE, [{ jour: 0 }], bilan, catalogue);

    expect(bilan.jets).toMatchObject([{ kind: 'cauchemar', base: 25, target: 65, roll: 90, success: false }]);
    expect(dormeur.conditions.filter((e) => e.id === 'extenue')).toMatchObject([{ value: pions }]);
    const cauchemar = { sorte: 'fait', fait: { genre: 'etat', cible: dormeur.id, id: 'extenue', valeur: pions - 1 } };
    expect(faitsDExtenue(journal), 'au journal').toMatchObject(pions > 1 ? [cauchemar] : []);
    expect(faitsDExtenue(bilan.constats), 'au bilan').toMatchObject(pions > 1 ? [cauchemar] : []);
  });

  it('deux jours de repos nourri effacent les 2 Exténué : leur fait, au journal du premier jour et au bilan (LDB 18 l.296)', () => {
    const { catalogue } = banc.getState();
    const dormeur = combattantDeTest({ kind: 'heros', characteristics: { 'force-mentale': 35 }, conditions: [{ id: 'extenue', value: 2 }], etapeDeRepos: { du: 1 } });
    const bilan = { jets: [] as RestRoll[], constats: [] as EntreeDuJournal[] };
    const journal = restRecovery(dormeur, deFixe(90), SANS_ISSUE, [{ jour: 0 }, { jour: 1 }], bilan, catalogue);
    const dissipe = [{ sorte: 'fait', fait: { genre: 'etat', cible: dormeur.id, id: 'extenue', valeur: -2 } }];
    expect(faitsDExtenue(journal), 'au journal').toMatchObject(dissipe);
    expect(faitsDExtenue(bilan.constats), 'au bilan').toMatchObject(dissipe);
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
