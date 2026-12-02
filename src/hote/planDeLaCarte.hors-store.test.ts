import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import { DESSINS_DES_MOTIFS, LARGEUR_DU_SYMBOLE, editer, emptyNarratif, mondeEnVue, ouvrirLEdition, type WorldMap } from '../noyau/index';
import { emptyScene } from '../noyau/monde/scene';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { planDeLEdition } from './editeur';

/** Une carte dont chaque lieu tient son symbole d'une source : sa Taille, le sien (une capitale, un motif à variantes),
 *  aucune. */
const CARTE: WorldMap = {
  id: 'carte', label: 'Carte',
  places: [
    { id: lieuDeTest('village'), label: 'Village', pos: { x: 20, y: 40 }, scene: { id: 'village' }, taille: 2 },
    { id: lieuDeTest('capitale'), label: 'Capitale', pos: { x: 62.5, y: 20.7 }, scene: { id: 'capitale' }, motif: 'lieu/capitale', taille: 4 },
    { id: lieuDeTest('futaie'), label: 'Futaie', pos: { x: 55, y: 30 }, scene: { id: 'futaie' }, motif: 'vegetation/feuillu' },
    { id: lieuDeTest('gue'), label: 'Gué', pos: { x: 90, y: 64 }, scene: { id: 'gue' } },
  ],
  routes: [],
};

/** La position, le symbole et le bandeau de chaque lieu d'un plan. */
const entrees = (lieux: readonly { id: string; x: number; y: number; symbole?: string; bandeau?: true }[]) =>
  lieux.map(({ id, x, y, symbole, bandeau }) => ({ id, x, y, symbole, bandeau }));

describe('le lieu du plan (`lieuDuPlan`) : la partie et l’éditeur le composent une fois', () => {
  function plans() {
    const banc = ouvrirLeBanc();
    banc.setState({ worldMap: CARTE });
    const jeu = mondeEnVue(banc.getState())!.plan;
    const session = editer(ouvrirLEdition({ scenes: [emptyScene('village')], narratif: emptyNarratif(), worldMap: CARTE } as Parameters<typeof ouvrirLEdition>[0], { duDepot: false }), { geste: 'document', document: 'carte' });
    return { jeu, edition: planDeLEdition(session) };
  }

  it('chaque lieu à sa position exacte, son symbole et son bandeau, le même en partie et à l’éditeur', () => {
    const { jeu, edition } = plans();
    expect(entrees(edition.lieux)).toEqual(entrees(jeu.lieux));
    expect([jeu.symbole, edition.symbole]).toEqual([LARGEUR_DU_SYMBOLE, LARGEUR_DU_SYMBOLE]);
    const [village, capitale, futaie, gue] = entrees(jeu.lieux);
    expect([village, capitale, gue]).toEqual([
      { id: 'village', x: 0.2, y: 0.4, symbole: 'lieu/village/1', bandeau: undefined },
      { id: 'capitale', x: 0.625, y: 0.207, symbole: 'lieu/capitale/1', bandeau: true },
      { id: 'gue', x: 0.9, y: 0.64, symbole: undefined, bandeau: undefined },
    ]);
    expect(futaie.symbole && futaie.symbole in DESSINS_DES_MOTIFS && futaie.symbole.startsWith('vegetation/feuillu/'), futaie.symbole).toBe(true);
  });
});
