/** Les faits d'un lot d'effets de scène portent la source du lot, de son porteur à chacun d'eux. MyEdO/game#6851 */
import { describe, expect, it } from 'vitest';
import type { Flow } from '../engine/flowCore';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { bourseOf } from '../engine/bourse';
import { toBrass } from '../engine/money';
import { sourceDeRangee, type EffectSource } from '../engine/types';
import { ouvrirLeBanc } from './banc.testkit';
import { runFlow } from './effets/effets';
import type { PorteurDuFlow } from './pendings/dialogue';

const RANGEE = 'rangee-de-fixture';
const LOT: Flow = {
  kind: 'sequence',
  etapes: [
    { kind: 'effet', effet: { type: 'giveTrapping', objet: { id: 'corde' }, heroId: 'H' } },
    { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: 'H', ops: [{ op: 'money', montant: { brass: 12 }, groupe: 'groupe' }] } },
  ],
} as never;

/** Les sources des faits que `LOT` écrit au journal sous `porteur` : l'objet reçu, puis l'argent reçu. */
function sourcesDuLot(porteur: PorteurDuFlow) {
  const banc = ouvrirLeBanc();
  const heros = { ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 3 }), id: 'H' };
  banc.setState({ party: [heros], journal: [] });
  runFlow(banc.getState, banc.setState, LOT, 'Lot de fixture', porteur);
  expect(toBrass(bourseOf(banc.getState().party[0]!)) - toBrass(bourseOf(heros)), 'le lot a joué').toBe(12);
  return banc.getState().journal.flatMap((e) => (e.sorte === 'fait' ? [[e.fait.genre, e.source]] : []));
}

describe('la source d’un lot d’effets de scène va jusqu’à ses faits (#6851)', () => {
  it.each<[string, PorteurDuFlow, EffectSource | undefined]>([
    ['la rangée de table qui l’a tiré', { heroId: 'H', source: sourceDeRangee(RANGEE) }, { kind: 'rangee', id: RANGEE }],
    ['l’Activité qui le joue', { heroId: 'H', activite: 'plein-air' as never }, { kind: 'activite', id: 'plein-air' }],
    ['sans source, le libellé seul', { heroId: 'H' }, undefined],
  ])('%s', (_cas, porteur, entite) => {
    const source = { ...(entite ? { entite } : {}), libelle: 'Lot de fixture' };
    expect(sourcesDuLot(porteur)).toEqual([['possession', source], ['argent', source]]);
  });
});
