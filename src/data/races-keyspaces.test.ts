/**
 * Garde des espaces de clés « race » (issue #163). L'id d'une race est celui de son document (`races.json`, type
 * `race` de `TYPES`) :
 *  - `species.refChar` le porte côté données de personnage, jugé par `idDe('race')`, ou `idDe('planDeBestiaire')` hors de la création ;
 *  - `raceAppearance.json` (races de rendu, jouables ou non) est keyé par le SLUG de son libellé, et chaque race du
 *    catalogue y a sa race de rendu de même id.
 */
import { describe, it, expect } from 'vitest';
import { races, raceAppearance } from './index';
import { slugId } from './schemas/slug';

describe('#163 — espaces de clés « race » : ids de race slugués, une race de rendu par race', () => {
  it('chaque race du catalogue a sa race de rendu de même id', () => {
    const rendus = new Set(raceAppearance.map((r) => r.id));
    const sansRendu = races.filter((r) => !rendus.has(r.id)).map((r) => r.id);
    expect(sansRendu, sansRendu.join(', ')).toEqual([]);
  });

  it('chaque id de race de rendu est le slug de son propre label — l’identité ne se relit plus dans l’affichage', () => {
    const fautes = raceAppearance.filter((r) => r.id !== slugId(r.label)).map((r) => `${r.id} ≠ slugId(${JSON.stringify(r.label)})`);
    expect(fautes, fautes.join('\n')).toEqual([]);
    expect(new Set(raceAppearance.map((r) => r.id)).size).toBe(raceAppearance.length);
  });
});
