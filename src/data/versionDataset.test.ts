/**
 * L'INDEX VIVANT — ce qu'il REND, et quand il se refait (#1692).
 *
 * Un index VIVANT (`indexParId`/`memoParVersion`) est une `Map` qui se reconstruit sur écriture au seam
 * (`overrides.ts`) : deux contrats, tous deux vérifiables sur l'ARTEFACT, sans horloge.
 *  1. il rend EXACTEMENT ce qu'une `Map` figée à l'import rendrait — sans quoi il ne remplace rien ;
 *  2. il se REFAIT à l'écriture — sans quoi ce serait un mémo mort, et le premier contrat ne
 *     prouverait qu'un instantané.
 * Ce que ce contrôle de fraîcheur COÛTE est une durée : elle vit à un banc (`npm run bench`), hors de
 * `npm test` et de la CI (#1788). Ce fichier-ci ne prouve que du PUR, et n'importe donc rien hors de `src/data` (pureté de couche, #1709).
 */
import { describe, it, expect } from 'vitest';
import { findById, maneuvers, props, qualities, regles, spells, talents, traits, trappings, weaponGroups } from './index';
import { indexParChamp, indexParId } from './versionDataset';
import { collectionDuDataset, setDataset } from './overrides';
import { DATASET_DE_LA_CATEGORIE } from './schemas/_cles-de-dataset.generated';

const ids = (): string[] => props.map((p) => p.id);

describe('#1692 — l’index vivant d’un dataset', () => {
  it('rend la MÊME entrée qu’une Map figée à l’import, et rien pour un id inconnu', () => {
    const cles = ids();
    const vivant = indexParId('props', props);
    const FIGE = new Map<string, (typeof props)[number]>(props.map((p) => [p.id, p]));
    expect(cles.length).toBeGreaterThan(50);
    for (const id of cles) expect(vivant(id)).toBe(FIGE.get(id));
    expect(vivant('rien-de-tel')).toBeUndefined();
  });

  it('se RECONSTRUIT à l’écriture au seam — un mémo mort servirait l’ancien dataset', () => {
    const vivant = indexParId('props', props);
    const livres = [...props];
    const premier = vivant(livres[0].id);
    try {
      setDataset('props', [...livres, { ...livres[0], id: '__vivant-1692__' }]);
      expect(vivant('__vivant-1692__')?.id).toBe('__vivant-1692__');
      expect(vivant(livres[0].id)).toBe(premier);
    } finally {
      setDataset('props', livres);
    }
    expect(vivant('__vivant-1692__')).toBeUndefined();
  });
});

describe('#2820 — un index par binding, quel que soit le lecteur', () => {
  it('même binding, même clé : le MÊME accesseur', () => {
    const fixture = [{ id: 'fixture-a' }];
    expect(indexParId('talents', fixture)).toBe(indexParId('talents', fixture));
  });

  it('même binding relu sous une autre clé : lève en nommant les deux clés', () => {
    const fixture = [{ id: 'fixture-b' }];
    indexParId('talents', fixture);
    expect(() => indexParId('skills', fixture)).toThrow(/« talents ».*« skills »/);
  });
});

describe('#6163 — aucun index de la base d’un dataset à variantes : son entrée se lit effective (`entreeDe`)', () => {
  it('le type refuse d’indexer un dataset dont la def déclare `variantes`, et admet les autres', () => {
    const bases = () => [
      // @ts-expect-error -- traits : `variantes` (src/data/schemas/defs/creatures/traits.ts)
      indexParId('traits', traits),
      // @ts-expect-error -- talents : `variantes` (src/data/schemas/defs/personnages/talents.ts)
      indexParId('talents', talents),
      // @ts-expect-error -- maneuvers : `variantes` (src/data/schemas/defs/creatures/maneuvers.ts)
      indexParId('maneuvers', maneuvers),
      // @ts-expect-error -- qualities : `variantes` (src/data/schemas/defs/objets/qualities.ts)
      indexParId('qualities', qualities),
      // @ts-expect-error -- spells : `variantes` (src/data/schemas/defs/magie/spells.ts)
      indexParId('spells', spells),
      // @ts-expect-error -- trappings : `variantes` (src/data/schemas/defs/objets/trappings.ts)
      indexParChamp('trappings', trappings, (t) => t.label),
      // @ts-expect-error -- weaponGroups : `variantes` (src/data/schemas/defs/combat/weaponGroups.ts)
      indexParId('weaponGroups', weaponGroups),
      // @ts-expect-error -- regles : `variantes` (src/data/schemas/defs/regles/regles.ts)
      indexParId('regles', regles),
    ];
    expect(typeof bases).toBe('function');
    expect(indexParId('props', props)(props[0].id)).toBe(props[0]);
  });
});

describe('#2820 — la porte `entreeDeCategorie` de `findById`', () => {
  it('chaque id de la collection d’une catégorie se résout en son entrée, racine ou nichée', () => {
    const cats = Object.entries(DATASET_DE_LA_CATEGORIE);
    expect(cats.some(([, d]) => d.chemin.length > 0)).toBe(true);
    const fautives = cats.flatMap(([cat, d]) =>
      (collectionDuDataset(d.cle) as readonly { id: string; label: string }[]).flatMap((e) => {
        const lu = findById(cat, e.id);
        return lu === e || lu?.label === e.label ? [] : [`${cat}/${e.id} : ${lu === undefined ? '(rien)' : `« ${lu.label} »`} au lieu de « ${e.label} »`];
      }),
    );
    expect(fautives).toEqual([]);
  });

  it.each(['constructor', 'toString', '__proto__', 'hasOwnProperty'])('une clé du prototype (`%s`) ne nomme aucune catégorie', (cle) => {
    expect(findById(cle, 'talents')).toBeUndefined();
  });
});
