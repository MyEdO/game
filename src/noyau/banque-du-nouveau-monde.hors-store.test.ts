/**
 * AUCUNE MAISON DE BANQUE AU NOUVEAU MONDE (Banking, MyEdO/game#5480 lot E-b) : au lieu d'une région du Nouveau Monde,
 * placer et retirer un placement se refusent ; la planque reste permise ; hors du Nouveau Monde, le placement s'ouvre.
 * Lustria 88 l.9
 */
import { describe, expect, it } from 'vitest';
import { colon, colonieDeBanc } from './colonie-lustrienne.testkit';
import { devisDeDepot } from './verdictsDInterlude/banque';
import { refusDeRetrait } from './verdictsDInterlude/apprentissage';
import type { Banc } from './banc.testkit';

/** Le banc d'un colon Or 1 à l'interlude, au Nouveau Monde quand `nouveauMonde`, un placement et une planque déposés. */
function banque(nouveauMonde: boolean): Banc {
  const banc = colonieDeBanc({ nouveauMonde, party: [colon('colon', 50, 2)], interlude: true });
  banc.setState({ bank: [{ uid: 'placement', heroId: 'colon', kind: 'investir', brass: 2400, rate: 6 }, { uid: 'planque', heroId: 'colon', kind: 'planque', brass: 240, rate: 0 }] });
  return banc;
}
const verdicts = (banc: Banc) => [
  devisDeDepot(banc.getState(), 'colon', 'investir', 240).refus,
  devisDeDepot(banc.getState(), 'colon', 'planque', 240).refus,
  refusDeRetrait(banc.getState(), 'placement'),
  refusDeRetrait(banc.getState(), 'planque'),
];

describe('Banque au Nouveau Monde (Lustria 88 l.9)', () => {
  it('refuse placement et retrait de placement au Nouveau Monde, laisse la planque', () => {
    const sans = { motif: 'sansMaisonDeBanque' };
    expect(verdicts(banque(true))).toEqual([sans, null, sans, null]);
  });

  it('permet le placement hors du Nouveau Monde', () => {
    expect(verdicts(banque(false))).toEqual([null, null, null, null]);
  });
});
