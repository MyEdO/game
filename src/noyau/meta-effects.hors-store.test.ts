/**
 * Méta-flux comme Effets de scène (#83) : `sessionEnd` ouvre la fin de séance (`finDeSeance`, aucune case cochée), celle de
 * la partie : joué pour une compagnie, il n'ouvre rien (MyEdO/game#7093).
 * `openCharacterCreator` : `combatEffects-heros-a-creer.hors-store.test.ts`.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyEffects } from './combatEffects';
import { createHero } from '../engine/character';
import { engage } from './creation/engagement.testkit';

let banc: Banc;

describe('Méta-effets de scène (#83)', () => {
  beforeEach(() => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc = ouvrirLeBanc({ etat: { party: [h], journal: [] } });
  });

  it('sessionEnd ouvre la fin de séance ; sa sortie la ferme sans rien appliquer', () => {
    expect(banc.getState().finDeSeance).toBeNull();
    applyEffects(banc.getState, banc.setState, [{ type: 'sessionEnd' }]);
    expect(banc.getState().finDeSeance).toEqual({ heros: {}, groupe: {} });
    banc.getState().fenetreFermer('finDeSeance');
    expect(banc.getState().finDeSeance).toBeNull();
  });

  it('sessionEnd porté par un membre d’une compagnie n’ouvre rien ; porté par un héros du groupe, l’ouvre', () => {
    const b = ouvrirLeBanc({ etat: { tientUneReserve: true } });
    b.getState().recruterLeHeros(engage('g1'));
    b.getState().creerLaCompagnie('Bande');
    const bande = b.getState().compagnies[b.getState().compagnies.length - 1]!.id;
    b.getState().recruterLeHeros(engage('b1'), bande);
    applyEffects(b.getState, b.setState, [{ type: 'sessionEnd' }], undefined, undefined, { heroId: 'b1' });
    expect(b.getState().finDeSeance).toBeNull();
    applyEffects(b.getState, b.setState, [{ type: 'sessionEnd' }], undefined, undefined, { heroId: 'g1' });
    expect(b.getState().finDeSeance).toEqual({ heros: {}, groupe: {} });
  });
});
