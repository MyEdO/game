/**
 * Lot E — compléments Corruption : Âme pure (LDB 10, seuil +niveau), « Je te renie ! »
 * (LDB 17 l.67, refus de mutation contre 1 Résilience), exposition par le Trait Corruption.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { gainCorruption } from './corruptionFlow';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDeCorruption, LIVRE_DE_CORRUPTION } from './corruption.testkit';
import { draineCascade } from './cascade.testkit';
import { corruptionThresholdExceeded } from '../engine/corruption';
import { bonus } from '../engine/characteristics';
import type { Combatant } from '../engine/types';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { corruptionDue, poserLeDeDeCorruption, reniementDu, trancherLeReniement } from './corruptionDue.testkit';

let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc();
  banc.setState({ catalogue: catalogueDeCorruption() });
});

function hero(): Combatant {
  return combattantDeTest({ id: 'hero-corruption', camp: 'groupe', species: 'humains-reiklander', label: 'Sigmund' });
}

beforeEach(() => {
  banc.setState({ battle: null, party: [], journal: [], pendingCascade: null, suspendedCascades: [] });
  banc.getState().ensemencerLeTirage(7);
});

describe('Âme pure (LDB 10) — seuil de Corruption +niveau', () => {
  it('le talent relève le seuil BFM+BE du nombre de niveaux', () => {
    const catalogue = catalogueDeTest({
      ...LIVRE_DE_CORRUPTION,
      'talents.json': [{
        id: 'ame-pure', type: 'talents', label: 'Âme pure', max: { bonusOf: 'force-mentale' }, test: null,
        source: { book: 'livre-de-base', page: 132 }, combat: { corruptionThreshold: 1 },
      }],
    });
    const h = hero();
    const base = bonus(h.characteristics['force-mentale']) + bonus(h.characteristics.endurance);
    h.corruption = base + 1;
    expect(corruptionThresholdExceeded(h, catalogue)).toBe(true);
    h.talents = [...h.talents, { talentId: 'ame-pure', times: 2 }];
    expect(corruptionThresholdExceeded(h, catalogue)).toBe(false);
    h.corruption = base + 3;
    expect(corruptionThresholdExceeded(h, catalogue)).toBe(true);
  });
});

describe('« Je te renie ! » (LDB 17 l.67)', () => {
  /** Le héros du groupe, relu par son id : une écriture copie le combattant dont le maximum des Blessures
   *  bouge (`noyau/transitionDuJeu.ts`). */
  const lu = (): Combatant => banc.getState().party[0];
  /** Pose `h` au groupe et franchit le seuil : le Test `corrompu` est une MODALE (kind 'seuil') —
   *  on lance puis on FORCE l'échec (déterministe) avant d'acquitter. */
  function corruptPastThreshold(h: Combatant): void {
    h.characteristics.endurance = 1;
    h.characteristics['force-mentale'] = 1;
    h.corruption = 10; // largement au-delà du seuil (BFM+BE = 0)
    banc.setState({ party: [h] });
    gainCorruption(banc.getState, banc.setState, lu(), 1);
    expect(corruptionDue(banc.getState())?.kind).toBe('seuil'); // le jet est VISIBLE
    banc.getState().jetLancer('cascadeEnBande', corruptionDue(banc.getState())!.heroId);
    poserLeDeDeCorruption(banc, { roll: 99, target: 5, sl: drFixe(-9), success: verdictFixe(false) });
    banc.getState().jetValider('cascade');
  }
  it('héros avec Résilience → la mutation est SUSPENDUE à son choix', () => {
    const h = hero();
    h.resilience = 1;
    corruptPastThreshold(h);
    expect(reniementDu(banc.getState())).toBeTruthy();
    expect(lu().mutations ?? []).toEqual([]);
    const before = lu().corruption!;
    trancherLeReniement(banc.getState, true);
    expect(reniementDu(banc.getState())).toBeNull();
    expect(lu().resilience).toBe(0); // 1 Point de Résilience dépensé
    expect(lu().mutations ?? []).toEqual([]); // pas de mutation
    expect(lu().corruption).toBe(before); // « vous ne perdez aucun Point de Corruption »
  });
  it('« Subir » → la mutation s’applique (−BFM Points, tirage)', () => {
    const h = hero();
    h.resilience = 1;
    corruptPastThreshold(h);
    expect(reniementDu(banc.getState())).toBeTruthy();
    trancherLeReniement(banc.getState, false);
    draineCascade(banc.getState); // les dés de la mutation sont des étapes : elle tombe en les jouant
    expect((lu().mutations ?? []).length).toBe(1);
  });
  it('sans Résilience → mutation à l’acquittement (pas de « Je te renie ! »)', () => {
    const h = hero();
    h.resilience = 0;
    corruptPastThreshold(h);
    expect(reniementDu(banc.getState())).toBeNull();
    draineCascade(banc.getState); // idem : l'acquittement pousse les étapes, il ne mute pas sur place
    expect((lu().mutations ?? []).length).toBe(1);
  });
});
