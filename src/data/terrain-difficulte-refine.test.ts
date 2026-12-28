/**
 * CONTRAT du champ `terrainDifficile` de `terrains.json` (`schemas/defs/scene/terrains.ts`) : une clé de rangée de la règle
 * « neige, eau, terrain difficile » que lit l'attaque (et l'Esquive) d'un combattant posé sur le sol, refusée au parse
 * sur un sol infranchissable (seul un sol praticable en reçoit une, #6163) et hors des clés de terrain de la fiche.
 * LDB 14 l.68, l.82 ; CRB 036 l.167
 *
 * Le dataset est de FIXTURE : les trois porteurs de rôle que la collection exige, un sol franchissable et un gouffre.
 */
import { describe, it, expect } from 'vitest';
import { schema } from './schemas/defs/scene/terrains';
import { parserSousCatalogue } from './schemas/catalogue/references';
import { catalogueDuProcessus } from './catalogueDuProcessus';

type Entree = Record<string, unknown> & { id: string };
const terrain = (id: string, champs: Record<string, unknown> = {}): Entree => ({
  id, type: 'terrains', label: id, maison: 'Sol de fixture', walkable: true, priority: 0, swatch: '#665544',
  stops: { '0%': '#665544', '100%': '#332211' }, ...champs,
});
const dataset = (): Entree[] => [
  terrain('neant-du-banc', { walkable: false, absence: true }),
  terrain('confins-du-banc', { walkable: false, bordDuMonde: true }),
  terrain('cale-du-banc', { walkable: false, coqueDeNavire: true }),
  terrain('sol-du-banc'),
  terrain('gouffre-du-banc', { walkable: false }),
];

/** Les refus du parse d'un dataset de fixture où `id` porte `terrainDifficile`. */
function refus(id: string, difficulte: string): string[] {
  const d = dataset();
  d.find((e) => e.id === id)!.terrainDifficile = difficulte;
  const r = parserSousCatalogue(schema, d, catalogueDuProcessus());
  return r.success ? [] : r.error.issues.map((i) => `${i.code} @${i.path.join('.')}`);
}

describe('terrains › difficulte — une clé de terrain de la règle, sur un sol franchissable seulement', () => {
  it('le dataset de fixture passe à vide : les refus ci-dessous ne sont pas permanents', () => {
    expect(parserSousCatalogue(schema, dataset(), catalogueDuProcessus()).success).toBe(true);
  });

  it('un sol franchissable porte `profond` ou `boue`', () => {
    expect([refus('sol-du-banc', 'profond'), refus('sol-du-banc', 'boue')]).toEqual([[], []]);
  });

  it('un sol infranchissable est refusé, et le refus nomme le champ', () => {
    expect(refus('gouffre-du-banc', 'profond')).toEqual(['custom @4.terrainDifficile']);
  });

  it('la rangée d’Esquive et une clé inconnue ne sont pas des difficultés de terrain', () => {
    expect([refus('sol-du-banc', 'esquive-en-terrain-profond'), refus('sol-du-banc', 'marecage')]).toEqual([['invalid_value @3.terrainDifficile'], ['invalid_value @3.terrainDifficile']]);
  });
});
