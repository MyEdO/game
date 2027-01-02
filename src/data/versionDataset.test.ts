/**
 * L'INDEX VIVANT — ce qu'il REND, et quand il se refait (#1692).
 *
 * Un index VIVANT (`memoParVersion`) est une valeur dérivée d'un dataset qui se reconstruit sur écriture au seam
 * (`overrides.ts`) : deux contrats, tous deux vérifiables sur l'ARTEFACT, sans horloge.
 *  1. il rend EXACTEMENT ce qu'une `Map` figée à l'import rendrait — sans quoi il ne remplace rien ;
 *  2. il se REFAIT à l'écriture — sans quoi ce serait un mémo mort, et le premier contrat ne
 *     prouverait qu'un instantané.
 * Ce que ce contrôle de fraîcheur COÛTE est une durée : elle vit à un banc (`npm run bench`), hors de
 * `npm test` et de la CI (#1788). Ce fichier-ci ne prouve que du PUR, et n'importe donc rien hors de `src/data` (pureté de couche, #1709).
 */
import { collectionDuCatalogue } from './schemas/catalogue/catalogue';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { entreeDuCodex } from './schemas/catalogue/libelles';
import { describe, it, expect } from 'vitest';
import { props } from './index';
import { memoParVersion } from './versionDataset';
import { setDataset, type DatasetKey } from './overrides';
import { DATASET_DE_LA_CATEGORIE } from './schemas/_cles-de-dataset.generated';

const ids = (): string[] => props.map((p) => p.id);
const indexVivant = () => {
  const parId = memoParVersion('props', () => new Map<string, (typeof props)[number]>(props.map((p) => [p.id, p])));
  return (id: string) => parId().get(id);
};

describe('#1692 — l’index vivant d’un dataset', () => {
  it('rend la MÊME entrée qu’une Map figée à l’import, et rien pour un id inconnu', () => {
    const cles = ids();
    const vivant = indexVivant();
    const FIGE = new Map<string, (typeof props)[number]>(props.map((p) => [p.id, p]));
    expect(cles.length).toBeGreaterThan(50);
    for (const id of cles) expect(vivant(id)).toBe(FIGE.get(id));
    expect(vivant('rien-de-tel')).toBeUndefined();
  });

  it('se RECONSTRUIT à l’écriture au seam — un mémo mort servirait l’ancien dataset', () => {
    const vivant = indexVivant();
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

describe('#2820 — la porte `entreeDeCategorie` de `findById`', () => {
  it('chaque id de la collection d’une catégorie se résout en son entrée, racine ou nichée', () => {
    const cats = Object.entries(DATASET_DE_LA_CATEGORIE);
    expect(cats.some(([, d]) => d.chemin.length > 0)).toBe(true);
    const fautives = cats.flatMap(([cat, d]) =>
      (collectionDuCatalogue(d.cle as DatasetKey, catalogueDuProcessus()) as readonly { id: string; label: string }[]).flatMap((e) => {
        const lu = entreeDuCodex(cat, e.id, catalogueDuProcessus());
        return lu === e || lu?.label === e.label ? [] : [`${cat}/${e.id} : ${lu === undefined ? '(rien)' : `« ${lu.label} »`} au lieu de « ${e.label} »`];
      }),
    );
    expect(fautives).toEqual([]);
  });

  it.each(['constructor', 'toString', '__proto__', 'hasOwnProperty'])('une clé du prototype (`%s`) ne nomme aucune catégorie', (cle) => {
    expect(entreeDuCodex(cle, 'talents', catalogueDuProcessus())).toBeUndefined();
  });
});
