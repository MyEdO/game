/** La fenêtre du jet d'une Activité : sa cible avant le dé, et le geste qu'elle arme. LDB 22, #7160 */
import { it, expect } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import { draineCascade, poseSurDeNonTombe } from '../noyau/cascade.testkit';
import { pratiquer, activiteOuverte, idDeLActivite } from '../noyau/interlude.testkit';
import { jetsEnVue } from '../noyau/jetsEnVue';
import { fenetreADessiner } from './gestes';
import { elementsDesGestes } from './elements';

/** Un d100 sans blocage au Tableau des Événements, `tables.json`. */
const SANS_BLOCAGE = 50;

it('la cible se lit avant le dé, celle que le jet garde ; le lancer s’arme, puis la validation, jamais la relance', () => {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Vétéran', seed: 1701 });
  const banc = ouvrirLeBanc({ graine: 7, desFixes: false, etat: { party: [h] } });
  banc.actions.ouvrirLInterlude(1);
  draineCascade(banc.getState, 200, poseSurDeNonTombe(SANS_BLOCAGE));
  pratiquer(banc.getState, h.id, 'revenus');
  const cible = () => { const [l] = jetsEnVue(banc.getState())[0].lignes; return l.genre === 'test' ? l.cible : null; };
  const arme = () => elementsDesGestes((fenetreADessiner(banc.getState())?.gestes ?? []).filter((g) => g.ouvert)).filter((e) => e.focus).map((e) => e.id);
  const avant = cible();
  expect(avant).toBeGreaterThan(0);
  expect(arme()).toEqual(['jetLancer@cascade']);
  banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
  expect(activiteOuverte(banc.getState())?.roll).not.toBeNull();
  expect(cible()).toBe(avant);
  expect(arme()).toEqual(['jetValider@cascade']);
});
