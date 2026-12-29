/** Effet `inflictTrauma` : la séquelle qu'une scène désigne, son dé de convalescence à la porte. LDB 18 l.200, l.220, l.231-284 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyEffects } from './effets/effets';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { avanceEtapeCascade } from './cascade.testkit';
import { faitsDe } from '../engine/faits';
import { bonusDe } from '../engine/characteristics';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { t } from '../i18n';

let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc();
  banc.setState({ battle: null, party: [], journal: [] });
  banc.getState().ensemencerLeTirage(11);
});

describe('Effet inflictTrauma', () => {
  const infliger = (effet: Pick<Extract<Effect, { type: 'inflictTrauma' }>, 'trauma' | 'localisation'>) => {
    banc.setState({ party: tousLesHerosDeScenario(idsDeTest).slice(0, 2) });
    applyEffects(banc.getState, banc.setState, [{ type: 'inflictTrauma', ...effet, heroId: banc.getState().party[0].id }]);
  };
  const blesse = () => banc.getState().party[0];

  it('fracture : la séquelle est posée, son 1d10 de convalescence se tire à une étape du héros', () => {
    infliger({ trauma: { id: 'fracture-jambe-mineure' }, localisation: 'jambeG' });
    expect(banc.getState().pendingCascade!.participants).toMatchObject([{ kind: 'effet' }, { kind: 'echeanceDe', actorId: blesse().id, de: { spec: { n: 1, sides: 10, plus: 30 } } }]);
    expect(blesse().traumas![0].recoveryDays, 'la convalescence attend son dé').toBeUndefined();
    avanceEtapeCascade(banc.getState);
    expect(avanceEtapeCascade(banc.getState, () => 7)).toBe('echeanceDe');
    expect(blesse().traumas).toMatchObject([{ traumaId: 'fracture-jambe-mineure', location: 'jambeG', recoveryDays: 37, recoveryTotal: 37 }]);
    expect(blesse().traumas![0].ops?.some((o) => o.op === 'moveScale'), 'LDB 18 l.296').toBe(true);
    expect(blesse().criticalWounds).toBe(1);
    expect(faitsDe(banc.getState().journal).filter((f) => f.genre === 'sequelle')).toHaveLength(1);
  });

  it('fracture d’un héros qu’aucun siège ne tient : son dé se tire d’office, aucune fenêtre n’attend (#6612)', () => {
    banc.setState({ party: tousLesHerosDeScenario(idsDeTest).slice(0, 2).map((h, i) => (i ? h : { ...h, aiControlled: true })) });
    applyEffects(banc.getState, banc.setState, [{ type: 'inflictTrauma', trauma: { id: 'fracture-jambe-mineure' }, localisation: 'jambeG', heroId: blesse().id }]);
    expect([banc.getState().pendingCascade, banc.getState().suspendedCascades]).toEqual([null, []]);
    expect(blesse().traumas![0].recoveryDays, 'LDB 18 l.200 : 30 jours et 1d10').toBeGreaterThan(30);
  });

  it('déchirure : aucun dé, la convalescence de 30 jours moins le Bonus d’Endurance', () => {
    infliger({ trauma: { id: 'dechirure-jambe-mineure' }, localisation: 'jambeG' });
    expect(banc.getState().pendingCascade!.participants.map((p) => p.kind), 'la révélation seule').toEqual(['effet']);
    expect(blesse().traumas).toMatchObject([{ traumaId: 'dechirure-jambe-mineure', recoveryDays: 30 - bonusDe(blesse(), 'endurance') }]);
    expect(blesse().criticalWounds).toBe(1);
  });

  it('amputation au bras droit → séquelle permanente (main directrice)', () => {
    const party = tousLesHerosDeScenario(idsDeTest).slice(0, 1);
    banc.setState({ party });
    applyEffects(banc.getState, banc.setState, [
      { type: 'inflictTrauma', trauma: { id: 'main-bras-ampute' }, localisation: 'brasD' },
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
