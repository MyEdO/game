/**
 * LE CUMUL D'UN TEST ÉTENDU, lu dans sa fenêtre : le DR déjà réuni sur celui qu'il faut, avant le premier jet puis au
 * Round suivant. LDB 12 l.174. MyEdO/game#6674
 */
import { emptyScene } from '../noyau/monde/sceneNeuve';
import { expect, it } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { setRule } from '../engine/policy';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import { lesDesA } from '../noyau/battleRng.testkit';
import { applyEffects } from '../noyau/effets/effets';
import { zonesDeLEcran } from './ecran/ensemble';
import { fenetreDuCombat } from './fenetreDeCombat';
import { fenetreADessiner } from './gestes';
import { projeter } from './projection';

const DR_CIBLE = 30;
const heros = (id: string) => combattantDeTest({ id, label: id, camp: 'groupe', skills: [{ id: 'crochetage', advances: 10, characteristic: 'dexterite' }] } as never);

it('la fenêtre dit le DR déjà réuni sur le DR à réunir, à chaque Round, une seule fois pour un cumul partagé', () => {
  setRule('test-bandes-auto', 'off');
  const banc = ouvrirLeBanc();
  banc.setState({ scene: emptyScene('cave', 4, 4), party: [heros('Anna'), heros('Bern')] } as never);
  applyEffects(banc.getState, banc.setState, [{ type: 'extendedTest', skill: { id: 'crochetage' }, difficulty: 'intermediaire', label: 'Crocheter', drCible: DR_CIBLE, flag: 'ouverte' } as never]);
  const cumuls = () => {
    const etat = banc.getState(), p = projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), f = fenetreADessiner(etat)!;
    const corps = fenetreDuCombat(etat, p, f, zonesDeLEcran(etat, p, f, null, null, []))['fenetre.corps'] ?? [];
    return corps.flatMap((e) => (e.type === 'puce' && e.id.startsWith('cumul/') ? [[e.libelle, e.valeur]] : []));
  };
  expect(cumuls()).toEqual([['Déjà réuni', `0 DR sur ${DR_CIBLE}`]]);
  lesDesA(1, 1, () => banc.getState().jetLancer('cascadeEnBande'));
  const dr = banc.getState().pendingCascade!.participants[0].participants!.reduce((n, r) => n + (r.result as { sl: number }).sl, 0);
  expect(dr).toBeGreaterThan(0);
  expect(cumuls()).toEqual([['Déjà réuni', `0 DR sur ${DR_CIBLE}`]]);
  banc.getState().jetValider('cascade');
  expect(cumuls()).toEqual([['Déjà réuni', `${dr} DR sur ${DR_CIBLE}`]]);
});
