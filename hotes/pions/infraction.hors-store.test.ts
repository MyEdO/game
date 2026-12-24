// @vitest-environment jsdom
/** La fenêtre d'une infraction en cartes, au kit 2D : l'acte, le dieu et le prix lus avant le clic. LDB 40 l.25-31 ; MyEdO/game#7680 */
import { expect, it } from 'vitest';
import { monterLeGabarit } from '../kit/gabarits';
import type { DessinsDeLHote } from '../kit/elements';
import { zonesDeLEcran } from '../../src/hote/ecran';
import { fenetreDuCombat } from '../../src/hote/fenetreDeCombat';
import { fenetreADessiner } from '../../src/hote/gestes';
import { projeter } from '../../src/hote/projection';
import { ouvrirLeBanc } from '../../src/noyau/banc.testkit';
import { ouvrirUneInfraction, PRIX_DU_NAIN } from '../../src/scenes/infractionDeTest.testkit';

const DESSINS: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};

it('chaque carte dit sous son nom ce qu’elle engage', () => {
  const banc = ouvrirLeBanc();
  ouvrirUneInfraction(banc);
  const etat = banc.getState();
  const p = projeter(etat, 0, 0, { autres: 9, offres: 99, cibles: 9, gestes: 9, entites: 9 });
  const fenetre = fenetreADessiner(etat)!;
  document.body.innerHTML = monterLeGabarit('fenetreDeCombat', { ...zonesDeLEcran(etat, p, fenetre, null, null, []), 'journal.lignes': [], ...fenetreDuCombat(etat, p, fenetre, zonesDeLEcran(etat, p, fenetre, null, null, [])) }, DESSINS);
  const cartes = [...document.querySelectorAll('[data-place="fenetre/reglages"] [data-jeu], [data-jeu*="persister"]')].map((c) => c.textContent);
  expect(cartes.some((c) => c?.includes(PRIX_DU_NAIN)), document.body.textContent ?? '').toBe(true);
  expect(document.querySelector<HTMLElement>('[data-jeu*="persister"]')?.dataset.bulle, 'le détail entier au survol').toBe(PRIX_DU_NAIN);
});
