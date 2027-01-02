import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { runCascadeImmediate } from './piloteDeCascade';
import { createHero } from '../engine/character';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { jetSeul, jeterAuRound, jouerLeRound, poserAuRound, poserLeDR, testEtendu } from './testEtendu.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Test Étendu SÉQUENTIEL (LDB 12 l.172-174 : « atteindre un certain DR … les DR obtenus à chaque
 *  Round sont additionnés … Si le DR total passe en dessous de 0, recommencer depuis le début »).
 *  2ᵉ consommateur de la fabrique UNIQUE — SÉQUENTIEL (chaque Round dépend du total) là où le
 *  Contre-sort est PARALLÈLE (jets indépendants). Ex. enfoncer une porte renforcée (DR cible). */
describe('Test Étendu séquentiel (porte DR cumulé)', () => {
  beforeEach(() => { banc.setState({ battle: null }); });

  function hero() {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Brawn', seed: 1 });
    h.fortune = 2; h.resilience = 1;
    banc.setState({ party: [h] });
    return h;
  }

  it('cumule le DR Round par Round jusqu’à la cible (≥ 2 Rounds = vraiment séquentiel)', () => {
    banc.getState().ensemencerLeTirage(7);
    const h = hero();
    banc.getState().ouvrirLeTestEtendu({ jet: jetSeul(h.id, 70), label: 'Enfoncer la porte', drCible: 15 });
    let rounds = 0;
    let prevTotal = 0;
    while (testEtendu(banc.getState()) && rounds++ < 40) {
      expect(testEtendu(banc.getState())!.total).toBe(prevTotal); // le total reporté du Round précédent (dépendance séquentielle)
      jeterAuRound(banc);
      expect(testEtendu(banc.getState())!.rangees[0].result).toBeTruthy(); // chaque Round a SON jet
      banc.getState().jetValider('cascade');
      prevTotal = testEtendu(banc.getState())?.total ?? prevTotal;
    }
    expect(testEtendu(banc.getState())).toBeNull(); // la porte a cédé
    expect(rounds).toBeGreaterThan(1); // un seul jet ne suffisait pas — DR cumulés
  });

  it('un Round à DR négatif fait repartir le total à 0 + ouvre un nouveau Round', () => {
    const h = hero();
    banc.getState().ouvrirLeTestEtendu({ jet: jetSeul(h.id, 50), label: 'Forcer', drCible: 20 });
    // total à 5, Round raté à DR -8 → total clampé à 0 (« recommencer depuis le début »).
    jouerLeRound(banc, -8, { total: 5 });
    expect(testEtendu(banc.getState())).toMatchObject({ total: 0, round: 2, rangees: [{ result: null }] }); // un nouveau Round s'ouvre (la tâche continue)
  });

  it('mêmes verbes d’influence que tout flux : Chance relance, Résilience garantit le Round', () => {
    const h = hero();
    banc.getState().ouvrirLeTestEtendu({ jet: jetSeul(h.id, 30), label: 'Forcer', drCible: 50 });
    poserAuRound(banc, { result: { target: 30, roll: 88, sl: drFixe(-5), success: verdictFixe(false) }, rerolled: false });
    banc.getState().jetRelancer('cascadeEnBande', h.id); // Chance : relance le Round propre raté
    expect(banc.getState().party[0].fortune).toBe(1); // 1 Point de Chance dépensé
    // Résilience (nouveau Test) : Round garanti réussi.
    banc.setState({ pendingCascade: null });
    banc.getState().ouvrirLeTestEtendu({ jet: jetSeul(h.id, 30), label: 'Forcer', drCible: 50 });
    banc.getState().jetForcerLaReussite('cascadeEnBande', h.id);
    expect(testEtendu(banc.getState())!.rangees[0].result!.success).toBe(true);
    expect(banc.getState().party[0].resilience).toBe(0); // 1 Point de Résilience dépensé
  });

  it('en cadence rapide, le Round reste à son joueur', () => {
    banc = ouvrirLeBanc({ cadence: 'rapide', graine: 7 });
    const h = hero();
    banc.getState().ouvrirLeTestEtendu({ jet: jetSeul(h.id, 70), label: 'Forcer', drCible: 5 });
    expect(testEtendu(banc.getState())).toMatchObject({ round: 1, rangees: [{ interactive: true, result: null }] });
  });

  it('runCascadeImmediate : un Test étendu joue ses Rounds l’un après l’autre jusqu’à la cible, sans fenêtre', () => {
    banc.getState().ensemencerLeTirage(7);
    const h = hero();
    banc.getState().ouvrirLeTestEtendu({ jet: jetSeul(h.id, 70), label: 'Enfoncer la porte', drCible: 15, flag: 'cede' });
    const premier = testEtendu(banc.getState())!.etape;
    banc.setState({ pendingCascade: null });
    const rounds = runCascadeImmediate(banc.getState, banc.setState, [premier])!;
    expect(rounds.map((r) => r.meta?.testEtendu?.round)).toEqual(rounds.map((_, i) => i + 1));
    expect(rounds.length).toBeGreaterThan(1);
    expect([banc.getState().flags.cede, banc.getState().pendingCascade]).toEqual([true, null]);
  });

  it('l’enjeu que l’appelant donne est celui de l’étape, que la fenêtre lit (#1117)', () => {
    const h = hero();
    const stake = stakeRef('flux', 'test-etendu', undefined, catalogueDuProcessus());
    banc.getState().ouvrirLeTestEtendu({ jet: jetSeul(h.id, 50), label: 'Forcer', drCible: 5, stake });
    expect(testEtendu(banc.getState())!.etape.stake).toEqual(stake);
  });
});

describe('Test Étendu — règle « DR 0 = ±1 minimum » (LDB 12 l.185)', () => {
  beforeEach(() => { banc.setState({ battle: null }); });

  function setRound(total: number, sl: number, success: boolean) {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'B', seed: 1 });
    banc.setState({ party: [h] });
    banc.getState().ouvrirLeTestEtendu({ jet: jetSeul(h.id, 50), label: 'X', drCible: 30 });
    poserLeDR(banc, sl, { total, reussi: success });
  }

  it('défaut : un Round réussi à DR 0 ne change pas le total', () => {
    setRound(4, 0, true);
    banc.getState().jetValider('cascade');
    expect(testEtendu(banc.getState())!.total).toBe(4);
  });
  it('règle ON : un Round réussi à DR 0 ajoute +1', () => {
    setRound(4, 0, true);
    banc.recomposer(catalogueDuBanc({ 'test-etendu-dr-minimum': true }));
    banc.getState().jetValider('cascade');
    expect(testEtendu(banc.getState())!.total).toBe(5);
  });
  it('règle ON : un Round raté à DR 0 retire 1 (puis clamp ≥ 0)', () => {
    setRound(4, 0, false);
    banc.recomposer(catalogueDuBanc({ 'test-etendu-dr-minimum': true }));
    banc.getState().jetValider('cascade');
    expect(testEtendu(banc.getState())!.total).toBe(3);
  });
});
