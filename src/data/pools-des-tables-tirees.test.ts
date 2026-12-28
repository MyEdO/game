import { describe, it, expect, afterEach } from 'vitest';
import { resolveStake } from './index';
import { critiqueEntries } from './criticals';
import { datasetArray, resetData, setDataset } from './overrides';
import structureCriticalsJson from './structure-criticals.json';
import artilleryMisfireJson from './artillery-misfire.json';
import crewTestTypesJson from './crew-test-types.json';
import critiquesDeCoqueJson from './critiques-de-coque.json';
import seaEventsJson from './sea-events.json';
import { DATASET_DE_LA_CATEGORIE } from './schemas/_cles-de-dataset.generated';
import { suivreLeChemin } from './schemas/grammaire/cle-d-espace';
import { file as fichierDesCritiques } from './schemas/defs/combat/criticals';
import { file as fichierDesCritiquesDeStructure } from './schemas/defs/combat/structure-criticals';
import { file as fichierDesIncidentsDeSalve } from './schemas/defs/combat/artillery-misfire';
import { file as fichierDesTestsDEquipage } from './schemas/defs/mer/crew-test-types';
import { file as fichierDesEvenementsDeMer } from './schemas/defs/mer/sea-events';

// POOLS DES TABLES TIRÉES (#3923) — chaque catégorie Codex des fichiers de tables tirées (Blessures
// critiques, Critiques de structure, Incidents de Salve, Tests
// d'équipage) et les deux tables d'événements de `sea-events.json` admet par la porte dynamique (b) de `entryCategoryOf` (`src/data/index.ts`) EXACTEMENT les
// ids de ses rangées, mesuré sur le chemin réel (`resolveStake` d'un `kind` sans catégorie déclarée).

/** `kind` de la porte (b) : sans `entryCategory` déclarée, la catégorie vient de la clé. */
const KIND_DYNAMIQUE = { dataset: 'combat', kind: 'critique-ligne-test' } as const;

const descend = (category: string, entryId: string): boolean => {
  const rule = resolveStake({ key: { ...KIND_DYNAMIQUE, entryId, entryCategory: category } }).rule;
  return rule?.category === category && rule.id === entryId;
};

/** JSON BRUT des fichiers à chemin simple : leurs rangées se lisent sans la racine vivante. */
const JSON_BRUT: Record<string, unknown> = {
  [fichierDesCritiquesDeStructure]: structureCriticalsJson,
  [fichierDesIncidentsDeSalve]: artilleryMisfireJson,
  [fichierDesTestsDEquipage]: crewTestTypesJson,
  [fichierDesEvenementsDeMer]: seaEventsJson,
};

const rangeesDeLaCategorie = (category: string): { id: string }[] => {
  const d = DATASET_DE_LA_CATEGORIE[category];
  if (d.fichier in JSON_BRUT) return suivreLeChemin(JSON_BRUT[d.fichier], d.chemin) as { id: string }[];
  const doc = (d.chemin[0] as { cle: string }).cle;
  return critiqueEntries(doc);
};

/** `sea-events.json` : seules ses tables d'événements sont des pools (`seaFastVoyage` n'en est pas). */
const CATEGORIES = Object.keys(DATASET_DE_LA_CATEGORIE).filter((c) => {
  const { fichier } = DATASET_DE_LA_CATEGORIE[c];
  return fichier === fichierDesEvenementsDeMer
    ? c === 'seaBoardEvents' || c === 'seaPortEvents'
    : [fichierDesCritiques, ...Object.keys(JSON_BRUT)].includes(fichier);
});

afterEach(() => resetData());

it('la vue des Critiques de coque admet les rangées de tous ses documents, et elles seules', () => {
  const ids = critiquesDeCoqueJson.flatMap((d) => d.entries.map((e) => e.id));
  expect(ids.filter((id) => !descend('rangeesDeCritiqueDeCoque', id))).toEqual([]);
  expect(critiquesDeCoqueJson.filter((d) => descend('rangeesDeCritiqueDeCoque', d.id)).map((d) => d.id)).toEqual([]);
});

describe('pools des tables tirées — porte (b) de `entryCategoryOf`', () => {
  it('chaque catégorie admet ses rangées et refuse celles des autres tables', () => {
    expect(CATEGORIES.length).toBeGreaterThan(0);
    const ids = new Map(CATEGORIES.map((c) => [c, new Set(rangeesDeLaCategorie(c).map((r) => r.id))]));
    const tous = new Set([...ids.values()].flatMap((s) => [...s]));
    const ecarts: string[] = [];
    for (const [c, propres] of ids) {
      for (const id of tous) if (descend(c, id) !== propres.has(id)) ecarts.push(`${c}:${id} ${propres.has(id) ? 'refusé' : 'admis'}`);
    }
    expect(ecarts, `${CATEGORIES.length} catégories, ${tous.size} ids`).toEqual([]);
  });

  it('les Imparfaites : chaque rangée de chaque table au pool, jamais une table ; une table ajoutée y entre par ses rangées', () => {
    const tables = datasetArray('imparfaites');
    expect(tables.flatMap((t) => t.entries).filter((r) => !descend('imparfaiteRows', r.id)).map((r) => r.id)).toEqual([]);
    expect(tables.filter((t) => descend('imparfaiteRows', t.id)).map((t) => t.id)).toEqual([]);
    const ajoutee = { ...tables[0], id: 'table-ajoutee-au-codex', entries: [{ ...tables[0].entries[0], id: 'rangee-ajoutee-au-codex' }] };
    expect(descend('imparfaiteRows', 'rangee-ajoutee-au-codex')).toBe(false);
    setDataset('imparfaites', [...tables, ajoutee]);
    expect(descend('imparfaiteRows', 'rangee-ajoutee-au-codex')).toBe(true);
  });
});
