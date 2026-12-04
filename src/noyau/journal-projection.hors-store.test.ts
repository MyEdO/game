import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { startCascade, runCascadeImmediate } from './cascade';
import { spyApplier, TESTE_DE_TEST } from './cascade.testkit';
import { FLOWS } from './rollFlowSpecs';
import type { CascadeStep } from './pendings';
import { avecLesTables, cleDeFixture } from './noyau.testkit';
import { tablesDuJeu } from './tablesDuJeu';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * #1262 V3 Lj — LE JOURNAL EST UNE PROJECTION.
 *
 * L'entrée d'un dé ne s'émet QUE si aucune fenêtre ne l'a montré ;
 * l'issue se DÉCLARE au flux (`spec.issue`) et se journalise au VERBE TERMINAL `apply`, une fois.
 */
describe('partition anti-doublon — l’entrée de dé n’existe QUE sans fenêtre', () => {
  const applied: { kind: string; success: boolean }[] = [];
  beforeEach(() => {
    applied.length = 0;
    avecLesTables({ appliers: { ...tablesDuJeu().appliers, tally: spyApplier(applied, (step) => ({ kind: step.kind, success: !!step.result?.success })) } });
  });
  function hero() {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Brawn', seed: 1 });
    banc.setState({ party: [h] });
    return h;
  }
  const step = (id: string, actorId: string): CascadeStep =>
    ({ difficulty: 'intermediaire', teste: TESTE_DE_TEST, id, kind: cleDeFixture('tally'), actorId, label: fixtureText(id), rollLabel: 'Résistance', base: 55, target: 55, result: null });

  it('pilote IMMÉDIAT (aucune fenêtre) : l’étape MONO reçoit SON entrée de dé', () => {
    banc.getState().ensemencerLeTirage(3);
    const h = hero();
    runCascadeImmediate(banc.getState, banc.setState, [step('s1', h.id)]);
    expect(banc.getState().journal.filter((e) => e.sorte === 'jet')).toEqual([expect.objectContaining({
      camp: expect.objectContaining({ nom: 'Brawn', sujet: { teste: TESTE_DE_TEST, difficulte: 'intermediaire' }, cible: 55 }),
    })]);
  });

  it('« Tout lancer » (modale ouverte sur le BILAN, chaque rangée montre son dé) : AUCUNE ligne de dé', () => {
    banc.getState().ensemencerLeTirage(3);
    const h = hero();
    startCascade(banc.getState, banc.setState, { title: 'Nuit', purpose: 'test', steps: [step('s1', h.id)] });
    banc.getState().jetLancer('cascade');
    expect(banc.getState().journal.filter((e) => e.sorte === 'jet')).toEqual([]);
  });

  it('étape qui ARRIVE déjà résolue (son dé a été montré ailleurs) : aucune ligne de dé au pilote immédiat', () => {
    const h = hero();
    const resolved: CascadeStep = { ...step('s1', h.id), result: { roll: 12, target: 55, sl: 4, success: true } };
    runCascadeImmediate(banc.getState, banc.setState, [resolved]);
    expect(banc.getState().journal.filter((e) => e.sorte === 'jet')).toEqual([]);
  });
});

describe('le verbe terminal `apply` — l’issue se journalise UNE fois, au goulot', () => {
  it('aucun pending → aucune ligne (le verbe est inerte, jamais une ligne forgée)', () => {
    FLOWS.marchandage.apply(banc.getState);
    expect(banc.getState().journal).toEqual([]);
  });
});
