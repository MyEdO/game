/** La fiche dit qu'un objet dort, pourquoi si la Particularité est connue, et offre de le nourrir chaque matin, sur le
 *  scénario de test qui le montre. ADE II 04 l.159-172, l.289-297 */
import { expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import { lancerLeScenario } from '../noyau/lancementDeScenario';
import { lancementDuScenario } from '../scenes/test-scenarios/_shared';
import { scenario } from '../scenes/test-scenarios/magie-des-objets';
import { dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { zonesDeLEcran } from './ecran/ensemble';
import { fenetreADessiner } from './gestes';
import { projeter } from './projection';

it('quatre lames dorment au départ, l’une sans dire pourquoi ; la nuit, l’identification et l’échéance les changent', () => {
  const { getState, setState, actions } = ouvrirLeBanc();
  lancerLeScenario(getState, setState, lancementDuScenario(scenario, idsDeTest, getState().catalogue));
  const lames = getState().party.map((h) => ({ porteur: h.id, objet: h.items!.find((i) => i.kind === 'melee')!.uid }));
  const elements = (n: number) => {
    const s = getState();
    const p = projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 });
    return zonesDeLEcran(s, p, fenetreADessiner(s), { fiche: lames[n] }, null, [])['fiche.objet'][0].elements;
  };
  const dort = (n: number) => elements(n).find((e) => e.id === 'dort');
  expect(lames.map((_, n) => dort(n))).toEqual([
    expect.objectContaining({ valeur: expect.any(String) }), expect.objectContaining({ valeur: null }),
    expect.objectContaining({ valeur: expect.any(String) }), expect.objectContaining({ valeur: expect.any(String) }),
  ]);
  expect(lames.map((_, n) => elements(n).some((e) => e.id === 'nourrir'))).toEqual([false, false, true, false]);
  const presse = () => elements(2).find((e) => e.id === 'nourrir');
  expect(presse()).toMatchObject({ presse: true });
  actions.nourrirLObjet(lames[2].objet as never, false);
  expect(presse()).toMatchObject({ presse: false });
  const debut = getState().gameTime;
  const armure = () => getState().party[0].items!.find((i) => i.qualities.some((q) => q.jusquA !== undefined));
  expect(armure()).toBeDefined();
  setState({ gameTime: dayIndex(debut) * MINUTES_PER_DAY + 23 * 60 });
  expect(dort(0)).toBeUndefined();
  setState({ gameTime: debut + 2 * MINUTES_PER_DAY });
  expect(armure()).toBeUndefined();
});
