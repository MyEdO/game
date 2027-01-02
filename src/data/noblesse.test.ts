/** Le Talent Noblesse tient son porteur au-dessus de qui n'est pas noble, et le fait noble. LDB 10 l.824 ; CRB 021 l.440 */
import { describe, expect, it } from 'vitest';
import { auStatut } from '../engine/auStatut.testkit';
import { groupesPercus } from '../engine/groups';
import type { Status } from '../engine/money';
import { ecartDeStatuts, statutPourLInterlocuteur } from '../engine/social';
import { catalogueDuBanc, catalogueDuJeu5e } from '../noyau/banc.testkit';

const BRONZE: Status = { tier: 'bronze', standing: 1 };
const OR: Status = { tier: 'or', standing: 5 };

describe('Noblesse', () => {
  it.each([['4e', catalogueDuBanc(), [0, 1]], ['5e', catalogueDuJeu5e(), [1, 1]]] as const)('au cœur %s, l’écart d’un noble de Bronze face à l’Or', (_coeur, cat, auDessus) => {
    const noble = { ...auStatut(BRONZE, cat), talents: [{ talentId: 'noblesse', times: 1 }] };
    const ecarts = (devant: readonly string[]) => {
      const compte = statutPourLInterlocuteur(noble, 'charme', OR, cat, devant);
      return [ecartDeStatuts('echelon', compte, OR), ecartDeStatuts('statut', compte, OR)];
    };
    expect(ecarts([])).toEqual(auDessus);
    expect(ecarts(groupesPercus({ talents: noble.talents }, cat)), 'face à qui possède le Talent').toEqual([-2, -1]);
  });
});
