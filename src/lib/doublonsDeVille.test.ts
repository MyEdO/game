/** Un id en double entre deux secteurs d'une ville est trouvé dans chacun des espaces de son chargement, nommé
 *  avec ses deux secteurs ; un même id dans deux espaces distincts n'en est pas un. */
import { describe, expect, it } from 'vitest';
import { doublonDeVille, messageDuDoublon, type SecteurAuxIds } from './doublonsDeVille';

const secteur = (id: string, reste: Partial<SecteurAuxIds> = {}): SecteurAuxIds => ({ id, emprises: [], decors: [], ...reste });

describe('doublonDeVille', () => {
  it.each([
    ['secteur', [secteur('s1'), secteur('s1')], 's1', 's1', 'de secteur'],
    ['ouvrageFluvial', [secteur('s1', { quais: [{ id: 'x' }] }), secteur('s2', { pontons: [{ id: 'x' }] })], 'x', 's2', 'de quai ou de ponton'],
    ['courbe', [secteur('s1', { courbesDeNiveau: [{ id: 'x' }] }), secteur('s2', { courbesDeNiveau: [{ id: 'x' }] })], 'x', 's2', 'de courbe de niveau'],
    ['sol', [secteur('s1', { sols: [{ id: 'x' }] }), secteur('s2', { sols: [{ id: 'x' }] })], 'x', 's2', 'de sol'],
    ['emprise', [secteur('s1', { emprises: [{ id: 'x' }] }), secteur('s2', { emprises: [{ id: 'x' }] })], 'x', 's2', 'd’emprise'],
    ['batiment', [secteur('s1', { batiments: [{ id: 'x' }] }), secteur('s2', { batiments: [{ id: 'x' }] })], 'x', 's2', 'de bâtiment'],
    ['decor', [secteur('s1', { decors: [{ id: 'x' }] }), secteur('s2', { decors: [{ id: 'x' }] })], 'x', 's2', 'de décor'],
  ] as const)('espace %s : l’id et ses deux secteurs', (espace, secteurs, id, second, nomme) => {
    const doublon = doublonDeVille(secteurs);
    expect(doublon).toEqual({ id, espace, premier: 's1', second });
    expect(messageDuDoublon(doublon!)).toBe(`Identifiant ${nomme} en double : ${id}, dans les secteurs s1 et ${second}.`);
  });

  it('un même id dans deux espaces distincts passe', () => {
    expect(doublonDeVille([secteur('x', { emprises: [{ id: 'x' }], quais: [{ id: 'x' }], decors: [{ id: 'x' }] })])).toBeUndefined();
  });
});
