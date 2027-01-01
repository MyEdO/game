/**
 * RACINES VIVANTES ET CLÉS DE DATASET (#1463) — trois gardes par ÉGALITÉ, jamais par
 * une table recopiée :
 *  - ce que `setDataset` écrit à une clé se lit au catalogue du processus, sous la même clé ;
 *  - chaque espace de l'INDEX DES IDS se lit sous le catalogue du processus, par le même calcul (`lectureDeLEspace`),
 *    à la même liste dans le même ordre ;
 *  - chaque suite de `niche.categories` mène à une collection marquée du JSON disque.
 */
import { collectionDuCatalogue } from './schemas/catalogue/catalogue';
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { datasetArray, DATASET_KEYS, OBJECT_DATASET_KEYS, setDataset } from './overrides';
import { CLES_DE_DATASET } from './schemas/_cles-de-dataset.generated';
import { DATASET_FICHIER_DERIVE } from './schemas/exposition-derivee';
import { IDS_PAR_ESPACE } from './_ids.generated';
import { SCHEMA_DEFS } from './schemas/_registry.generated';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { idsDeLEspaceSous } from './schemas/catalogue/ids';
import { collectionALaCle } from './schemas/grammaire/collection-cle';

describe('CLÉS DE DATASET — le binding de la couche donnée EST la collection de la racine vivante', () => {
  it('le domaine généré égale les clés du seam', () => {
    expect(CLES_DE_DATASET.length).toBeGreaterThan(0);
    expect(Object.keys(DATASET_FICHIER_DERIVE).sort()).toEqual([...CLES_DE_DATASET].sort());
    expect([...DATASET_KEYS, ...OBJECT_DATASET_KEYS].sort()).toEqual([...CLES_DE_DATASET].sort());
  });

  it('ce que `setDataset` écrit à une clé se lit à la même clé du catalogue du processus', () => {
    const sourdes = DATASET_KEYS.filter((cle) => {
      const livre = datasetArray(cle).slice();
      try {
        setDataset(cle, [...livre, livre[0]] as never);
        return livre.length === 0 || collectionDuCatalogue(cle, catalogueDuProcessus()).length !== livre.length + 1;
      } finally { setDataset(cle, livre as never); }
    });
    expect(sourdes).toEqual([]);
  });
});

describe('CATALOGUE DU PROCESSUS — ses ids sont ceux de l’INDEX DES IDS', () => {
  it('pour chaque clé d’`IDS_PAR_ESPACE`, le catalogue du processus rend la même liste, dans le même ordre', () => {
    const cles = Object.keys(IDS_PAR_ESPACE);
    const cat = catalogueDuProcessus('bibliotheque');
    expect(cles.length).toBeGreaterThan(0);
    expect(cles.filter((cle) => JSON.stringify([...(idsDeLEspaceSous(cle, cat) ?? [])]) !== JSON.stringify(IDS_PAR_ESPACE[cle]))).toEqual([]);
  });
});

describe('`niche.categories` — chaque suite mène à une collection marquée du JSON disque', () => {
  it('chaque catégorie nichée mène à sa collection', () => {
    const lues = SCHEMA_DEFS.flatMap((d) => {
      const edit = d.exposition?.edit;
      if (!edit || !('niche' in edit)) return [];
      const racine = JSON.parse(readFileSync(join('src/data', d.file), 'utf8')) as unknown;
      return Object.entries(edit.niche.categories).map(([categorie, suite]) => {
        try {
          const { marque, valeur } = collectionALaCle(d.schema, racine, suite);
          return marque && valeur !== undefined ? '' : `${categorie} → ${d.file}#${suite} : collection absente de la donnée`;
        } catch (e) {
          return `${categorie} → ${d.file}#${suite} : ${(e as Error).message}`;
        }
      });
    });
    expect(lues.length, 'aucune catégorie nichée').toBeGreaterThan(0);
    expect(lues.filter(Boolean)).toEqual([]);
  });
});
