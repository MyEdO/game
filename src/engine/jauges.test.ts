import { describe, expect, it } from 'vitest';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { schema } from '../data/schemas/defs/jauges';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { compterLeFacteur, etatDeLaJauge, type EtatDeJauge, type Jauge } from './jauges';

const source = { book: 'mer-des-griffes', page: 130 };
const facteur = (id: string, plus: number, n: number, sign: 1 | -1 = 1, groupe?: string) =>
  ({ id, label: id, effect: { sign, dice: { n, sides: 10, plus } }, ...(groupe ? { groupe } : {}), source });
const JAUGE = {
  id: 'jauge-du-banc', type: 'jauges', label: 'Jauge du banc', porteur: 'navire', base: 3, uneFois: true, source,
  facteurs: [facteur('petit', 5, 0, 1, 'offrande'), facteur('moyen', 5, 1, 1, 'offrande'), facteur('grand', 5, 2, 1, 'offrande'), facteur('faute', 0, 1, -1), facteur('faveur', 0, 1)],
} as unknown as Jauge;

/** Compte les facteurs `ids` dans l'ordre, chaque dé tombant sur `face` ; rend l'état et l'issue de chacun. */
function compter(ids: readonly string[], face: (id: string) => number, jauge = JAUGE): { etat: EtatDeJauge; issues: (number | string)[] } {
  let etat = etatDeLaJauge(undefined, jauge);
  const issues = ids.map((id) => {
    const compte = compterLeFacteur(etat, jauge, jauge.facteurs.find((f) => f.id === id)!, { int: () => face(id) });
    etat = compte.etat;
    return 'sansObjet' in compte ? compte.sansObjet : compte.delta;
  });
  return { etat, issues };
}

describe('le compte d’un facteur (MDG 15 l.85)', () => {
  it('petit, moyen puis grand sacrifice : le grand seul', () => {
    const { etat, issues } = compter(['petit', 'moyen', 'grand'], () => 4);
    expect(issues).toEqual([5, 4, 4]);
    expect(etat.score).toBe(JAUGE.base + 13);
  });

  it('grand puis petit : le grand seul, et le petit le dit', () => {
    const { etat, issues } = compter(['grand', 'petit'], () => 4);
    expect(issues).toEqual([13, 'depasse']);
    expect(etat.score).toBe(JAUGE.base + 13);
  });

  it('c’est l’effet obtenu qui départage, jamais le rang du facteur', () => {
    const { etat, issues } = compter(['moyen', 'grand'], (id) => (id === 'moyen' ? 10 : 1));
    expect(issues).toEqual([15, 'depasse']);
    expect(etat.score).toBe(JAUGE.base + 15);
  });

  it('les facteurs hors groupe s’additionnent au meilleur du groupe, une fois chacun', () => {
    const { etat, issues } = compter(['petit', 'faveur', 'faute', 'faveur', 'petit'], (id) => (id === 'faute' ? 6 : 2));
    expect(issues).toEqual([5, 2, -6, 'dejaCompte', 'dejaCompte']);
    expect(etat).toEqual({ score: JAUGE.base + 1, appliques: { petit: 5, faveur: 2, faute: -6 } });
  });

  it('sans `uneFois`, un facteur se recompte', () => {
    const { uneFois: _uneFois, ...libre } = JAUGE;
    expect(compter(['faveur', 'faveur'], () => 2, libre as Jauge)).toEqual({ etat: { score: JAUGE.base + 4 }, issues: [2, 2] });
  });
});

describe('le schéma d’une jauge', () => {
  const juger = (jauge: object) => parserSousCatalogue(schema, [jauge], catalogueDuProcessus()).error?.issues.map((i) => [i.path.join('.'), i.message]) ?? [];

  it('admet la jauge du banc, et refuse un groupe sans `uneFois`', () => {
    expect(juger(JAUGE)).toEqual([]);
    const { uneFois: _uneFois, ...libre } = JAUGE;
    expect(juger(libre)[0]).toEqual(['0.facteurs.0.groupe', expect.stringContaining('une seule fois')]);
  });

  it('un catalogue sans jauge portée rend la base', () => {
    const cat = catalogueDeTest({ 'jauges.json': [JAUGE as never] });
    expect(etatDeLaJauge(undefined, cat['jauges.json']![0]).score).toBe(3);
  });
});
