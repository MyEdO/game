import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { runFlow } from './effets/effets';
import { testFlow } from './monde/flow';
import { EMPTY_FLOW } from '../engine/flowCore';
import type { Combatant, ModLine } from '../engine/types';
import type { TravelPlan } from './travelFlow';
import { RULE_REF } from '../engine/ruleRefs';
import { lignesDe } from '../engine/modLine.testkit';
import { precipitationDef } from '../engine/seaWeather';
import { t } from '../i18n';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { testOuvert } from './testDeScene.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * INTÉGRATION scène → jet : le malus de Précipitations (MDG 13 l.185-200, canal `precipitationTestMods`)
 * atteint RÉELLEMENT un Test joué par `openSkillTest` (#183).
 */
const meteo = (): ModLine[] => lignesDe(testOuvert(banc.getState())!.mods, RULE_REF['meteo-maritime']);
describe('Météo maritime — Précipitations injectées au Test réel (#183, MDG 13 l.187-201)', () => {
  beforeEach(() => { banc.setState({ battle: null, pendingCascade: null, travelPlan: null }); });

  const sailor = (): Combatant => (blessuresSurLeProfil({
    id: 'h1', name: 'Marin', kind: 'heros',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 40, dexterite: 40, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], movement: 4,
    skills: [
      { id: 'athletisme', characteristic: 'agilite', advances: 0 },
      { id: 'escalade', characteristic: 'agilite', advances: 0 },
      { id: 'projectiles', spec: 'arc', characteristic: 'dexterite', advances: 5 }, // Avancée : sans Augmentation, pas de Test (LDB 09 l.30)
      { id: 'projectiles', spec: 'poudre-noire', characteristic: 'dexterite', advances: 5 },
    ],
    talents: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, items: [], weapons: [],
  }) as unknown as Combatant);

  const seaPlan = (precip: 'legeres' | 'abondantes' | 'tres-abondantes'): TravelPlan => ({
    routeId: 'r', fromPlaceId: 'a', toPlaceId: 'b', mode: 'mer', hoursPerDay: 8, km: 100, kmDone: 0,
    sea: {
      heading: 'ouest', windFrom: 'ouest', daysAtSea: 0, step: 'meteo', lines: [], milesToday: 0,
      weather: { precipitations: precip, temperature: 'mediane', visibilite: 'degage', vent: 'brise-fraiche' },
    },
  } as unknown as TravelPlan);

  it('Athlétisme, hors voyage en mer : pas de malus', () => {
    banc.setState({ party: [sailor()] });
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'athletisme' }, requireSL: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    expect(testOuvert(banc.getState())!.target).toBe(40); // Ag 40, aucun mod
    expect(meteo()).toEqual([]);
  });

  it('Athlétisme sous Précipitations Abondantes (−20) : le breakdown porte le malus', () => {
    banc.setState({ party: [sailor()], travelPlan: seaPlan('abondantes') });
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'athletisme' }, requireSL: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    const pt = testOuvert(banc.getState())!;
    expect(pt.skillValue).toBe(40); // base INCHANGÉE (le mod reste une ligne à part, pas fondu)
    expect(pt.target).toBe(20); // 40 − 20
    expect(meteo()).toEqual([{ label: t('tp.modWeather', { weather: precipitationDef('abondantes').label }), value: -20, famille: 'circonstance', ref: RULE_REF['meteo-maritime'] }]);
  });

  it('Escalade sous Précipitations Légères (−10)', () => {
    banc.setState({ party: [sailor()], travelPlan: seaPlan('legeres') });
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'escalade' }, requireSL: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    expect(testOuvert(banc.getState())!.target).toBe(30); // Ag 40 − 10
  });

  it('Projectiles (Poudre noire) sous Précipitations Très abondantes (−30) : la spécialisation gate le mod', () => {
    banc.setState({ party: [sailor()], travelPlan: seaPlan('tres-abondantes') });
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'projectiles', spec: 'poudre-noire' }, requireSL: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    expect(testOuvert(banc.getState())!.target).toBe(15); // Dex 40 + 5 − 30
  });

  it('Projectiles (Arc) sous la MÊME météo (Abondantes) : AUCUN malus (spécialisation non ciblée par la Précipitation)', () => {
    banc.setState({ party: [sailor()], travelPlan: seaPlan('abondantes') });
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'projectiles', spec: 'arc' }, requireSL: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    const pt = testOuvert(banc.getState())!;
    expect(pt.target).toBe(45); // Dex 40 + 5, inchangé (le −10 « tous les autres Tests » n'existe qu'en Très abondantes)
    expect(meteo()).toEqual([]);
  });
});
