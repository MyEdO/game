/** Un id en double entre deux secteurs d'une ville est trouvé dans chacun des quatre espaces de son chargement, nommé
 *  avec ses deux secteurs ; un même id dans deux espaces distincts n'en est pas un. */
import { describe, expect, it } from 'vitest';
import { doublonDeVille, messageDuDoublon, type SecteurAuxIds } from './doublonsDeVille';

const secteur = (id: string, reste: Partial<SecteurAuxIds> = {}): SecteurAuxIds => ({ id, emprises: [], decors: [], ...reste });

describe('doublonDeVille', () => {
  it.each([
    ['secteur', [secteur('s1'), secteur('s1')], 's1', 's1'],
    ['quai ou ponton', [secteur('s1', { quais: [{ id: 'x' }] }), secteur('s2', { pontons: [{ id: 'x' }] })], 'x', 's2'],
    ['emprise', [secteur('s1', { emprises: [{ id: 'x' }] }), secteur('s2', { emprises: [{ id: 'x' }] })], 'x', 's2'],
    ['décor', [secteur('s1', { decors: [{ id: 'x' }] }), secteur('s2', { decors: [{ id: 'x' }] })], 'x', 's2'],
  ] as const)('espace %s : l’id et ses deux secteurs', (espace, secteurs, id, second) => {
    const doublon = doublonDeVille(secteurs);
    expect(doublon).toEqual({ id, espace, premier: 's1', second });
    expect(messageDuDoublon(doublon!)).toBe(`Identifiant ${espace === 'emprise' ? 'd’' : 'de '}${espace} en double : ${id}, dans les secteurs s1 et ${second}.`);
  });

  it('un même id dans deux espaces distincts passe', () => {
    expect(doublonDeVille([secteur('x', { emprises: [{ id: 'x' }], quais: [{ id: 'x' }], decors: [{ id: 'x' }] })])).toBeUndefined();
  });
});
