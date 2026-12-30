/**
 * L'embuscade fluviale (#6523) : deux barges posées par leurs ponts sur la rivière, six pirates sur la leur, trois lignes
 * de grappin sur celle du groupe à l'ouverture du combat. MSRC 14 l.159-161
 */
import { describe, it, expect } from 'vitest';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { testScenarios } from './index';
import { ouvrirLeBanc } from '../../noyau/banc.testkit';
import { lancerLeScenario } from '../../noyau/lancementDeScenario';
import { lancementDuScenario } from './_shared';
import { provenanceDesNavires } from '../../noyau/planDeNavire';
import { plafondDe, tileAt } from '../../noyau/monde/scene';
import { sceneAuteurDuRegistre } from '../../noyau/monde/registreDesScenes';
import { isObjet } from '../../engine/structures';
import { combattantEnVue } from '../../noyau/visionDuGroupe';
import { lineOfSightCover } from '../../noyau/monde/lineOfSight';

const scenario = testScenarios.find((s) => s.id === 'embuscade-fluviale')!;

describe('Embuscade fluviale', () => {
  it('deux barges sur l’eau par leurs ponts, six pirates sur la leur, trois cordes à BE 3 et 8 Blessures sur celle du groupe', () => {
    const banc = ouvrirLeBanc();
    const cat = banc.getState().catalogue;
    lancerLeScenario(banc.getState, banc.setState, lancementDuScenario(scenario, idsDeTest, cat));
    const { scene, battle } = banc.getState();
    const { cases, flottaison } = provenanceDesNavires(scene!, cat);
    const bords = new Set(flottaison.values());
    expect([...bords].sort()).toEqual(['barge-du-groupe', 'barge-pirate']);
    expect([...flottaison.keys()].every((k) => tileAt(sceneAuteurDuRegistre(scene!.id)!, ...(k.split(',').map(Number) as [number, number, number]), cat) === 'eau')).toBe(true);
    const bordDe = (id: string) => {
      const p = battle!.combatants.find((c) => c.id === id)!.pos!;
      return cases.get(`${p.x},${p.y},${p.z ?? 0}`);
    };
    const pirates = ['vieth', 'pirate-1', 'pirate-2', 'pirate-3', 'pirate-4', 'pirate-5'];
    expect(pirates.map(bordDe)).toEqual(pirates.map(() => 'barge-pirate'));
    const cordes = battle!.combatants.filter(isObjet);
    expect(cordes.map((c) => [bordDe(c.id), c.wounds.max, c.characteristics.endurance, c.camp])).toEqual(cordes.map(() => ['barge-du-groupe', 8, 30, 'neutre']));
    const posDe = (id: string) => battle!.combatants.find((c) => c.id === id)!.pos!;
    expect(battle!.amarrages!.flatMap((a) => a.cordes).map(({ corde, lanceur }) => [plafondDe(scene!, posDe(corde), cat), lineOfSightCover(scene!, posDe(lanceur), posDe(corde), [], undefined, cat).blocked]),
      'chaque corde à ciel ouvert, en vue de son lanceur').toEqual([[Infinity, false], [Infinity, false], [Infinity, false]]);
    expect(['barge-pirate', 'barge-du-groupe'].map((id) => combattantEnVue(banc.getState(), battle!.combatants.find((c) => c.id === id)!)), 'les barges, le plateau, en vue')
      .toEqual([true, true]);
    expect(battle!.amarrages).toEqual([{ coque: 'barge-pirate', cible: 'barge-du-groupe', reunies: false, cordes: [
      { corde: 'corde-vieth', lanceur: 'vieth' }, { corde: 'corde-pirate-1', lanceur: 'pirate-1' }, { corde: 'corde-pirate-2', lanceur: 'pirate-2' },
    ] }]);
  });
});
