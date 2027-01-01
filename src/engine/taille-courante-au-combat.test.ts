/**
 * Les règles de Taille du combat lisent la Taille qu'un effet donne à une créature (`tailleCourante`), pas celle de sa naissance.
 * LDB 85 l.342-383 ; LDB 48 l.23
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { corpsQuiForce } from '../noyau/mount';
import { buildActorView } from './actorView';
import { issuesSelonLaTaille, partDeTailleDuCoup } from './combat';
import { combattantDeTest } from './combattantDeTest.testkit';
import { departSansDesengagement } from './engagement';
import { fearSourceFor, sourceCombattant } from './psychology';
import type { SizeCategory } from './size';
import { sousLesTaillesDuCoup } from './tailles.testkit';
import type { ActiveEffect, Combatant, Weapon } from './types';

const CAT = sousLesTaillesDuCoup(catalogueDuBanc());
const LAME: Weapon = { label: 'Lame de test', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], sizeless: true };
const effet = (arg: SizeCategory): ActiveEffect => ({ label: 'Forme de fixture', duration: { scale: 'combat' }, grantedTrait: { id: 'taille', arg } }) as unknown as ActiveEffect;
const moyen = (id: string, over: Partial<Combatant> = {}): Combatant => combattantDeTest({ id, camp: 'ennemis', size: 'moyenne', ...over } as never);

const LECTURES: [string, (grand: Combatant, autre: Combatant) => unknown][] = [
  ['les Dégâts et Atouts du coup', (g, o) => partDeTailleDuCoup(o, g, LAME, { sb: 3, size: 'monstrueuse', gratuite: undefined }, CAT)],
  ['la Force opposée', (g, o) => issuesSelonLaTaille(g, o, CAT)],
  ['le départ sans se Désengager', (g, o) => departSansDesengagement(g, [o], CAT)],
  ['la Peur et la Terreur', (g, o) => fearSourceFor(o, sourceCombattant(g), undefined, CAT)],
  ['la Taille d’une Condition', (g) => [buildActorView(g, CAT)!.size, buildActorView(g, CAT)!.cranDeTaille]],
];

describe('une créature qu’un effet agrandit', () => {
  it.each(LECTURES)('%s : comme née de cette Taille, autrement que née moyenne', (_nom, lire) => {
    const autre = moyen('o', { camp: 'groupe' });
    const agrandie = lire(moyen('g', { activeEffects: [effet('enorme')] }), autre);
    expect(agrandie).toEqual(lire(moyen('g', { size: 'enorme' }), autre));
    expect(agrandie).not.toEqual(lire(moyen('g'), autre));
  });

  it('accrochée à sa monture, compte à la Taille de celle-ci. AA 69 l.29', () => {
    const cavalier = moyen('c', { mountId: 'm', activeEffects: [effet('petite')], conditions: [{ id: 'empetre', value: 1, tenuEnSelle: true }] as never });
    const monture = moyen('m', { size: 'grande', activeEffects: [effet('enorme')] });
    const autre = moyen('o');
    expect(issuesSelonLaTaille(corpsQuiForce({ combatants: [cavalier, monture] } as never, cavalier), autre, CAT)).toEqual(issuesSelonLaTaille(moyen('x', { size: 'enorme' }), autre, CAT));
  });
});
