/**
 * LE COMBATTANT QU'UNE ZONE DE L'ÉCRAN MONTRE (MyEdO/game#5236, lot B1.7e) : `combattantDeLEcran` trouve un membre du
 * groupe, un réserviste de la compagnie du groupe et un candidat d'une autre compagnie, que l'univers des jets
 * (`porteurParId`) ne compte pas.
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import { deuxCompagnies } from '../noyau/compagnies.testkit';
import { engage } from '../noyau/creation/engagement.testkit';
import { placeDuHeros } from '../noyau/compagnies';
import { porteurParId } from '../noyau/index';
import { combattantDeLEcran } from './projection';

/** Une partie dont la Bande, compagnie du groupe d'une place, tient `b1` au groupe et `r` en réserve, et dont la
 *  compagnie Candidats a `m` en réserve, au même lieu. */
function partie() {
  const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: 1, gameTime: 0, lastUpkeepDay: 0, tientUneReserve: true } });
  const { bande, candidats } = deuxCompagnies(banc.getState);
  banc.getState().recruterLeHeros(engage('b1'));
  banc.getState().recruterLeHeros(engage('r'), bande);
  banc.getState().recruterLeHeros(engage('m'), candidats);
  return { etat: banc.getState(), bande, candidats };
}

describe('le combattant qu’une zone de l’écran montre', () => {
  it('trouve le membre du groupe, le réserviste de la compagnie du groupe et le candidat', () => {
    const { etat, bande, candidats } = partie();
    expect([placeDuHeros(etat, 'b1'), placeDuHeros(etat, 'r'), placeDuHeros(etat, 'm')]).toMatchObject([
      { ou: 'groupe' }, { ou: 'reserve', compagnie: bande }, { ou: 'reserve', compagnie: candidats },
    ]);
    expect(['b1', 'r', 'm'].map((id) => combattantDeLEcran(etat, id)?.id)).toEqual(['b1', 'r', 'm']);
  });

  it('le candidat, hors de l’univers des jets, s’y trouve par sa réserve', () => {
    const { etat } = partie();
    expect(porteurParId(etat, 'm'), 'le candidat n’est porteur d’aucun jet').toBeUndefined();
    expect(combattantDeLEcran(etat, 'm')).toBe(placeDuHeros(etat, 'm')!.heros);
  });
});
