/** La scène de la rencontre et l'éditeur de plateau partagent un pointeur. MyEdO/game#6787 */
import { describe, expect, it } from 'vitest';
import { editer, emptyScene, ouvrirLEdition, projetEdite, sceneEditee, type Scene, type SessionDEdition } from '../../../src/noyau';
import { catalogue, editionDeLaRencontre, personnageDuProfil } from '../atelier';

const plateau = (): Scene => ({
  ...emptyScene('placement', 6, 6, catalogue()),
  walls: [{ x: 1, y: 1, side: 'N' }, { x: 3, y: 3, side: 'N' }],
  entryPoints: { entree: { x: 2, y: 1 } },
  entities: [
    { id: 'decor', kind: 'prop', decor: { id: 'tonneau' }, pos: { x: 1, y: 2 } },
    { id: 'fond', kind: 'prop', decor: { id: 'tonneau' }, pos: { x: 3, y: 3 } },
    { ...personnageDuProfil('humain'), pos: { x: 3, y: 3 } },
  ],
});
const point = (x: number, y: number, bord = false) => ({ case: { x, y }, f: { x, y: bord ? y - 0.45 : y } });
const glisser = (s: SessionDEdition) => {
  const arrivee = point(4, 4);
  return editer(editer(s, { geste: 'glisse', point: arrivee }), { geste: 'relache', point: arrivee });
};

describe('le placement des personnages de la rencontre', () => {
  it.each([
    ['Un mur', point(1, 1, true), 'wall'],
    ['Une entrée', point(2, 1), 'entry'],
    ['Un décor', point(1, 2), 'entity'],
  ] as const)('%s reste une cible de placement sans devenir une sélection', (_, p, type) => {
    const s = editionDeLaRencontre('Duel', plateau());
    const libre = ouvrirLEdition(projetEdite(s), { duDepot: false }, catalogue());
    expect(editer(libre, { geste: 'appui', point: p }).sel?.type).toBe(type);
    const avant = editer(s, { geste: 'appui', point: point(3, 3) });
    const pointe = editer(avant, { geste: 'appui', point: p });
    expect(pointe.pointee).toEqual({ ...p.case, z: 0 });
    expect(pointe.sel).toBeNull();
    expect(pointe.geste).toBeNull();
    expect(glisser(pointe).historique).toBe(s.historique);
  });

  it('un décor et une arête sur la même case ne masquent pas le personnage', () => {
    const s = editionDeLaRencontre('Duel', plateau());
    const appui = editer(s, { geste: 'appui', point: point(3, 3, true) });
    expect(appui.sel).toEqual({ type: 'entity', id: 'pnj' });
    const deplace = glisser(appui);
    expect(sceneEditee(deplace).entities.map((e) => e.pos)).toEqual([{ x: 1, y: 2 }, { x: 3, y: 3 }, { x: 4, y: 4 }]);
    expect(sceneEditee(editer(deplace, { geste: 'annuler' }))).toEqual(sceneEditee(s));
  });

  it('les gestes directs ne changent ni le plateau ni le mode de l’outil', () => {
    const s = editer(editionDeLaRencontre('Duel', plateau()), { geste: 'appui', point: point(0, 0) });
    expect(editer(s, { geste: 'selectionner', porteur: { sorte: 'entite', id: 'decor' } })).toBe(s);
    expect(editer(s, { geste: 'coller', entite: sceneEditee(s).entities[0] })).toBe(s);
    expect(editer(s, { geste: 'outil', outil: { mode: 'gomme' } })).toBe(s);
    expect(editer(s, { geste: 'ajouterCouche' })).toBe(s);
    const choisi = editer(s, { geste: 'selectionner', porteur: { sorte: 'entite', id: 'pnj' } });
    expect(choisi.sel).toEqual({ type: 'entity', id: 'pnj' });
    const copie = editer(editer(choisi, { geste: 'copier' }), { geste: 'coller' });
    expect(sceneEditee(copie).entities).toHaveLength(4);
    expect(sceneEditee(editer(copie, { geste: 'supprimer' })).entities).toEqual(sceneEditee(s).entities);
  });
});
