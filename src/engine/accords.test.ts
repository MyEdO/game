/** Les accords entre factions, en fonctions pures (`src/engine/accords.ts`). MyEdO/game#7712 */
import { describe, expect, it } from 'vitest';
import { drQuIlFaut, interet } from './accords';

const ENJEUX = { entente: 50, attendue: 65, rapport: 1, ennemiCommun: false };

describe('ce qui décide à accepter un accord', () => {
  it('chaque doublement de force compte, deux au plus ; la faiblesse de qui propose ne compte pas', () => {
    expect([0.1, 1, 1.9, 2, 4, 40].map((rapport) => interet({ ...ENJEUX, rapport }))).toEqual([-15, -15, -15, -5, 5, 5]);
  });

  it('un ennemi commun rapproche, chaque DR aussi, et l’on sait lequel il faut', () => {
    expect([interet({ ...ENJEUX, ennemiCommun: true }), interet(ENJEUX, 2), interet(ENJEUX, -1)]).toEqual([-5, 5, -25]);
    expect([drQuIlFaut(ENJEUX), interet(ENJEUX, drQuIlFaut(ENJEUX)) >= 0, interet(ENJEUX, drQuIlFaut(ENJEUX) - 1) >= 0]).toEqual([2, true, false]);
  });
});
