/** La halle en scène, jouée par les gestes de sa page : l'achat se compose et se conclut au Marchandage, un lot se vend. MyEdO/game#7984 */
import { expect, it } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import { aLaHalleDeTest, CONVOI_DE_TEST } from '../noyau/cargaison.testkit';
import { REGARD_NEUF, type RegardAuComptoir } from './comptoirEnScene';
import { garanti } from '../lib/garanti';
import type { Appel, Jeu as JeuDeLHote } from './elements';
import { marcheEnScene } from './marcheEnScene';

function aLaHalle() {
  const banc = ouvrirLeBanc();
  aLaHalleDeTest(banc.getState, banc.setState as never, [combattantDeTest({ id: 'anna', label: 'Anna', camp: 'groupe' })]);
  const page = (regard: Partial<RegardAuComptoir> = {}) => marcheEnScene(banc.getState() as never, { ...REGARD_NEUF, ...regard });
  const jouer = (jeu: JeuDeLHote | null | undefined) => {
    const { type, args } = garanti(jeu ?? undefined, 'geste', 'à la page') as Appel;
    (banc.getState() as unknown as Record<string, (...a: unknown[]) => void>)[type](...(args as unknown[]));
  };
  return { banc, page, jouer };
}

it('un achat se choisit, se règle dix par dix, dit ce que chacun paie et se conclut', () => {
  const { banc, page, jouer } = aLaHalle();
  const [vin] = page()!.rayons.liste[0].tuiles;
  expect([page()!.choisi?.cle, page()!.lignes]).toEqual([vin.id, null]);
  jouer(page()!.suite!.jeu);
  const [ligne] = page()!.lignes!.liste;
  jouer(ligne.gestes[0].jeu);
  const compose = page()!;
  expect(compose.lignes!.liste[0].precision).not.toBe(ligne.precision);
  expect(compose.lignes!.choix[0].valeurs.map((v) => [v.tenu, v.refus])).toEqual([[true, null]]);
  expect(compose.choisi!.contrat!.issues.liste.map((p) => p.nom)).toEqual(['Anna']);
  expect(compose.suite!.refus).toBeNull();
  jouer(compose.suite!.jeu);
  expect([banc.getState().pendingCascade === null, page()], 'le Marchandage tient la main').toEqual([false, null]);
});

it('un lot se vend de sa page, sous le nom de ce qui le porte', () => {
  const { banc, page, jouer } = aLaHalle();
  const { rayons, choisi, suite, annonce } = page({ mode: 'vendre' })!;
  expect([rayons.liste.map((r) => r.tuiles.map((x) => x.id)), choisi?.cle, annonce === null]).toEqual([[['lot-2']], 'lot-2', false]);
  expect(banc.getState().possessions[0].uid).toBe(CONVOI_DE_TEST);
  jouer(suite!.jeu);
  expect(banc.getState().pendingCascade).not.toBeNull();
});
