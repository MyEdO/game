/**
 * Surincantation d'un lanceur conduit par le moteur hors combat (`surincantationDuMoteur`) : le Béni d'une partie en
 * cadence automatique, sans plateau, comme la prière du hameau du roguelite. Le jet se pose par ses coutures
 * (`jetLancer`, puis `jetImposerLeResultat`). LDB 41 l.21-27
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { groupeDeScenario } from '../scenes/test-scenarios/_heros';
import type { Combatant } from '../engine/types';
import { idDeLIncantation, incantationPosee, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';

const GUERISON = 'benediction-de-guerison';

describe('Surincantation du moteur hors combat (LDB 41 l.21-27)', () => {
  it('Guérison, quatre blessés : le plan suit le jet relancé, et à +9 DR les quatre sont soignés', () => {
    const [pretre, ...autres] = groupeDeScenario(idsDeTest, ['pretre', 'soldat', 'tueur', 'chasseur', 'apothicaire']);
    pretre.spells = [...new Set([...(pretre.spells ?? []), GUERISON])];
    pretre.skills = [...pretre.skills.filter((s) => s.id !== 'priere'), { id: 'priere', characteristic: 'sociabilite', advances: 120 }] as typeof pretre.skills;
    const blesses = autres.map((c) => ({ ...c, wounds: { ...c.wounds, current: c.wounds.max - 3 } })) as Combatant[];
    const banc = ouvrirLeBanc({ cadence: 'auto', graine: 6, etat: { party: [pretre, ...blesses] } });
    banc.setState(incantationPosee({ casterId: pretre.id, targetId: blesses[0].id, spellId: GUERISON, missile: false, result: null }));
    jeterLIncantation(banc.getState());
    expect(incantationEnCours(banc.getState())?.result?.sl, 'témoin : le jet de la graine').toBe(4);
    expect(incantationEnCours(banc.getState())?.overcast).toEqual({ range: 0, zone: 0, duration: 0, targets: 2, damage: 0, option: 0 });
    banc.getState().jetImposerLeResultat('cascade', 3, idDeLIncantation(banc.getState())); // cible 99 : DR 9 − 0 = 9
    expect(incantationEnCours(banc.getState())?.result?.sl).toBe(9);
    expect(incantationEnCours(banc.getState())?.overcast).toEqual({ range: 0, zone: 0, duration: 0, targets: 3, damage: 0, option: 0 });
    expect(incantationEnCours(banc.getState())?.extraTargetIds).toEqual(blesses.slice(1).map((c) => c.id));
    banc.reprendreTout();
    const soignes = banc.getState().party.filter((c) => blesses.some((b) => b.id === c.id) && c.wounds.current > c.wounds.max - 3).map((c) => c.id);
    expect(soignes).toEqual(blesses.map((c) => c.id));
  });
});
