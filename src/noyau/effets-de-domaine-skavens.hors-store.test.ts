/** Effets de Domaine skavens au lancement réussi : Ruine (LRCC 23 l.183), Peste (l.285), Ruse (l.415), et d'un sort
 *  que le Domaine liste (l.105). MyEdO/game#5888 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { herosDeScenario } from '../scenes/test-scenarios/_heros';
import { findSpellById } from '../data';
import { charDRBonusOf } from '../engine/ops/passifs';
import type { CastResult } from '../engine/magic';
import { sommeDesModificateursDR, type Combatant } from '../engine/types';
import { drFixe } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';
import { draineEtapes } from './cascade.testkit';

let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc();
  banc.getState().ensemencerLeTirage(7);
});

const jet = (cast: boolean): CastResult => ({ cast, roll: cast ? 21 : 95, target: 70, sl: drFixe(cast ? 2 : -3), isCritical: false, isFumble: false });

function lancer(domaine: string, sortId: string, cast: boolean): Combatant {
  const w = { ...herosDeScenario(idsDeTest, 'sorcier'), groups: ['skaven'], talents: [{ talentId: 'magie-des-arcanes', spec: domaine, times: 1 }] } as Combatant;
  banc.setState({ party: [w] });
  applyCast(banc.getState, banc.setState, PASSE, w, [w], findSpellById(sortId)!, jet(cast), false);
  draineEtapes(banc.getState);
  return banc.getState().party.find((h) => h.id === w.id)!;
}

describe('effet de Domaine skaven au lancement', () => {
  it('Ruine : +1 DR aux Tests d’Initiative et d’Agilité ; rien sur un échec', () => {
    const w = lancer('ruine', 'bouclier-hcvm', true);
    expect([sommeDesModificateursDR(charDRBonusOf(w, 'initiative', catalogueDuProcessus())), sommeDesModificateursDR(charDRBonusOf(w, 'agilite', catalogueDuProcessus()))]).toEqual([1, 1]);
    const rate = lancer('ruine', 'bouclier-hcvm', false);
    expect([sommeDesModificateursDR(charDRBonusOf(rate, 'initiative', catalogueDuProcessus())), sommeDesModificateursDR(charDRBonusOf(rate, 'agilite', catalogueDuProcessus()))]).toEqual([0, 0]);
  });
  it('Peste : Trait Perturbant ; rien sur un échec', () => {
    expect(lancer('peste', 'arme-souillee', true).traits?.map((t) => t.id)).toContain('perturbant');
    expect(lancer('peste', 'arme-souillee', false).traits?.map((t) => t.id) ?? []).not.toContain('perturbant');
  });
  it('Ruse : Trait Furtif ; rien sur un échec', () => {
    expect(lancer('ruse', 'armure-d-obscurite', true).traits?.map((t) => t.id)).toContain('furtif');
    expect(lancer('ruse', 'armure-d-obscurite', false).traits?.map((t) => t.id) ?? []).not.toContain('furtif');
  });
  it('un sort que le Domaine liste porte l’effet du Domaine du lanceur (LRCC 23 l.105)', () => {
    expect(lancer('ruse', 'rage-meurtriere-hcvm', true).traits?.map((t) => t.id)).toContain('furtif');
  });
});
