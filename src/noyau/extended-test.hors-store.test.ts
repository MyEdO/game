import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { flowStakeRef } from '../data';
import { drFixe, verdictFixe } from '../engine/tests.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Test Étendu SÉQUENTIEL (LDB 12 l.172-174 : « atteindre un certain DR … les DR obtenus à chaque
 *  Round sont additionnés … Si le DR total passe en dessous de 0, recommencer depuis le début »).
 *  2ᵉ consommateur de la fabrique UNIQUE — SÉQUENTIEL (chaque Round dépend du total) là où le
 *  Contre-sort est PARALLÈLE (jets indépendants). Ex. enfoncer une porte renforcée (DR cible). */
describe('Test Étendu séquentiel (porte DR cumulé)', () => {
  beforeEach(() => { banc.setState({ battle: null, pendingExtendedTest: null }); });

  function hero() {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Brawn', seed: 1 });
    h.fortune = 2; h.resilience = 1;
    banc.setState({ party: [h] });
    return h;
  }

  it('cumule le DR Round par Round jusqu’à la cible (≥ 2 Rounds = vraiment séquentiel)', () => {
    banc.getState().ensemencerLeTirage(7);
    const h = hero();
    banc.getState().ouvrirLeTestEtendu({ actorId: h.id, label: 'Enfoncer la porte', skillLabel: 'Force', characteristic: 'force', target: 70, drCible: 15 });
    let rounds = 0;
    let prevTotal = 0;
    while (banc.getState().pendingExtendedTest && rounds++ < 40) {
      const p = banc.getState().pendingExtendedTest!;
      expect(p.total).toBe(prevTotal); // le total reporté du Round précédent (dépendance séquentielle)
      const cur = p.rounds[p.rounds.length - 1];
      banc.getState().jetLancer('testEtendu', cur.id);
      const rr = banc.getState().pendingExtendedTest!.rounds;
      expect(rr[rr.length - 1].result).toBeTruthy(); // chaque Round a SON jet
      banc.getState().jetValider('testEtendu');
      prevTotal = banc.getState().pendingExtendedTest?.total ?? prevTotal;
    }
    expect(banc.getState().pendingExtendedTest).toBeNull(); // la porte a cédé
    expect(rounds).toBeGreaterThan(1); // un seul jet ne suffisait pas — DR cumulés
  });

  it('un Round à DR négatif fait repartir le total à 0 + ouvre un nouveau Round', () => {
    const h = hero();
    banc.getState().ouvrirLeTestEtendu({ actorId: h.id, label: 'Forcer', skillLabel: 'Force', characteristic: 'force', target: 50, drCible: 20 });
    const p = banc.getState().pendingExtendedTest!;
    // total à 5, Round raté à DR -8 → total clampé à 0 (« recommencer depuis le début »).
    banc.setState({ pendingExtendedTest: { ...p, total: 5, rounds: [{ id: 'round-1', interactive: true, result: { target: 50, roll: 95, sl: drFixe(-8), success: verdictFixe(false) } }] } });
    banc.getState().jetValider('testEtendu');
    const after = banc.getState().pendingExtendedTest!;
    expect(after.total).toBe(0);
    expect(after.rounds).toHaveLength(2); // un nouveau Round s'ouvre (la tâche continue)
  });

  it('mêmes verbes d’influence que tout flux : Chance relance, Résilience garantit le Round', () => {
    const h = hero();
    banc.getState().ouvrirLeTestEtendu({ actorId: h.id, label: 'Forcer', skillLabel: 'Force', characteristic: 'force', target: 30, drCible: 50 });
    const p = banc.getState().pendingExtendedTest!;
    banc.setState({ pendingExtendedTest: { ...p, rounds: [{ id: 'round-1', interactive: true, result: { target: 30, roll: 88, sl: drFixe(-5), success: verdictFixe(false) }, rerolled: false }] } });
    banc.getState().jetRelancer('testEtendu', 'round-1'); // Chance : relance le Round propre raté
    expect(banc.getState().party[0].fortune).toBe(1); // 1 Point de Chance dépensé
    // Résilience (nouveau flux) : Round garanti réussi.
    banc.getState().ouvrirLeTestEtendu({ actorId: h.id, label: 'Forcer', skillLabel: 'Force', characteristic: 'force', target: 30, drCible: 50 });
    banc.getState().jetForcerLaReussite('testEtendu', 'round-1');
    expect(banc.getState().pendingExtendedTest!.rounds[0].result!.success).toBe(true);
    expect(banc.getState().party[0].resilience).toBe(0); // 1 Point de Résilience dépensé
  });

  it('l’enjeu vit sur l’étape `jetEtendu`, que la fenêtre lit, jamais recopié sur le porteur (#1117)', () => {
    const h = hero();
    const stake = flowStakeRef('test-etendu');
    banc.getState().ouvrirLeTestEtendu({ actorId: h.id, label: 'Forcer', skillLabel: 'Force', characteristic: 'force', target: 50, drCible: 5, stake });
    expect(banc.getState().pendingCascade?.participants.find((e) => e.jet === 'testEtendu')?.stake).toEqual(stake);
    expect(banc.getState().pendingExtendedTest).not.toHaveProperty('stake');
  });
});

describe('Test Étendu — règle « DR 0 = ±1 minimum » (LDB 12 l.185)', () => {
  beforeEach(() => { banc.setState({ battle: null, pendingExtendedTest: null }); });

  function setRound(total: number, sl: number, success: boolean) {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'B', seed: 1 });
    banc.setState({ party: [h] });
    banc.getState().ouvrirLeTestEtendu({ actorId: h.id, label: 'X', skillLabel: 'Force', characteristic: 'force', target: 50, drCible: 30 });
    const p = banc.getState().pendingExtendedTest!;
    banc.setState({ pendingExtendedTest: { ...p, total, rounds: [{ id: 'round-1', interactive: true, result: { target: 50, roll: success ? 40 : 96, sl: drFixe(sl), success: verdictFixe(success) } }] } });
  }

  it('défaut : un Round réussi à DR 0 ne change pas le total', () => {
    setRound(4, 0, true);
    banc.getState().jetValider('testEtendu');
    expect(banc.getState().pendingExtendedTest!.total).toBe(4);
  });
  it('règle ON : un Round réussi à DR 0 ajoute +1', () => {
    setRound(4, 0, true);
    banc.recomposer(catalogueDuBanc({ 'test-etendu-dr-minimum': true }));
    banc.getState().jetValider('testEtendu');
    expect(banc.getState().pendingExtendedTest!.total).toBe(5);
  });
  it('règle ON : un Round raté à DR 0 retire 1 (puis clamp ≥ 0)', () => {
    setRound(4, 0, false);
    banc.recomposer(catalogueDuBanc({ 'test-etendu-dr-minimum': true }));
    banc.getState().jetValider('testEtendu');
    expect(banc.getState().pendingExtendedTest!.total).toBe(3);
  });
});
