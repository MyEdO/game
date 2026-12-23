/** La quantité par DR (`quantiteParDR`) et le nombre d'un récit qui la compose. LDB 47 l.17 */
import { describe, expect, it } from 'vitest';
import { humanizeOp } from '../noyau/codex/humanize';
import { combattantDeTest } from './combattantDeTest.testkit';
import { makeRNG } from './dice';
import { quantiteParDR } from './formule';
import { idsDeTest } from './idsDeTest.testkit';
import { applyOps, type GameOp } from './ops';

const LANCEUR = combattantDeTest({ id: 'l', characteristics: { 'force-mentale': 40 } });

describe('quantiteParDR', () => {
  it.each([[0, 0], [1, 0], [2, 4], [5, 8]])('%i DR alloués, (Bonus de Force Mentale) par +2 DR : %i', (drDOption, attendu) => {
    expect(quantiteParDR({ every: 2, formule: { bonusOf: 'force-mentale' }, de: 'option' }, { drDOption }, LANCEUR)).toBe(attendu);
  });
  it('sans échelle : 0', () => expect(quantiteParDR(undefined, {}, LANCEUR)).toBe(0));
});

describe('narrative : base, par DR, au plus', () => {
  const RECIT = { op: 'narrative', text: 'Des corbeaux', nombre: 2, perSL: { every: 2, formule: 3, de: 'option' } } as const satisfies GameOp;
  const nombre = (op: GameOp, drDOption: number) => {
    const [entree] = applyOps(LANCEUR, [op], { rng: makeRNG(1), idNeuf: idsDeTest, caster: LANCEUR, auteurId: 'l', drDOption });
    return 'nombre' in entree ? entree.nombre : undefined;
  };
  it('à +4 DR, 2 + 2 × 3', () => expect(nombre(RECIT, 4)).toBe(8));
  it('le plafond, une Formule, borne le total', () => expect(nombre({ ...RECIT, max: { bonusOf: 'force-mentale' } }, 4)).toBe(4));
  it('sans nombre ni échelle, aucun nombre ; sans base, l’échelle seule', () => {
    expect(nombre({ op: 'narrative', text: 'Rien' }, 4)).toBeUndefined();
    expect(nombre({ op: 'narrative', text: 'Des corbeaux', perSL: RECIT.perSL }, 2)).toBe(3);
  });
  it('se lit au Codex', () => expect(humanizeOp({ ...RECIT, max: 9 })).toBe('Des corbeaux : 2, +3 par 2 DR de Surincantation (au plus 9)'));
});
