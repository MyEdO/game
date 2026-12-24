/**
 * `avecSigne` (#2940) : le nombre signé tel qu'il se lit, et la construction réservée qui le garde, `ECRITURE_DU_SIGNE`
 * (`scripts/guards/lib/canonUnique.mjs`), jugée sur le périmètre des gardes, `.mjs` compris, hors de son foyer.
 * Angles morts : un signe posé par une instruction (`if (n > 0) s = '+'`), par une conditionnelle sans comparaison
 * d'ordre (`n ? '+' : ''`, `Math.sign(n) === 1 ? '+' : ''`), par une table indexée (`['−', '+'][Number(n >= 0)]`) ou par
 * `signDisplay` d'`Intl.NumberFormat`, et un `+` précédé d'un autre caractère dans sa chaîne (`` ` +${n}` ``, `` `(+${n})` ``).
 */
import { describe, expect, it } from 'vitest';
import { avecSigne, enScore } from './avecSigne';
import { corpusDesGardes } from '../../scripts/guards/lib/commentPoison.mjs';
import { ECRITURE_DU_SIGNE, constructionsReserveesDuCorpus, scanConstructionsReservees } from '../../scripts/guards/lib/canonUnique.mjs';

const SIGNE = { ...ECRITURE_DU_SIGNE, foyer: 'src/lib/avecSigne.ts' };
const sites = (text: string) => scanConstructionsReservees({ rel: 'src/x.ts', text }, [SIGNE]).length;

describe('avecSigne (#2940)', () => {
  it('le moins typographique, le `+` devant zéro, la valeur absolue mise en mots par `ecrire`', () => {
    expect([10, -20, 0].map((n) => avecSigne(n))).toEqual(['+10', '−20', '+0']);
    expect(avecSigne(-1250, (absolu) => `${absolu / 100} CO`)).toBe('−12.5 CO');
  });

  it('un score se lit nu, au moins typographique sous zéro (#7160)', () => {
    expect([16, 0, -10].map(enScore)).toEqual(['16', '0', '−10']);
  });

  it('l’écriture du signe ne se fait nulle part ailleurs dans le périmètre des gardes', () => {
    expect(constructionsReserveesDuCorpus(corpusDesGardes(), [SIGNE])).toEqual([]);
  });

  it('le scan lit la forme : signe seul ou collé à la valeur, sur toute comparaison d’ordre', () => {
    expect(sites("const s = `${n >= 0 ? '+' : '−'}${Math.abs(n)}`;"), 'signe seul, moins typographique').toBe(1);
    expect(sites("const s = `${n > 0 ? '+' : ''}${n}`;"), 'signe seul, moins du nombre').toBe(1);
    expect(sites("const s = n < 0 ? '−' : '+';"), 'branches commutées').toBe(1);
    expect(sites('const s = (n > 0 ? `+${n}` : String(n));'), 'signe collé à la valeur').toBe(1);
    expect(sites("const s = apres > avant ? '+' : '−';"), 'comparaison de deux valeurs').toBe(1);
    expect(sites("const s = n > 0 ? '+' + n : String(n);"), 'signe concaténé à la valeur').toBe(1);
    expect(sites("const s = n < 0 ? String(n) : '+' + n + ' PV';"), 'concaténation en branche commutée').toBe(1);
    expect(sites("const s = `${actif && n > 0 ? '+' : ''}${n}`;"), 'comparaison sous un connecteur').toBe(1);
    expect(sites("const s = `${!(n < 0) ? '+' : ''}${n}`;"), 'comparaison niée').toBe(1);
    expect(sites("const s = n > 0 ? 'x' + '+' : '';"), 'un + qui n’ouvre pas la concaténation n’est pas un signe').toBe(0);
    expect(sites("const s = n > 0 ? '▲' : '▼';"), 'une flèche n’est pas un signe').toBe(0);
    expect(sites("const s = n > 0 ? '+ ajouter' : 'retirer';"), 'un libellé qui commence par + n’est pas un signe').toBe(0);
    expect(sites("const s = actif ? '+' : '';"), 'sans comparaison d’ordre : angle mort déclaré').toBe(0);
  });
});
