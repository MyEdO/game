/** La fenêtre dont le geste est de désigner une cible sur le terrain dit cette consigne et laisse jouer sur le plateau. MyEdO/game#7801 */
import { expect, it } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import { MELEE, poser } from '../noyau/combatDeTest.testkit';
import { NOM_DE_VERBE } from './verbes.generated';
import { zonesDeLEcran } from './ecran/ensemble';
import { fenetreDuCombat, seJoueAuTerrain } from './fenetreDeCombat';
import { fenetreADessiner } from './gestes';
import { consigneDeLaCarte, projeter } from './projection';

it('l’Enchaînement ne montre que sa consigne et le geste qui l’arrête', () => {
  const banc = ouvrirLeBanc();
  const mk = (id: string, x: number, camp: 'groupe' | 'ennemis') => combattantDeTest({ id, camp, pos: { x, y: 0 }, weapons: [{ ...MELEE, uid: `epee-${id}` }] });
  poser(banc, [mk('A', 1, 'groupe'), mk('B', 0, 'ennemis'), mk('C', 2, 'ennemis')], 'A');
  banc.setState({ pendingCleave: { attackerId: 'A', hitIds: ['B'], count: 1 } as never });
  const s = banc.getState(), p = projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetre = fenetreADessiner(s)!;
  const zones = zonesDeLEcran(s, p, fenetre, null, null, []), vue = fenetreDuCombat(s, p, fenetre, zones);
  expect(zones['fenetre.gestes'].map((g) => g.type), 'prémisse : le clic du terrain est un geste de la fenêtre').toContain('formulaire');
  expect(vue['fenetre.corps'].map((e) => e.type === 'ligne' && e.texte)).toEqual([consigneDeLaCarte(s)]);
  expect(vue['fenetre.gestes'].map((g) => 'jeu' in g && 'type' in g.jeu && g.jeu.type)).toEqual([NOM_DE_VERBE.fenetreFermer]);
  expect(seJoueAuTerrain(s, zones)).toBe(true);
});
