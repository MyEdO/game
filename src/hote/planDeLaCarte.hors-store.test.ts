import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import {
  DESSINS_DES_MOTIFS,
  LARGEUR_DU_SYMBOLE,
  decorDuPlan,
  editer,
  emptyNarratif,
  mondeEnVue,
  ouvrirLEdition,
  type LieuDuPlan,
  type WorldMap,
} from '../noyau/index';
import { emptyScene } from '../noyau/monde/scene';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { planDeLEdition } from './editeur';

/** Une carte dont chaque lieu tient son symbole d'une source : sa Taille (un village, une ville), le sien (une capitale,
 *  un motif à variantes), aucune ; son décor : une pose, une forêt semée, un lac, une rivière. */
const CARTE: WorldMap = {
  id: 'carte', label: 'Carte',
  places: [
    { id: lieuDeTest('village'), label: 'Village', pos: { x: 20, y: 40 }, scene: { id: 'village' }, taille: 2 },
    { id: lieuDeTest('ville'), label: 'Ville', pos: { x: 40, y: 50 }, scene: { id: 'ville' }, taille: 3 },
    { id: lieuDeTest('capitale'), label: 'Capitale', pos: { x: 62.5, y: 20.7 }, scene: { id: 'capitale' }, motif: 'lieu/capitale', taille: 4 },
    { id: lieuDeTest('futaie'), label: 'Futaie', pos: { x: 55, y: 30 }, scene: { id: 'futaie' }, motif: 'vegetation/feuillu' },
    { id: lieuDeTest('gue'), label: 'Gué', pos: { x: 90, y: 64 }, scene: { id: 'gue' } },
  ],
  routes: [],
  decor: {
    poses: [{ id: 'chene', motif: 'vegetation/feuillu', pos: { x: 10, y: 10 } }],
    zones: [
      { id: 'foret', motif: 'vegetation/sapin', contour: [{ x: 30, y: 60 }, { x: 50, y: 60 }, { x: 40, y: 80 }], graine: 7 },
      { id: 'lac', motif: 'eau/lac', contour: [{ x: 70, y: 70 }, { x: 80, y: 70 }, { x: 75, y: 80 }], graine: 8 },
    ],
    traces: [{ id: 'riviere', motif: 'eau/riviere', points: [{ x: 5, y: 90 }, { x: 30, y: 85 }, { x: 60, y: 95 }] }],
  },
};

/** La position, le symbole et le rang du cartouche de chaque lieu d'un plan. */
const entrees = (lieux: readonly Pick<LieuDuPlan, 'id' | 'x' | 'y' | 'symbole' | 'bandeau'>[]) =>
  lieux.map(({ id, x, y, symbole, bandeau }) => ({ id, x, y, symbole, bandeau }));

describe('le lieu du plan (`lieuDuPlan`) : la partie et l’éditeur le composent une fois', () => {
  function plans() {
    const banc = ouvrirLeBanc();
    banc.setState({ worldMap: CARTE });
    const jeu = mondeEnVue(banc.getState())!;
    const { catalogue } = banc.getState();
    const session = editer(ouvrirLEdition({ scenes: [emptyScene('village')], narratif: emptyNarratif(), worldMap: CARTE } as Parameters<typeof ouvrirLEdition>[0], { duDepot: false }), { geste: 'document', document: 'carte' });
    return { jeu, edition: planDeLEdition(session), catalogue };
  }

  it('chaque lieu à sa position exacte, son symbole et le rang de son cartouche, le même en partie et à l’éditeur', () => {
    const { jeu, edition } = plans();
    expect(entrees(edition.lieux)).toEqual(entrees(jeu.lieux));
    expect([jeu.symbole, edition.symbole]).toEqual([LARGEUR_DU_SYMBOLE, LARGEUR_DU_SYMBOLE]);
    const [village, ville, capitale, futaie, gue] = entrees(jeu.lieux);
    expect([village, ville, capitale, gue]).toEqual([
      { id: 'village', x: 0.2, y: 0.4, symbole: 'lieu/village/1', bandeau: undefined },
      { id: 'ville', x: 0.4, y: 0.5, symbole: expect.stringMatching(/^lieu\/ville\//), bandeau: 'ville' },
      { id: 'capitale', x: 0.625, y: 0.207, symbole: 'lieu/capitale/1', bandeau: 'capitale' },
      { id: 'gue', x: 0.9, y: 0.64, symbole: undefined, bandeau: undefined },
    ]);
    expect(futaie.symbole && futaie.symbole in DESSINS_DES_MOTIFS && futaie.symbole.startsWith('vegetation/feuillu/'), futaie.symbole).toBe(true);
  });

  it('le décor de la carte, composé une fois (`decorDuPlan`), le même en partie et à l’éditeur (#5630)', () => {
    const { jeu, edition, catalogue } = plans();
    expect(jeu.decor.poses.length).toBeGreaterThan(1);
    expect([jeu.decor, edition.decor]).toEqual([decorDuPlan(CARTE, catalogue), decorDuPlan(CARTE, catalogue)]);
  });
});
