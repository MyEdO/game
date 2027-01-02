/** Un sort qui ne vise que son lanceur s'incante sans qu'on lui désigne de cible. LDB 47 l.15, l.27 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { spells } from '../data';
import { setDataset } from '../data/overrides';
import { incantationEnCours } from './etapeDIncantation';
import { feuilleDOps, ouvrirLeCombatDeSorts, sortEnCombat } from './incantationEnCombat.testkit';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';

const effet = feuilleDOps('target', { op: 'condition', id: 'inconscient' });
const SORTS = {
  cibleVous: sortEnCombat('cible-vous', effet, { target: { kind: 'self' } }),
  porteeVous: sortEnCombat('portee-vous', effet, { range: { kind: 'self' } }),
  autrui: sortEnCombat('autrui', effet),
};
const originales = [...spells];
beforeAll(() => setDataset('spells', [...originales, ...Object.values(SORTS)]));
afterAll(() => setDataset('spells', originales));

/** Ce que vise l'incantation que le geste ouvre, `undefined` tant que la carte attend une cible ; puis après le clic sur la cible. */
function vises(sort: keyof typeof SORTS): (string | undefined)[] {
  const { banc } = ouvrirLeCombatDeSorts(Object.values(SORTS));
  banc.getState().incanterLeSort('lanceur', SORTS[sort].id);
  const auGeste = incantationEnCours(banc.getState())?.targetId;
  if (auGeste === undefined) cliquerSurLeCombattant(banc.getState, 'cible', { confirm: true });
  expect(incantationEnCours(banc.getState())?.result, 'la fenêtre attend le dé').toBeNull();
  return [auGeste, incantationEnCours(banc.getState())?.targetId];
}

describe('la cible d’un sort armé en combat', () => {
  it.each(['cibleVous', 'porteeVous'] as const)('%s : la fenêtre de l’Incantation s’ouvre au geste, sur le lanceur', (sort) => {
    expect(vises(sort)).toEqual(['lanceur', 'lanceur']);
  });
  it('un sort sur autrui attend toujours sa cible', () => {
    expect(vises('autrui')).toEqual([undefined, 'cible']);
  });
});
