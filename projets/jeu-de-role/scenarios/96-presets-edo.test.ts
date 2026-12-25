import { idsDeTest, drDuSavoirFluvial } from '../../../src/noyau/moteur.testkit';
import { describe, it, expect } from 'vitest';
import { presetDuNarratif, resolvePresetCreature } from '../../../src/noyau/monde/resolveursDuNarratif';
import { creatureToCombatant } from '../../../src/noyau/monde/spawn';
import { testValue, type Combatant } from '../../../src/noyau/index';
import { scenario } from './96-presets-edo';
import { catalogueDuBanc } from '../../../src/noyau/banc.testkit';
import { sourceDeLaGraine } from '../../../src/noyau/rollSeam';

const CAT = catalogueDuBanc();
const scenarioConstruit = scenario.construire(idsDeTest, CAT);
/** Le résolveur de preset du narratif du scénario. */
const presetPnjById = presetDuNarratif(scenarioConstruit.narratif ?? null);

/** Preset authoré → `CreatureData` résolue → `Combatant`, par la chaîne RÉELLE du spawn. */
function spawnPreset(presetId: string): Combatant {
  const r = resolvePresetCreature(presetId, presetPnjById);
  expect(r, `preset ${presetId} introuvable`).toBeDefined();
  return creatureToCombatant(r!.creature, presetId, sourceDeLaGraine, { x: 0, y: 0 });
}

describe('Presets EDO — specs de Compétence keyées par ID (MSRC 7 l.13)', () => {
  it('Josef Quartjin : Savoir (Voies fluviales) est INTERROGEABLE par son id', () => {
    const josef = spawnPreset('edo-josef-quartjin');
    expect(testValue(josef, { skill: { id: 'savoir', spec: 'voies-fluviales' } }))
      .not.toBe(testValue(josef, { skill: { id: 'savoir', spec: 'zzz-inexistant' } }));
  });

  it('Josef Quartjin : le +1 DR de Navigation fluviale part (MSRC 7 l.13)', () => {
    const josef = spawnPreset('edo-josef-quartjin');
    expect(drDuSavoirFluvial(josef, CAT)).toMatchObject([{ dr: 1, ref: { category: 'skills', id: 'savoir' } }]);
  });

  it('Phillipe Descartes : Projectiles (Poudre noire) est interrogeable par son id', () => {
    const phillipe = spawnPreset('edo-phillipe-descartes');
    expect(testValue(phillipe, { skill: { id: 'projectiles', spec: 'poudre-noire' } }))
      .not.toBe(testValue(phillipe, { skill: { id: 'projectiles', spec: 'zzz-inexistant' } }));
  });
});
