/** Un Trait qui ouvre une Prière sous une divinité, sur la Caractéristique qu'il nomme. LDB 85 l.53-55 ; Salzenmund 59 l.95 */
import { expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import { castingCharKey, diviniteDeLaPriere, prayerTalentMissing, type SpellLike } from './canauxDeMagie';
import { knowsCastingSkill } from './magic';
import { sortsDisponibles } from './sortsDuPnj';
import type { Combatant } from './types';

const source = { book: 'livre-de-base', page: 1 };
const PRIERE = { id: 'priere' } as const;
const MIRACLE = { id: 'condamne', famille: 'invocation' } as unknown as SpellLike & { id: string };
const cat = catalogueAvec({
  'traits.json': [{
    id: 'oracle-fx', type: 'traits', label: 'Oracle', desc: 'Trait du banc.', source,
    passive: [{ op: 'sortOuvert', spell: { id: MIRACLE.id }, dieu: { id: 'morr' } }],
    capabilities: { castingChar: 'force-mentale', castingSkill: PRIERE },
  }] as never,
});
const porteur = (...traits: object[]) => combattantDeTest({ id: 'e', camp: 'ennemis', traits: traits as Combatant['traits'] });

it('le Trait ouvre son Miracle, sous sa divinité, sans Talent d’Invocation', () => {
  const lu = (c: Combatant) => [prayerTalentMissing(c, MIRACLE, cat), diviniteDeLaPriere(c, MIRACLE.id, cat), sortsDisponibles(c, cat).includes(MIRACLE.id)];
  expect([lu(porteur({ id: 'oracle-fx' })), lu(porteur())]).toEqual([[null, 'morr', true], ['invocation', undefined, false]]);
});

it('la Caractéristique nommée ne vaut que pour la Compétence nommée', () => {
  const c = porteur({ id: 'oracle-fx' });
  expect([PRIERE, { id: 'langue', spec: 'magick' }].map((skill) => castingCharKey(c, { skill } as never, cat))).toEqual(['force-mentale', 'intelligence']);
});

it('un Trait de Prière tient lieu de la Compétence Prière, d’elle seule', () => {
  const beni = porteur({ id: 'beni', arg: 'morr' });
  expect([[beni, PRIERE], [beni, { id: 'langue', spec: 'magick' }], [porteur(), PRIERE]].map(([c, s]) => knowsCastingSkill(c as Combatant, s as never, cat))).toEqual([true, false, false]);
});
