import { refDuDegre } from '../engine/ciel';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { previewAttack } from './combat/apercu';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { lignesDe } from '../engine/modLine.testkit';
import type { Combatant, ModLine, Weapon } from '../engine/types';
import type { TravelPlan } from './devisDeTrajet';
import { rangeeDuRole } from './equipageEnCombat.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });


/** MDG 63 l.26-41 · LDB 62 l.178 */
const PISTOLET = { label: 'Pistolet', type: 'distance', subType: 'poudre-noire', damage: { plusBF: false, flat: 8 }, range: 20, qualities: [] } as unknown as Weapon;
const ARC = { label: 'Arc', type: 'distance', subType: 'arc', damage: { plusBF: true, flat: 3 }, range: 50, qualities: [] } as unknown as Weapon;

const seaPlan = (): TravelPlan => ({
  routeId: 'r', fromPlaceId: 'a', toPlaceId: 'b', mode: 'mer', hoursPerDay: 8, km: 100, kmDone: 0,
  sea: {
    heading: 'ouest', windFrom: 'ouest', daysAtSea: 0, step: 'meteo', lines: [], milesToday: 0,
    weather: { precipitations: 'tres-abondantes', temperature: 'mediane', visibilite: 'degage', vent: 'brise-fraiche' },
  },
} as unknown as TravelPlan);

const meteo = (mods: ModLine[]): number[] => lignesDe(mods, refDuDegre('precipitations', 'tres-abondantes')).map((m) => m.value);
const meteoApercu = (H: Combatant, E: Combatant): number[] => { const p = previewAttack(banc.getState, H, E); return meteo([...p.mods, ...(p.difficultyParts ?? [])]); };

describe('Précipitations Très abondantes au combat ouvert pendant un voyage en mer (MDG 63 l.26)', () => {
  beforeEach(() => { banc.setState({ battle: null, travelPlan: null }); });

  function ouvreLeCombat(): { H: Combatant; E: Combatant } {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.setState({ travelPlan: seaPlan() });
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const E = b.combatants.find((c) => c.camp === 'ennemis')!;
    b.combatants.filter((c) => c.camp === 'ennemis' && c !== E).forEach((c) => { c.dead = true; });
    H.pos = { x: 5, y: 5 };
    E.pos = { x: 5, y: 8 };
    return { H, E };
  }

  const tireur = (H: Combatant, weapon: Weapon, spec: string): void => {
    H.weapons = [weapon];
    H.skills = [{ id: 'projectiles', spec, characteristic: 'capacite-de-tir', advances: 10 } as Combatant['skills'][number]];
  };

  it('l’estampille est posée sur chaque combattant', () => {
    ouvreLeCombat();
    const vivants = banc.getState().battle!.combatants;
    expect(vivants.length).toBeGreaterThan(1);
    expect(vivants.map((c) => c.ciel?.precipitations)).toEqual(vivants.map(() => 'tres-abondantes'));
  });

  it('arme à poudre, tireur qui a la spé Poudre noire : −30', () => {
    const { H, E } = ouvreLeCombat();
    tireur(H, PISTOLET, 'poudre-noire');
    expect(meteoApercu(H, E)).toEqual([-30]);
  });

  it('arme à poudre, tireur SANS la spé (LDB 62 l.178) : −10, la spé du Groupe n’est pas testée', () => {
    const { H, E } = ouvreLeCombat();
    tireur(H, PISTOLET, 'arc');
    expect(meteoApercu(H, E)).toEqual([-10]);
  });

  it('arc : −10', () => {
    const { H, E } = ouvreLeCombat();
    tireur(H, ARC, 'arc');
    expect(meteoApercu(H, E)).toEqual([-10]);
  });

  it('Test d’équipage de combat : la cible porte la ligne', () => {
    const { H } = ouvreLeCombat();
    tireur(H, PISTOLET, 'poudre-noire');
    expect(meteo(rangeeDuRole(banc.getState, H, 'artilleur').mods ?? [])).toEqual([-30]);
  });
});
