/** Lot F — Effet d'éditeur `inflictTrauma` (LDB 18) : poser rétroactivement une Blessure Critique. */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyEffects } from './combatEffects';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { t } from '../i18n';

let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc();
  banc.setState({ battle: null, party: [], journal: [] });
  banc.getState().ensemencerLeTirage(11);
});

describe('Effet inflictTrauma', () => {
  it('fracture mineure à la jambe → trauma posé (Mouvement ÷2) + criticalWounds++', () => {
    const party = tousLesHerosDeScenario(idsDeTest).slice(0, 2);
    banc.setState({ party });
    applyEffects(banc.getState, banc.setState, [
      { type: 'inflictTrauma', kind: 'fracture', severity: 'mineur', location: 'jambeG', heroId: party[0].id },
    ]);
    const h = banc.getState().party[0];
    expect(h.traumas?.length).toBe(1);
    expect(h.traumas![0].ops?.some((o) => o.op === 'moveScale')).toBe(true); // règle du Pied (LDB 18 l.298)
    expect(h.criticalWounds).toBe(1);
  });
  it('amputation au bras droit → séquelle permanente (main directrice)', () => {
    const party = tousLesHerosDeScenario(idsDeTest).slice(0, 1);
    banc.setState({ party });
    applyEffects(banc.getState, banc.setState, [
      { type: 'inflictTrauma', kind: 'amputation', location: 'brasD' },
    ]);
    const h = banc.getState().party[0];
    expect(h.traumas?.length).toBeGreaterThanOrEqual(1);
    expect(h.traumas!.some((t) => /amput/i.test(t.label))).toBe(true);
    const pose = [{ sorte: 'fait', fait: { genre: 'sequelle', cible: h.id, fiches: [{ fiche: 'main-bras-ampute', unites: 1 }], localisation: 'brasD', valeur: 1 } }];
    expect(banc.getState().journal.filter((e) => e.sorte === 'fait'), 'le journal : le seul fait de la pose').toMatchObject(pose);
    expect(banc.getState().journal.filter((e) => e.sorte === 'fait')).toHaveLength(1);
    const revelation = banc.getState().pendingCascade?.participants.find((e) => e.kind === 'effet');
    expect(revelation?.reveal, 'la révélation : le même fait').toMatchObject({ title: t('eff.titreDeCritique'), lines: pose });
  });
});
