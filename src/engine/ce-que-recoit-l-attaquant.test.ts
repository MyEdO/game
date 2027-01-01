/**
 * Ce que l'attaquant reçoit contre le porteur (`incomingAttackMod`), lu une fois par `attackModifiers` : en DR, les
 * États s'additionnent et une rangée ne compte qu'une fois avec le couvert de la cible ; en Avantage, une source au plus
 * entre États, sauf contre l'attaquant qui porte l'État exclu ; en pourcentage, le meilleur État et chaque trait.
 * CRB 036 l.153, l.159, l.163 ; CRB 042 l.13, l.61, l.109 ; LDB 16 l.13 ; LDB 85 l.257
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { attackModifiers } from './modificateursDAttaque';
import { poserLEtat } from './poseDesEtats';
import { combattantDeTest } from './combattantDeTest.testkit';
import type { Coeur } from './modeleDeProgression';
import { sommeDesModificateursDR, type Combatant, type LigneDeModificateur, type Weapon } from './types';

const etat = (id: string, passive: object[]) => ({ id, type: 'etats' as const, label: id, desc: id, marqueCouleur: '#606060', nonCumulable: true, passive });
const trait = (id: string, passive: object[]) => ({ id, type: 'traits' as const, label: id, desc: id, passive });
const sous = (coeur: Coeur): Catalogue => catalogueAvec({
  'etats.json': [
    etat('empetre-de-fixture', [{ op: 'incomingAttackMod', mode: 'melee', amount: 1, unite: 'dr' }]),
    etat('surpris-de-fixture', [{ op: 'incomingAttackMod', mode: 'melee', amount: 2, unite: 'dr' }]),
    etat('a-terre-de-fixture', [{ op: 'incomingAttackMod', mode: 'distance', amount: -1, unite: 'dr', rangee: 'couvert' },
      { op: 'incomingAttackMod', mode: 'melee', amount: 1, unite: 'avantage' }]),
    etat('aveugle-de-fixture', [{ op: 'incomingAttackMod', mode: 'melee', amount: 1, unite: 'avantage', saufAttaquant: { id: 'aveugle-de-fixture' } }]),
    etat('a-terre-4e-de-fixture', [{ op: 'incomingAttackMod', mode: 'melee', amount: 20 }]),
  ].map((e) => ({ ...e, source: sourceDuCoeur(coeur) })),
  'traits.json': [{ ...trait('parasite-de-fixture', [{ op: 'incomingAttackMod', mode: 'melee', amount: -10 }]), source: sourceDuCoeur(coeur) }],
} as never, { regles: {}, coeur });

const EPEE: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [] } as unknown as Weapon;
const ARC: Weapon = { ...EPEE, label: 'Arc', type: 'distance' } as Weapon;
const COUVERT: LigneDeModificateur = { label: 'Couvert', famille: 'circonstance', ref: { category: 'regles', id: 'cible-sous-couverture' }, dr: -1 };

function cible(cat: Catalogue, etats: string[], over: Partial<Combatant> = {}): Combatant {
  const c = combattantDeTest({ id: 'cible', ...over });
  for (const id of etats) poserLEtat(c, id, 1, cat, { auteur: null });
  return c;
}
const deLaCible = (lignes: readonly { ref?: { id: string } }[], ids: string[]) => lignes.filter((l) => l.ref && ids.includes(l.ref.id));

describe('au cœur 5e', () => {
  const cat = sous('5e');
  const attaquant = combattantDeTest({ id: 'attaquant' });
  it('Empêtré (+1 DR) et Surpris (+2 DR) : +3 DR à l’attaque de mêlée', () => {
    const m = attackModifiers(attaquant, cible(cat, ['empetre-de-fixture', 'surpris-de-fixture']), EPEE, { kind: 'melee' }, cat);
    expect(sommeDesModificateursDR(deLaCible(m.modsDR, ['empetre-de-fixture', 'surpris-de-fixture']) as never)).toBe(3);
  });
  it('à couvert et À terre au tir : −1 DR une fois ; À terre seul : −1 DR', () => {
    const t = cible(cat, ['a-terre-de-fixture']);
    expect(sommeDesModificateursDR(attackModifiers(attaquant, t, ARC, { kind: 'distance', env: [COUVERT] }, cat).modsDR)).toBe(-1);
    expect(sommeDesModificateursDR(attackModifiers(attaquant, t, ARC, { kind: 'distance' }, cat).modsDR)).toBe(-1);
  });
  it('l’Avantage de deux États contre la cible compte une source', () => {
    const m = attackModifiers(attaquant, cible(cat, ['a-terre-de-fixture', 'aveugle-de-fixture']), EPEE, { kind: 'melee' }, cat);
    expect(m.sources.filter((s) => s.sens === 'avantage')).toHaveLength(1);
  });
  it('l’attaquant qui porte l’État exclu ne reçoit pas son Avantage', () => {
    const aveugle = cible(cat, ['aveugle-de-fixture'], { id: 'attaquant' });
    expect(attackModifiers(aveugle, cible(cat, ['aveugle-de-fixture']), EPEE, { kind: 'melee' }, cat).sources).toEqual([]);
    expect(attackModifiers(attaquant, cible(cat, ['aveugle-de-fixture']), EPEE, { kind: 'melee' }, cat).sources.map((s) => s.cause)).toEqual(['etats/aveugle-de-fixture']);
  });
});

describe('au cœur 4e', () => {
  const cat = sous('4e');
  it('une cible Parasitée (trait) et À terre (État) : chacune sa ligne', () => {
    const t = cible(cat, ['a-terre-4e-de-fixture'], { traits: [{ id: 'parasite-de-fixture' }] } as Partial<Combatant>);
    const m = attackModifiers(combattantDeTest({ id: 'attaquant' }), t, EPEE, { kind: 'melee' }, cat);
    expect(deLaCible(m.mods, ['a-terre-4e-de-fixture', 'parasite-de-fixture']).map((l) => [l.ref?.id, (l as { value: number }).value]))
      .toEqual([['a-terre-4e-de-fixture', 20], ['parasite-de-fixture', -10]]);
  });
});
