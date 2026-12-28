/** La ligne d'origine d'une carrière et ses niveaux alternatifs, projetés à la place de chaque niveau remplacé. #7492 */
import { describe, expect, it } from 'vitest';
import { lignesDeTest } from '../../carriereDeTest.testkit';
import { catalogueDeTest, type LivreDeTest } from './catalogueDeTest.testkit';
import { entryKey } from './libelles';
import { alternatifsDe, levelsForCareer, premierNiveau, tailleDuProfil, tailleDuTalent } from './porteurs';

describe('niveaux d’une carrière', () => {
  const { etude, suite, autre, variante, livre } = lignesDeTest();
  const cat = catalogueDeTest(livre);

  it('la ligne d’origine rend ses rangs déclarés, sans alternatif, le premier compris', () => {
    expect([etude, suite, autre].map((c) => levelsForCareer(c, cat).map((n) => n.id))).toEqual([
      [1, 2, 3, 4, 5].map((n) => `${etude}-${n}`), [3, 4, 5].map((n) => `${suite}-${n}`), [1, 2, 3, 4].map((n) => `${autre}-${n}`),
    ]);
    expect([etude, suite, 'inconnue'].map((c) => premierNiveau(c, cat)?.niveau)).toEqual([1, 3, undefined]);
  });

  it('un alternatif de deux carrières se lit dans chacune, à la carrière, au rang et aux Caractéristiques du niveau remplacé', () => {
    const vue = (c: string) => alternatifsDe(c, cat).map(({ id, carriere: career, niveau: level, characteristics }) => ({ id, carriere: career.id, level, characteristics }));
    const { characteristics } = levelsForCareer(etude, cat)[1];
    expect(vue(etude)).toEqual([{ id: variante, carriere: etude, level: 2, characteristics }]);
    expect(vue(autre)).toEqual([{ id: variante, carriere: autre, level: 2, characteristics }]);
    expect(vue(suite)).toEqual([]);
  });

  it('un alternatif qui écrit ses Caractéristiques garde les siennes', () => {
    const propre = catalogueDeTest({ ...livre, 'careerLevels.json': livre['careerLevels.json'].map((n) => (n.id === variante ? { ...n, characteristics: ['sociabilite' as const] } : n)) });
    expect(alternatifsDe(etude, propre).map((n) => n.characteristics)).toEqual([['sociabilite']]);
  });

  it('`entryKey` nomme un alternatif par chaque niveau qu’il remplace', () => {
    const entree = livre['careerLevels.json'].find((n) => n.id === variante)!;
    expect(entryKey(entree, cat)).toBe(`${etude} · N2 ou ${autre} · N2 Variante`);
  });
});

describe('la Taille d’un Talent', () => {
  const source = { book: 'livre-de-test', page: 1 };
  const talent = { id: 'menu-de-test', type: 'talents' as const, label: 'Menu de test', source, max: 1, test: null, size: 'petite' as const, variants: [{ when: { coeur: '5e' as const }, source, size: 'moyenne' as const }] };

  it.each([['4e', 'petite'], ['5e', 'moyenne']] as const)('au cœur %s, elle suit sa variante : %s', (coeur, taille) => {
    const cat = catalogueDeTest({ 'talents.json': [talent], coeur } as unknown as LivreDeTest);
    expect([tailleDuTalent(talent.id, cat), tailleDuProfil({ talents: [{ id: talent.id }] }, cat)]).toEqual([taille, taille]);
  });
});
