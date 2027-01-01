import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { jouerPurifierLaChair } from './purifierLaChair.testkit';
import { createHero } from '../../engine/character';
import { testScene } from '../../scenes/scene.testkit';
import { effectRef } from '../../engine/types';
import { codexLookupById } from '../codex/registry';
import { blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { poserLesBlessures } from '../../engine/characteristics';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * ANCRAGE DE RÈGLE d'un contrecoup — chemin RÉEL (`applyMiscast` → `finishMiscast` → `runCombatFlow`,
 * qui partagent UN `OpsCtx`). L'effet durable posé par « Purifier la chair » (`LDB 40 l.72`) est une
 * pastille du joueur : sans entité SOURCE, elle s'affiche nue (ni fiche, ni popover — arbitrage user
 * 2026-07-18). La source est la RANGÉE tirée, dont la fiche s'ouvre par son id.
 */
describe('Contrecoup — la pastille de l’effet porte SA rangée (LDB 40 l.72)', () => {
  function setup() {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'Mage', seed: 3 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    poserLesBlessures(H, blessuresDeBase(200, 200, H));
    banc.setState({ battle: { ...b }, pendingCascade: null, pendingLogQueue: [] });
    return { H };
  }

  it('la pastille de l’effet nomme la rangée et ouvre SA fiche Codex', () => {
    const h = jouerPurifierLaChair(banc, setup().H);
    const porteur = (h.activeEffects ?? []).find((e) => e.passive?.some((o) => o.op === 'condition' && o.id.id === 'inconscient'));
    expect(porteur, 'l’effet porteur de l’Inconscient est posé').toBeTruthy();
    expect(porteur!.source, 'l’ancrage est la RANGÉE')
      .toEqual({ kind: 'imparfaite', id: 'colere-purifier-la-chair' });
    const { category, id } = effectRef(porteur!)!;
    expect(codexLookupById(category, id), 'la fiche de la rangée').toMatchObject({ id, label: 'Purifier la chair' });
  });
});
