/** Le Sort qu'un parchemin trouvé porte, au tirage : Domaine, puis Niveau d'Incantation au plus. ADE II 04 l.402-416 ;
 *  MyEdO/game#741 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import { opsAuxFaces } from './opsAuxDes.testkit';
import { garanti } from '../lib/garanti';
import { sortsAuNi } from './lecture';
import { appliquerLesOps, applyOps } from './ops';
import { demandesDeDes } from './faitsDOp';
import { DOMAINE_A, DOMAINE_B, SORT_A, SORT_COMMUN } from './ventsDeTest.testkit';

const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const sort = (id: string, cn: number, autre: object = {}) => ({ ...SORT_A, id, label: id, cn, ...autre }) as never;
const TABLE = 'parchemins-de-test';
const rangee = (min: number, max: number, ni: number, domaine: string) => ({
  min, max, ops: [{ op: 'giveTrapping', objet: { id: 'parchemin-de-test' }, sortTire: { famille: 'arcane', domaine: { id: domaine }, ni, table: { id: TABLE } } }],
});
const CAT = catalogueAvec({
  'domains.json': [DOMAINE_A, DOMAINE_B],
  'spells.json': [
    sort('ni-3', 3), sort('ni-5', 5), sort('ni-5-bis', 5), sort('ni-9', 9), sort('rituel', 4, { isRitual: true }),
    sort('autre-domaine', 1, { domainId: { id: DOMAINE_B.id } }), { ...SORT_COMMUN, id: 'commun', label: 'commun', cn: 37 },
  ],
  'trappings.json': [{ id: 'parchemin-de-test', type: 'trappings', accord: 'masculin', availability: null, price: null, label: 'Parchemin', categorie: 'trapping', subType: null, specsSource: 'sorts', qualities: [], source: SOURCE } as never],
  'tables.json': [{ id: TABLE, type: 'tables', kind: 'tiree', label: 'Parchemins', die: { n: 1, sides: 100 }, source: SOURCE, entries: [rangee(1, 50, 5, DOMAINE_A.id), rangee(51, 100, 0, DOMAINE_B.id)] } as never],
});
const A = { famille: 'arcane', domaine: { id: DOMAINE_A.id } } as never;
const ids = (tire: Parameters<typeof sortsAuNi>[0], ni: number) => sortsAuNi(tire, ni, CAT).map((s) => s.id).sort();

describe('le Sort d’un parchemin trouvé', () => {
  it('au Niveau le plus proche sans le dépasser, jamais un Rituel', () => {
    expect([ids(A, 4), ids(A, 8), ids(A, 12)]).toEqual([['ni-3'], ['ni-5', 'ni-5-bis'], ['ni-9']]);
  });
  it('au plus bas du Domaine quand tous le dépassent', () => {
    expect(ids(A, 1)).toEqual(['ni-3']);
  });
  it('sans Domaine, un Sort d’Arcane commun', () => {
    expect(ids({ famille: 'arcane' }, 37)).toEqual(['commun']);
  });
  it('le premier jet donne le Domaine, le second le Niveau, le tirage un Sort de ce Niveau', () => {
    const tirer = (des: number[]) => {
      const c = combattantDeTest({ id: 'h', label: 'Hans', kind: 'heros' });
      const suite = [...des];
      opsAuxFaces(c, [{ op: 'rollTable', table: { id: TABLE } }] as never, { idNeuf: () => 'neuf', auteurId: null, catalogue: CAT }, () => garanti(suite.shift(), 'dé', 'dé de trop'));
      return c.items?.map((i) => i.spec);
    };
    expect([tirer([10, 20, 2]), tirer([10, 90]), tirer([90, 20])]).toEqual([['ni-5-bis'], ['ni-3'], ['autre-domaine']]);
  });
  it('chaque jet se demande une fois le précédent tombé, puis le parchemin naît du Sort désigné', () => {
    const c = combattantDeTest({ id: 'h', label: 'Hans', kind: 'heros' });
    const op = { op: 'giveTrapping', objet: { id: 'parchemin-de-test' }, sortTire: { table: { id: TABLE } } } as never;
    const contexte = (des: Record<string, number>) => ({ idNeuf: () => 'neuf', auteurId: null, catalogue: CAT, des: new Map(Object.entries(des)) }) as never;
    const demandes = (des: Record<string, number>) => demandesDeDes([op], c, contexte(des)).map((d) => [d.cle, d.spec.sides]);
    const famille: [string, number] = ['#0.famille', 100];
    const niveau: [string, number] = ['#0.niveau', 100];
    expect([demandes({}), demandes({ '#0.famille': 10 }), demandes({ '#0.famille': 10, '#0.niveau': 20 })])
      .toEqual([[famille], [famille, niveau], [famille, niveau, ['#0.sort', 2]]]);
    appliquerLesOps(c, [op], contexte({ '#0.famille': 10, '#0.niveau': 20, '#0.sort': 2 }));
    expect(c.items?.map((i) => i.spec)).toEqual([sortsAuNi(A, 5, CAT)[1].id]);
  });
});

describe('l’objet que donne une rangée est celui que la suite de ses ops qualifie (ADE II 04 l.436)', () => {
  const CHAINE = catalogueAvec({
    'trappings.json': [{ id: 'baton-de-test', type: 'trappings', accord: 'masculin', availability: null, price: null, label: 'Bâton', categorie: 'trapping', subType: null, qualities: [], source: SOURCE } as never],
    'qualities.json': [{ id: 'marque', type: 'qualities', label: 'Marque', polarite: 'defaut', subType: 'objet', source: SOURCE } as never],
    'tables.json': [{ id: 'marques', type: 'tables', kind: 'tiree', label: 'Marques', die: { n: 1, sides: 100 }, source: SOURCE, entries: [
      { min: 1, max: 40, ops: [] }, { min: 41, max: 140, ops: [{ op: 'poserDesQualites', qualites: [{ id: 'marque' }] }] },
    ] } as never],
  });
  it('la Malédiction tirée à +40 frappe l’objet neuf, pas celui que le héros portait', () => {
    const c = combattantDeTest({ id: 'h', label: 'Hans', kind: 'heros' });
    let n = 0;
    const ctx = { idNeuf: () => `it-${(n += 1)}`, rng: { int: () => 1, next: () => 0 } as never, auteurId: null, resolveTrapping: undefined, catalogue: CHAINE } as never;
    const donner = { op: 'giveTrapping', objet: { id: 'baton-de-test' } };
    applyOps(c, [donner] as never, ctx);
    applyOps(c, [donner, { op: 'rollTable', table: { id: 'marques' }, mod: 40 }] as never, ctx);
    expect(c.items!.map((i) => i.qualities.map((q) => q.id))).toEqual([[], ['marque']]);
  });
});
