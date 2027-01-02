import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, expect, it } from 'vitest';
import { EMBLEME, FACTION, scenario } from './embleme-au-combat';
import { porteeDuCombattant } from '../../noyau/apparence/combattant';
import { catalogueDuBanc, ouvrirLeBanc } from '../../noyau/banc.testkit';
import { ouvrirLeCombat } from '../../noyau/combatDeTest.testkit';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';

const CAT = catalogueDuBanc();

const { party, scene } = scenario.construire(idsDeTest, CAT);
const porteEcu = party.find((h) => h.id === 'porte-ecu')!;

describe('scénario « Emblème au combat » (#3253)', () => {
  it('sans aucun geste, le Porte-écu porte l’épée en main principale, le bouclier en main secondaire et l’emblème de sa donnée', () => {
    const portee = porteeDuCombattant(porteEcu)!;
    const tenus = portee.portees.filter((p) => p.cle.champ === 'apparence').map((p) => [p.point, p.cle.id]);
    expect(tenus).toEqual([['main', 'epee'], ['secondaire', 'rond']]);
    expect(portee.embleme).toEqual({ id: EMBLEME });
  });

  it('le Cultiste, sans emblème d’auteur, porte sur son bouclier celui de la faction dont il est membre (#6180)', () => {
    const banc = ouvrirLeBanc({ catalogue: CAT });
    ouvrirLeCombat(banc, scene, party, scenario.autoCombat!);
    const cultiste = banc.getState().battle!.combatants.find((c) => c.creatureId === 'cultiste')!;
    const portee = porteeDuCombattant(cultiste, CAT)!;
    expect(portee.portees.filter((p) => p.cle.champ === 'apparence').map((p) => p.point)).toContain('secondaire');
    expect(portee.embleme).toEqual({ id: entreeDe('factions', FACTION, CAT)!.embleme!.id });
  });
});
