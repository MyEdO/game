/** L'Avantage que la Charge vaut au Trait Charge inarrêtable remplace celui de la Charge ordinaire. LDB 15 l.35 ; LDB 85 l.83 ; Lustria 76 l.27 ; #5934 */
import { emptyScene } from './monde/sceneNeuve';
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { elanDe } from '../engine/elan';
import { ouvrirLeBanc } from './banc.testkit';
import { declarerLaCharge } from './combat/gratuites';

const apresLaCharge = (traits: { id: string }[], adv: number) => {
  const banc = ouvrirLeBanc({ catalogue: catalogueAvec({}, { coeur: '4e', regles: {} }) });
  const combatants = [
    combattantDeTest({ id: 'chargeur', camp: 'ennemis', traits, pos: { x: 3, y: 4 } }),
    combattantDeTest({ id: 'cible', camp: 'groupe', pos: { x: 4, y: 4 } }),
  ];
  const order = combatants.map((c) => c.id);
  banc.setState({
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as never,
    mode: 'battle', scene: emptyScene('scene-de-charge', 12, 12), gameTime: 720, party: [], journal: [], pendingCascade: null,
  });
  const [chargeur, cible] = banc.getState().battle!.combatants;
  declarerLaCharge(banc.getState, banc.setState, chargeur, cible, adv);
  const apres = banc.getState().battle!.combatants[0];
  return { elan: elanDe(apres), attaqueDeCornes: !!apres.chargeAvecAvantage, gagne: !!apres.gainedAdvThisRound };
};

describe('Charge inarrêtable (Lustria 76 l.27)', () => {
  it.each([
    ['+3 Avantage à la place de celui de la Charge', true, 1, 3],
    ['+3 Avantage, l’attaque de Cornes comprise, quand la Charge n’en donne pas', true, 0, 3],
    ['+1 sans le Trait', false, 1, 1],
    ['rien sans le Trait ni l’Avantage de la Charge', false, 0, 0],
  ])('%s', (_cas, inarretable, adv, elan) => {
    expect(apresLaCharge(inarretable ? [{ id: 'charge-inarretable' }] : [], adv)).toEqual({ elan, attaqueDeCornes: elan > 0, gagne: elan > 0 });
  });
});
