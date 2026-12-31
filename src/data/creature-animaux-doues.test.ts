import { describe, expect, it } from 'vitest';
import { bonus } from '../engine/characteristics';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { entreeDe } from './schemas/catalogue/catalogue';

/** Un dé de 10 vaut 5, deux dés 10 (maison). */
const d10 = (base: number) => 5 + base;
const deuxD10 = (base: number) => 10 + base;

/** ADE3 68 l.16-31, une colonne par espèce : CC, F, E, I, Ag, Int, FM, M. */
const TABLEAU = [
  { id: 'blaireau-doue', cc: 25, f: 10, e: 15, i: 25, ag: 25, int: 5, fm: 5, m: 4 },
  { id: 'chat-doue', cc: 25, f: 10, e: 10, i: 30, ag: 35, int: 5, fm: 10, m: 5 },
  { id: 'corbeau-doue', cc: 20, f: 5, e: 5, i: 25, ag: 20, int: 10, fm: 15, m: 2 },
  { id: 'renard-doue', cc: 25, f: 10, e: 10, i: 30, ag: 30, int: 10, fm: 10, m: 5 },
  { id: 'hibou-doue', cc: 25, f: 5, e: 10, i: 20, ag: 20, int: 5, fm: 15, m: 2 },
  { id: 'hermine-douee', cc: 30, f: 5, e: 5, i: 35, ag: 30, int: 5, fm: 5, m: 6 },
];

describe('profil des animaux doués (ADE3 68 l.10, l.14-31)', () => {
  it.each(TABLEAU)('$id : les Caractéristiques du tableau, sans Sociabilité pour une bête Bestiale (LDB 85 l.59)', ({ id, cc, f, e, i, ag, int, fm, m }) => {
    const { char, traits } = entreeDe('creatures', id, catalogueDuProcessus())!;
    expect(traits.map((t) => t.id)).toContain('bestial');
    expect(char).toMatchObject({
      M: m, 'capacite-de-combat': deuxD10(cc), 'capacite-de-tir': null, force: d10(f), endurance: d10(e), initiative: deuxD10(i),
      agilite: deuxD10(ag), dexterite: null, intelligence: d10(int), 'force-mentale': d10(fm), sociabilite: null,
    });
  });

  it.each(TABLEAU)('$id : Blessures = BE + BFM, plus BE par Trait Endurant (LDB 85 l.128-130)', ({ id, e, fm }) => {
    const { char, traits } = entreeDe('creatures', id, catalogueDuProcessus())!;
    const be = bonus(d10(e));
    expect(char.B).toBe(be + bonus(d10(fm)) + be * traits.filter((t) => t.id === 'endurant').length);
  });
});
