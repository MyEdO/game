import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, expect, it } from 'vitest';
import { TEINTE, scenario } from './teinte-au-combat';
import { porteeDuCombattant } from '../../noyau/apparence/combattant';
import { piecesDeLObjet } from '../../data/schemas/catalogue/garde-robe';
import { spawnEnemy } from '../../noyau/monde/spawn';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuBanc } from '../../noyau/banc.testkit';
import { sourceDeLaGraine } from '../../noyau/rollSeam';

const CAT = catalogueDuBanc();

const { party } = scenario.construire(idsDeTest, CAT);
const lame = party.find((h) => h.id === 'lame-aethyrique')!;

describe('scénario « Teinte et armure au combat » (#3456)', () => {
  it('sans aucun geste, la Lame aethyrique tient l’épée teinte en main principale et porte les pièces de ses brassards', () => {
    const { portees } = porteeDuCombattant(lame)!;
    expect(portees.filter((p) => p.cle.champ === 'apparence').map((p) => [p.point, p.cle.id, p.teinte])).toEqual([['main', 'epee', TEINTE]]);
    const pieces = portees.flatMap((p) => (p.par?.id === 'brassards' && p.cle.champ === 'piece' ? [p.cle.racine ?? p.cle.id] : []));
    expect(pieces, 'chaque pièce, sous sa variante s’il en porte une').toEqual([...piecesDeLObjet('brassards', undefined, CAT)]);
  });

  it('l’orc de la rencontre revêt les pièces de son armure de statbloc déclarée portée', () => {
    const orc = spawnEnemy({ presetCreature: entreeDe('creatures', 'orc', CAT)!, presetId: 'orc' }, 'orc-1', { x: 0, y: 0 }, sourceDeLaGraine);
    expect(orc.appearanceOverride?.armurePortee ?? entreeDe('creatures', 'orc', CAT)?.appearance?.armurePortee).toBe(true);
    expect(porteeDuCombattant(orc)!.portees.some((p) => p.cle.champ === 'piece' && p.par === undefined)).toBe(true);
  });
});
