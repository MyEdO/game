/** La Possession « A ou B » d'une fiche de créature : chaque individu porte une seule des deux branches. LDB 85 l.33 */
import { describe, expect, it } from 'vitest';
import { spawnEnemy } from './spawn';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import { idDeFixture } from '../../data/idDeFixture.testkit';
import { CHAR_KEYS } from '../../engine/types';
import { tableTotale } from '../../lib/tableTotale';
import { sourceDeLaGraine } from '../rollSeam';

const [HAST, ARC, TRAIT, DAGUE] = ['hast', 'arc', 'trait', 'dague'].map((n) => idDeFixture('trapping', `${n}-au-choix-de-test`));
const source = { book: 'livre-de-base', page: 1 };
const piece = (id: string, plus: object) => ({ id, type: 'trappings', label: id, accord: 'feminin', availability: null, qualities: [], price: null, source, ...plus });
const melee = (id: string, flat: number) => piece(id, { categorie: 'melee', subType: { id: 'base' }, reach: 'Moyenne', damage: { plusBF: true, flat } });
const LAME = idDeFixture('trapping', 'lame-au-choix-de-test');
const [GARDE, RODEUR] = ['garde-au-choix-de-test', 'rodeur-au-choix-de-test'];
const cat = catalogueAvec({
  'trappings.json': [
    melee(HAST, 4), melee(LAME, 4), melee(DAGUE, 2),
    piece(ARC, { categorie: 'distance', subType: { id: 'arc' }, range: 50, damage: { plusBF: true, flat: 3 } }),
    piece(TRAIT, { categorie: 'ammunition', packSize: 12, subType: { id: 'arc' } }),
  ],
  'creatures.json': [{
    id: GARDE, type: 'creatures', label: 'Garde au choix', source, char: { M: 4, ...tableTotale(CHAR_KEYS, () => 30), B: 12 },
    traits: [{ id: 'a-distance', value: 6, arg: ARC, range: 50 }, { id: 'arme', value: 7, arg: HAST }, { id: 'arme', value: 5, arg: DAGUE }],
    optionals: [], skills: [], talents: [], spells: [],
    trappings: [{ id: DAGUE }, { pick: 1, of: [{ id: HAST }, { lot: [{ id: ARC }, { id: TRAIT, count: { fixed: 10 } }] }] }],
  }, {
    id: RODEUR, type: 'creatures', label: 'Rôdeur au choix', source, char: { M: 4, ...tableTotale(CHAR_KEYS, () => 30), B: 12 },
    traits: [{ id: 'arme', value: 9, shape: { id: 'epee' }, matiere: 'metal' }],
    optionals: [], skills: [], talents: [], spells: [], trappings: [{ pick: 1, of: [{ id: HAST }, { id: LAME }] }],
  }],
} as never);

/** L'individu `n` : ses pièces, et ce que nomment ses Traits d'attaque. */
const naitre = (n: number, ref = GARDE) => {
  const c = spawnEnemy({ ref } as never, `garde-${n}`, { x: 1, y: 1 }, sourceDeLaGraine, undefined, cat);
  return {
    pieces: (c.items ?? []).map((o) => `${o.trappingId} x${o.qty ?? 1}`).sort(),
    attaques: (c.traits ?? []).flatMap((t) => (t.id === 'arme' || t.id === 'a-distance' ? [t.arg] : [])).sort(),
    armes: c.weapons.map((w) => w.trappingId), degats: c.weapons.map((w) => w.damage),
  };
};
const BANDE = Array.from({ length: 16 }, (_, n) => naitre(n));
const tenant = (id: string) => BANDE.filter((i) => i.pieces.includes(`${id} x1`));

describe('la Possession au choix d’un profil', () => {
  it('chaque individu tire une branche, les deux se voient dans la bande', () => {
    expect([tenant(HAST).length + tenant(ARC).length, tenant(HAST).length > 0, tenant(ARC).length > 0]).toEqual([BANDE.length, true, true]);
    for (const i of tenant(HAST)) expect(i.pieces).toEqual([`${DAGUE} x1`, `${HAST} x1`].sort());
    for (const i of tenant(ARC)) expect(i.pieces).toEqual([`${ARC} x1`, `${DAGUE} x1`, `${TRAIT} x10`].sort());
  });

  it('le Trait d’attaque de la branche écartée part avec elle', () => {
    for (const i of tenant(HAST)) expect([i.attaques.includes(ARC), i.armes.includes(ARC)]).toEqual([false, false]);
    for (const i of tenant(ARC)) expect([i.attaques.includes(HAST), i.armes.includes(HAST)]).toEqual([false, false]);
  });

  it('un Trait Arme sans arme nommée décrit celle que l’individu a tirée, d’une seule arme à son Indice', () => {
    const rodeurs = Array.from({ length: 16 }, (_, n) => naitre(n, RODEUR));
    expect(new Set(rodeurs.map((i) => i.armes.join()))).toEqual(new Set([HAST, LAME]));
    expect(rodeurs.every((i) => i.attaques.length === 1)).toBe(true);
    for (const i of rodeurs) expect(i.degats).toMatchObject([{ flat: 9 }]);
  });

  it('le même individu renaît avec la même branche', () => {
    expect(naitre(3)).toEqual(BANDE[3]);
  });
});
