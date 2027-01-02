/**
 * MANCHE NON `immediate` RÉSOLUE PAR LA PORTE EN BRANCHE I (#1595) — `openSequence` rend les étapes
 * qu'il a résolues sur place quand aucun siège ne tient leurs porteurs. La manche est alors close :
 * le socle de séquence la clôt (`closeSequenceRound`) au lieu de rester ouverte sans fenêtre ni suite.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { fixtureText } from '../i18n/fixtureText';
import { monoStep } from './rollSeam';
import { startSequence, activeSequence } from './sequenceCore';
import { avecLesTables, sequenceDeFixture, cleDeFixture } from './noyau.testkit';
import { tablesDuJeu } from './tablesDuJeu';
import { TESTE_DE_TEST } from './cascade.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });


const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

describe('#1595 — une manche résolue en branche I se clôt', () => {
  beforeEach(() => {
    set({ battle: null, pendingCascade: null, suspendedCascades: [], sequence: null, journal: [], partyWiped: false } as never);
    set({ net: { ...get().net, mode: 'local', mySeat: 0, gmSeat: undefined } } as never);
  });

  it('porteur sans siège (héros conduit par l’IA) : la manche s’ouvre, se résout ET se clôt', () => {
    const h = { ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'garde', label: 'Otto', seed: 12, id: 'seq-otto' }), aiControlled: true };
    set({ party: [h] } as never);
    const closes: number[] = [];
    avecLesTables({ appliers: { ...tablesDuJeu().appliers, sondeMancheI: () => undefined }, sequences: { ...tablesDuJeu().sequences, 'sonde-manche-branche-i': sequenceDeFixture<Record<string, never>>({
      manche: (g, seq) => {
        const step = monoStep({
          id: `m-${seq.manche}`, kind: cleDeFixture('sondeMancheI'), label: fixtureText('Manche'), actor: g().party[0],
          difficulty: 'intermediaire', teste: TESTE_DE_TEST, montee: { base: 50, target: 50 },
          stake: combatStakeRef('poursuite-manche', { values: { distance: 1, evasion: 10 } }, catalogueDuProcessus()),
        });
        return step ? { title: fixtureText('Manche'), steps: [step] } : undefined;
      },
      clore: ({ seq }) => { closes.push(seq.manche); return { suite: 'fin', issue: 'fin' }; },
    }) } });
    startSequence(get, set, { definition: 'sonde-manche-branche-i', chargeUtile: {} });
    expect(get().pendingCascade, 'aucun siège ne tient le porteur : aucune fenêtre').toBeNull();
    expect(closes, 'la manche résolue sur place est CLOSE par le socle').toEqual([1]);
    expect(activeSequence(get), 'issue atteinte : la séquence est retirée').toBeNull();
  });
});
