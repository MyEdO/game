/** Les accords entre factions, en fonctions pures (`src/engine/accords.ts`). MyEdO/game#7712 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { drQuIlFaut, interet } from './accords';

const cat = catalogueDuProcessus();
const ENJEUX = { entente: 50, attendue: 65, rapport: 1, ennemiCommun: false };

describe('ce qui décide à accepter un accord', () => {
  it('chaque doublement de force compte, deux au plus ; la faiblesse de qui propose ne compte pas', () => {
    expect([0.1, 1, 1.9, 2, 4, 40].map((rapport) => interet({ ...ENJEUX, rapport }, cat))).toEqual([-15, -15, -15, -5, 5, 5]);
  });

  it('un ennemi commun rapproche, chaque DR aussi, et l’on sait lequel il faut', () => {
    expect([interet({ ...ENJEUX, ennemiCommun: true }, cat), interet(ENJEUX, cat, 2), interet(ENJEUX, cat, -1)]).toEqual([-5, 5, -25]);
    expect([drQuIlFaut(ENJEUX, cat), interet(ENJEUX, cat, drQuIlFaut(ENJEUX, cat)) >= 0, interet(ENJEUX, cat, drQuIlFaut(ENJEUX, cat) - 1) >= 0]).toEqual([2, true, false]);
  });
});
