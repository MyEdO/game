/**
 * ANCRAGE de l'atelier Codex sur la voie TABLEAU (#1472 — ancrage par ID).
 *
 * CONTRAT POSITIF : tout item d'une catégorie Codex ÉDITABLE ouvre une entrée TROUVÉE et NON VIDE.
 * `CodexEdit` résout l'entrée par `arr.findIndex((e) => String(e.id ?? '') === id)`,
 * où `id` est l'identité STABLE de l'item du navigateur : un item que cette résolution rate
 * ouvre un formulaire VIDE en silence, et l'enregistrement APPEND un doublon au dataset. Le `label`
 * est de l'AFFICHAGE, jamais ce qu'on compare (doctrine utilisateur 2026-07-09).
 *
 * Le test rejoue CETTE résolution, sans DOM, sur TOUTES les catégories de dataset-liste éditables —
 * le périmètre est MESURÉ (`editableDataset` sur `CODEX`), jamais une liste de noms : une catégorie
 * neuve y entre sans qu'on l'inscrive.
 *
 * CARDINALITÉ : le contrat est la RÉSOLUTION TOTALE (items ⊆ documents par id), PAS l'égalité de
 * population — une catégorie peut ne projeter qu'une PARTIE de son dataset par filtre déclaré au
 * build (`cargoes` : échangeables) sans qu'aucun item n'y perde son ancrage.
 */
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { collectionDuCatalogue } from '../../data/schemas/catalogue/catalogue';
import { describe, it, expect } from 'vitest';
import { CODEX } from './registry';
import { editableDataset, editableObjectDataset } from '../../data/schemas/catalogue/atelier';
import { type DatasetKey } from '../../data/overrides';
import { enTexte } from '../../lib/enTexte';

/** Catégories projetées sur un dataset-TABLEAU éditable (mesurées, pas déclarées ici). */
const LISTES = CODEX.filter((c) => !editableObjectDataset(c.key) && editableDataset(c.key));

const docsDe = (cle: string) => collectionDuCatalogue(editableDataset(cle) as DatasetKey, catalogueDuProcessus()) as unknown as Record<string, unknown>[];

describe('atelier Codex — voie TABLEAU : chaque item s’ancre PAR ID sur une entrée du dataset', () => {
  it('le périmètre est peuplé (sinon ce contrat ne garde rien)', () => {
    expect(LISTES.length).toBeGreaterThan(50);
    expect(LISTES.map((c) => c.key)).toContain('races');
  });

  it('aucun item n’ouvre un formulaire VIDE — la résolution par `id` retrouve chaque entrée', () => {
    const vides: string[] = [];
    for (const cat of LISTES) {
      const arr = docsDe(cat.key);
      for (const item of cat.items) {
        const i = arr.findIndex((e) => enTexte(e.id) === item.id);
        const trouvee = i >= 0 && !!arr[i] && Object.keys(arr[i]).length > 0;
        if (!trouvee) vides.push(`${cat.key}[${JSON.stringify(item.id)}] (« ${item.label} ») n’est ancré sur aucune entrée de ${editableDataset(cat.key)}`);
      }
    }
    expect(vides, vides.join('\n')).toEqual([]);
  });

  it('l’identité des documents est NON AMBIGUË : un `id` par entrée, aucun doublon', () => {
    const fautes: string[] = [];
    for (const cat of LISTES) {
      const arr = docsDe(cat.key);
      const compte = new Map<string, number>();
      for (const e of arr) {
        if (e.id === undefined) { fautes.push(`${editableDataset(cat.key)} : une entrée sans \`id\` — inatteignable par l’atelier`); continue; }
        const k = enTexte(e.id);
        compte.set(k, (compte.get(k) ?? 0) + 1);
      }
      for (const [k, n] of compte) if (n > 1) fautes.push(`${editableDataset(cat.key)}[${k}] apparaît ${n} fois — l’atelier éditerait le 1er homonyme`);
    }
    expect([...new Set(fautes)], fautes.join('\n')).toEqual([]);
  });

  it('chaque document s’ouvre à l’atelier : aucun build n’en tait (#1581)', () => {
    const ecarts = LISTES.map((cat) => [cat.key, docsDe(cat.key).length - cat.items.length] as const).filter(([, ecart]) => ecart !== 0);
    expect(ecarts).toEqual([]);
  });
});
